/**
 * Coordinateur atomique pour les cours en direct DAVID LUSÓFONO.
 *
 * Conçu pour fonctionner à l'intérieur d'un Cloudflare Durable Object SQLite
 * (`new_sqlite_classes`, disponible sur le forfait gratuit Cloudflare Workers).
 *
 * Garantit de manière atomique et sérialisée :
 * - Aucun double démarrage d'une même séance (HTTP 409).
 * - Aucune course entre deux démarrages simultanés de séances différentes
 *   près du plafond de 9 000 minutes-participants/mois.
 * - File de nettoyage (`pending_cleanups`) pour supprimer toute salle orpheline
 *   en cas d'erreur après création.
 * - Limite stricte de 5 appareils push par utilisateur + suppression individuelle.
 * - Limitation de débit sur les notifications de test (3 par 10 min, délai 30 s).
 * - Marquage atomique des rappels avant envoi pour éviter tout doublon.
 */

export const HARD_MONTHLY_MINUTES_CAP = 9000;
export const HARD_BLOCK_THRESHOLD_PERCENT = 95;
export const HARD_MAX_PARTICIPANTS = 15;
export const HARD_MAX_DURATION_MINUTES = 60;
export const MAX_PUSH_DEVICES_PER_USER = 5;
export const PUSH_TEST_MAX_PER_WINDOW = 3;
export const PUSH_TEST_WINDOW_MS = 10 * 60 * 1000;
export const PUSH_TEST_COOLDOWN_MS = 30 * 1000;
export const START_LOCK_TTL_MS = 45 * 1000;
export const MAX_STORED_SESSIONS = 80;

export type PushDeliveryStatus =
  | 'pending'
  | 'sent'
  | 'partial'
  | 'vapid_missing'
  | 'no_subscribers'
  | 'failed';

export interface PushDeliveryStats {
  status: PushDeliveryStatus;
  sent: number;
  failed: number;
  pruned: number;
  deferred: number;
  skippedReason?: string;
  atMs: number;
}

export interface StoredSessionRecord {
  id: string;
  title: string;
  theme: string;
  scheduledAtMs: number;
  durationMinutes: number;
  maxParticipants: number;
  status: 'scheduled' | 'starting' | 'live' | 'ended' | 'cancelled';
  roomName?: string;
  roomUrl?: string;
  startedAtMs?: number;
  expiresAtMs?: number;
  endedAtMs?: number;
  lockToken?: string;
  lockExpiresAtMs?: number;
  reservedMinutes?: number;
  reminder30mSent?: boolean;
  reminder30mStats?: PushDeliveryStats;
  reminderStartSent?: boolean;
  reminderStartStats?: PushDeliveryStats;
  liveNotified?: boolean;
  livePushStats?: PushDeliveryStats;
  lastCloseError?: string;
  updatedAtMs: number;
}

export interface StoredPushDevice {
  uid: string;
  endpointHash: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  updatedAtMs: number;
}

export interface PendingCleanupRecord {
  roomName: string;
  sessionId?: string;
  reason: string;
  attempts: number;
  lastError?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface RateLimitRecord {
  uid: string;
  timestamps: number[];
}

export interface CoordinatorSnapshot {
  sessions: Record<string, StoredSessionRecord>;
  pushDevices: Record<string, StoredPushDevice>; // key: `${uid}:${endpointHash}`
  pendingCleanups: Record<string, PendingCleanupRecord>; // key: roomName
  pushTestLimits: Record<string, RateLimitRecord>; // key: uid
}

export interface CoordinatorStateStore {
  load(): Promise<CoordinatorSnapshot>;
  save(snapshot: CoordinatorSnapshot): Promise<void>;
}

function emptySnapshot(): CoordinatorSnapshot {
  return {
    sessions: {},
    pushDevices: {},
    pendingCleanups: {},
    pushTestLimits: {},
  };
}

export function createInMemoryCoordinatorStore(): CoordinatorStateStore {
  let state: CoordinatorSnapshot = emptySnapshot();
  return {
    async load() {
      return structuredClone(state);
    },
    async save(snapshot) {
      state = structuredClone(snapshot);
    },
  };
}

/**
 * Compute remaining reserved minutes across active / starting sessions.
 * Stale 'starting' locks past lockExpiresAtMs are automatically ignored.
 */
export function computeReservedMinutes(
  sessions: Record<string, StoredSessionRecord>,
  nowMs: number,
  excludeSessionId?: string,
): number {
  let total = 0;
  for (const s of Object.values(sessions)) {
    if (excludeSessionId && s.id === excludeSessionId) continue;
    if (s.status === 'starting' && s.lockExpiresAtMs && s.lockExpiresAtMs > nowMs) {
      total += Math.max(0, Number(s.reservedMinutes || 0));
    } else if (s.status === 'live' && s.expiresAtMs && s.expiresAtMs > nowMs) {
      const remainingMin = Math.max(0, Math.ceil((s.expiresAtMs - nowMs) / 60000));
      const clampedP = Math.max(1, Math.min(HARD_MAX_PARTICIPANTS, Math.round(s.maxParticipants)));
      total += remainingMin * clampedP;
    }
  }
  return total;
}

export function summarizePushOutcome(outcome: {
  sent: number;
  failed: number;
  pruned: number;
  deferred?: number;
  skippedReason?: string;
}, nowMs: number): PushDeliveryStats {
  const deferred = outcome.deferred ?? 0;
  let status: PushDeliveryStatus = 'failed';
  if (outcome.skippedReason === 'vapid_not_configured') {
    status = 'vapid_missing';
  } else if (outcome.sent === 0 && outcome.failed === 0 && deferred === 0) {
    status = 'no_subscribers';
  } else if (outcome.sent > 0 && outcome.failed === 0 && deferred === 0) {
    status = 'sent';
  } else if (outcome.sent > 0) {
    status = 'partial';
  } else {
    status = 'failed';
  }
  return {
    status,
    sent: outcome.sent,
    failed: outcome.failed,
    pruned: outcome.pruned,
    deferred,
    ...(outcome.skippedReason ? { skippedReason: outcome.skippedReason } : {}),
    atMs: nowMs,
  };
}

function pruneSessionsMap(sessions: Record<string, StoredSessionRecord>): Record<string, StoredSessionRecord> {
  const entries = Object.values(sessions).sort((a, b) => {
    const rank = (s: StoredSessionRecord) =>
      s.status === 'live' || s.status === 'starting' ? 0 : s.status === 'scheduled' ? 1 : 2;
    const ra = rank(a);
    const rb = rank(b);
    if (ra !== rb) return ra - rb;
    return b.updatedAtMs - a.updatedAtMs;
  });
  const kept: Record<string, StoredSessionRecord> = {};
  for (const s of entries.slice(0, MAX_STORED_SESSIONS)) {
    kept[s.id] = s;
  }
  return kept;
}

/**
 * Serializes all state mutations inside a single Promise queue (matching
 * Cloudflare Durable Object single-threaded semantics and allowing direct
 * concurrency testing in Node/tsx).
 */
export class LiveSessionCoordinator {
  private chain: Promise<unknown> = Promise.resolve();
  private store: CoordinatorStateStore;

  constructor(store: CoordinatorStateStore) {
    this.store = store;
  }

  private runExclusive<T>(fn: (snap: CoordinatorSnapshot) => Promise<T> | T): Promise<T> {
    const task = this.chain.then(async () => {
      const snap = await this.store.load();
      const result = await fn(snap);
      await this.store.save(snap);
      return result;
    });
    this.chain = task.catch(() => {});
    return task;
  }

  async listSessions(): Promise<StoredSessionRecord[]> {
    const snap = await this.store.load();
    return Object.values(snap.sessions).sort((a, b) => b.scheduledAtMs - a.scheduledAtMs);
  }

  async getSession(sessionId: string): Promise<StoredSessionRecord | null> {
    const snap = await this.store.load();
    return snap.sessions[sessionId] ?? null;
  }

  async getReservedMinutes(nowMs: number, excludeSessionId?: string): Promise<number> {
    const snap = await this.store.load();
    return computeReservedMinutes(snap.sessions, nowMs, excludeSessionId);
  }

  async upsertScheduledSession(input: {
    id: string;
    title: string;
    theme: string;
    scheduledAtMs: number;
    durationMinutes: number;
    maxParticipants: number;
    status: 'scheduled' | 'live' | 'ended' | 'cancelled';
    nowMs: number;
  }): Promise<StoredSessionRecord> {
    return this.runExclusive((snap) => {
      const prev = snap.sessions[input.id];
      const rescheduleChanged = prev && Math.abs(prev.scheduledAtMs - input.scheduledAtMs) > 60 * 1000;

      // Never downgrade an actively starting/live room through /sessions/sync
      const preservedStatus =
        prev && (prev.status === 'starting' || prev.status === 'live') && input.status === 'scheduled'
          ? prev.status
          : input.status;

      const next: StoredSessionRecord = {
        id: input.id,
        title: input.title,
        theme: input.theme,
        scheduledAtMs: input.scheduledAtMs,
        durationMinutes: input.durationMinutes,
        maxParticipants: input.maxParticipants,
        status: preservedStatus,
        roomName: prev?.roomName,
        roomUrl: prev?.roomUrl,
        startedAtMs: prev?.startedAtMs,
        expiresAtMs: prev?.expiresAtMs,
        endedAtMs: prev?.endedAtMs,
        lockToken: prev?.lockToken,
        lockExpiresAtMs: prev?.lockExpiresAtMs,
        reservedMinutes: prev?.reservedMinutes,
        reminder30mSent: rescheduleChanged ? false : prev?.reminder30mSent ?? false,
        reminder30mStats: rescheduleChanged ? undefined : prev?.reminder30mStats,
        reminderStartSent: rescheduleChanged ? false : prev?.reminderStartSent ?? false,
        reminderStartStats: rescheduleChanged ? undefined : prev?.reminderStartStats,
        liveNotified: prev?.liveNotified ?? false,
        livePushStats: prev?.livePushStats,
        lastCloseError: prev?.lastCloseError,
        updatedAtMs: input.nowMs,
      };
      snap.sessions[input.id] = next;
      snap.sessions = pruneSessionsMap(snap.sessions);
      return next;
    });
  }

  /**
   * Atomically acquire a start lock AND reserve worst-case participant minutes
   * before calling Daily.co POST /v1/rooms.
   */
  async acquireStartLock(input: {
    sessionId: string;
    title: string;
    theme: string;
    durationMinutes: number;
    maxParticipants: number;
    usedMinutesFromDaily: number;
    capMinutes: number;
    nowMs: number;
    lockToken: string;
  }): Promise<
    | { ok: true; lockToken: string; reservedMinutes: number; totalReservedMinutes: number }
    | { ok: false; status: 409 | 429; error: string; otherReservedMinutes: number }
  > {
    return this.runExclusive((snap) => {
      const existing = snap.sessions[input.sessionId];
      if (existing) {
        if (existing.status === 'live' && existing.expiresAtMs && existing.expiresAtMs > input.nowMs) {
          return {
            ok: false,
            status: 409,
            error: 'Ce cours est déjà en direct. Utilisez « Rejoindre la salle » ou terminez-le d’abord.',
            otherReservedMinutes: computeReservedMinutes(snap.sessions, input.nowMs),
          };
        }
        if (
          existing.status === 'starting' &&
          existing.lockExpiresAtMs &&
          existing.lockExpiresAtMs > input.nowMs
        ) {
          return {
            ok: false,
            status: 409,
            error: 'Un démarrage est déjà en cours pour ce cours. Patientez quelques secondes.',
            otherReservedMinutes: computeReservedMinutes(snap.sessions, input.nowMs),
          };
        }
      }

      const otherReservedMinutes = computeReservedMinutes(
        snap.sessions,
        input.nowMs,
        input.sessionId,
      );
      const effectiveUsed = input.usedMinutesFromDaily + otherReservedMinutes;
      const usagePercent = (effectiveUsed / input.capMinutes) * 100;
      const remainingMinutes = Math.max(0, input.capMinutes - effectiveUsed);
      const worstCaseMinutes = input.durationMinutes * input.maxParticipants;

      if (usagePercent >= HARD_BLOCK_THRESHOLD_PERCENT || remainingMinutes <= 0) {
        return {
          ok: false,
          status: 429,
          error: `Plafond mensuel atteint (${effectiveUsed} / ${input.capMinutes} min, seuil 95 %). Nouveau cours bloqué pour éviter tout dépassement.`,
          otherReservedMinutes,
        };
      }
      if (remainingMinutes < worstCaseMinutes) {
        return {
          ok: false,
          status: 429,
          error: `Quota insuffisant pour ce cours (${worstCaseMinutes} min-participants max réservés, ${remainingMinutes} min restantes sur ${input.capMinutes}). Réduisez la durée ou le nombre de participants.`,
          otherReservedMinutes,
        };
      }

      snap.sessions[input.sessionId] = {
        id: input.sessionId,
        title: input.title,
        theme: input.theme,
        scheduledAtMs: existing?.scheduledAtMs ?? input.nowMs,
        durationMinutes: input.durationMinutes,
        maxParticipants: input.maxParticipants,
        status: 'starting',
        lockToken: input.lockToken,
        lockExpiresAtMs: input.nowMs + START_LOCK_TTL_MS,
        reservedMinutes: worstCaseMinutes,
        reminder30mSent: true,
        reminderStartSent: true,
        liveNotified: false,
        reminder30mStats: existing?.reminder30mStats,
        reminderStartStats: existing?.reminderStartStats,
        updatedAtMs: input.nowMs,
      };
      snap.sessions = pruneSessionsMap(snap.sessions);

      return {
        ok: true,
        lockToken: input.lockToken,
        reservedMinutes: worstCaseMinutes,
        totalReservedMinutes: otherReservedMinutes + worstCaseMinutes,
      };
    });
  }

  async commitStartedSession(input: {
    sessionId: string;
    lockToken: string;
    roomName: string;
    roomUrl: string;
    startedAtMs: number;
    expiresAtMs: number;
    durationMinutes: number;
    maxParticipants: number;
    title: string;
    theme: string;
  }): Promise<StoredSessionRecord> {
    return this.runExclusive((snap) => {
      const existing = snap.sessions[input.sessionId];
      if (!existing || existing.lockToken !== input.lockToken) {
        throw new Error('Verrou de démarrage expiré ou invalidé avant l’enregistrement.');
      }
      const next: StoredSessionRecord = {
        ...existing,
        title: input.title,
        theme: input.theme,
        durationMinutes: input.durationMinutes,
        maxParticipants: input.maxParticipants,
        status: 'live',
        roomName: input.roomName,
        roomUrl: input.roomUrl,
        startedAtMs: input.startedAtMs,
        expiresAtMs: input.expiresAtMs,
        lockToken: undefined,
        lockExpiresAtMs: undefined,
        reservedMinutes: undefined,
        reminder30mSent: true,
        reminderStartSent: true,
        liveNotified: false, // Will be set accurately after push attempt
        lastCloseError: undefined,
        updatedAtMs: input.startedAtMs,
      };
      snap.sessions[input.sessionId] = next;
      return next;
    });
  }

  async releaseStartLock(input: {
    sessionId: string;
    lockToken: string;
    nowMs: number;
  }): Promise<void> {
    await this.runExclusive((snap) => {
      const existing = snap.sessions[input.sessionId];
      if (!existing || existing.lockToken !== input.lockToken || existing.status !== 'starting') {
        return;
      }
      existing.status = 'scheduled';
      existing.lockToken = undefined;
      existing.lockExpiresAtMs = undefined;
      existing.reservedMinutes = undefined;
      existing.updatedAtMs = input.nowMs;
    });
  }

  async recordLivePushStats(sessionId: string, stats: PushDeliveryStats): Promise<void> {
    await this.runExclusive((snap) => {
      const s = snap.sessions[sessionId];
      if (!s) return;
      s.livePushStats = stats;
      s.liveNotified = stats.sent > 0;
      s.updatedAtMs = stats.atMs;
    });
  }

  async markSessionEnded(input: {
    sessionId: string;
    endedAtMs: number;
    clearRoom?: boolean;
  }): Promise<StoredSessionRecord | null> {
    return this.runExclusive((snap) => {
      const s = snap.sessions[input.sessionId];
      if (!s) return null;
      s.status = 'ended';
      s.endedAtMs = input.endedAtMs;
      s.lockToken = undefined;
      s.lockExpiresAtMs = undefined;
      s.reservedMinutes = undefined;
      s.lastCloseError = undefined;
      if (input.clearRoom && s.roomName) {
        delete snap.pendingCleanups[s.roomName];
      }
      s.updatedAtMs = input.endedAtMs;
      return s;
    });
  }

  async recordCloseError(sessionId: string, errorMsg: string, nowMs: number): Promise<void> {
    await this.runExclusive((snap) => {
      const s = snap.sessions[sessionId];
      if (!s) return;
      s.lastCloseError = errorMsg.slice(0, 300);
      s.updatedAtMs = nowMs;
    });
  }

  async deleteSession(sessionId: string): Promise<StoredSessionRecord | null> {
    return this.runExclusive((snap) => {
      const existing = snap.sessions[sessionId] ?? null;
      delete snap.sessions[sessionId];
      return existing;
    });
  }

  async enqueuePendingCleanup(input: {
    roomName: string;
    sessionId?: string;
    reason: string;
    lastError?: string;
    nowMs: number;
  }): Promise<void> {
    await this.runExclusive((snap) => {
      const prev = snap.pendingCleanups[input.roomName];
      snap.pendingCleanups[input.roomName] = {
        roomName: input.roomName,
        sessionId: input.sessionId ?? prev?.sessionId,
        reason: input.reason.slice(0, 120),
        attempts: (prev?.attempts ?? 0) + 1,
        lastError: input.lastError?.slice(0, 300),
        createdAtMs: prev?.createdAtMs ?? input.nowMs,
        updatedAtMs: input.nowMs,
      };
    });
  }

  async removePendingCleanup(roomName: string): Promise<void> {
    await this.runExclusive((snap) => {
      delete snap.pendingCleanups[roomName];
    });
  }

  async listPendingCleanups(): Promise<PendingCleanupRecord[]> {
    const snap = await this.store.load();
    return Object.values(snap.pendingCleanups);
  }

  /**
   * Atomically claim due cron reminders BEFORE dispatching push HTTP calls,
   * preventing duplicate notifications even if two cron ticks overlap.
   */
  async claimDueReminders(nowMs: number): Promise<
    {
      session: StoredSessionRecord;
      kind: 'reminder30m' | 'reminderStart';
      minutesUntilStart: number;
    }[]
  > {
    return this.runExclusive((snap) => {
      const claimed: {
        session: StoredSessionRecord;
        kind: 'reminder30m' | 'reminderStart';
        minutesUntilStart: number;
      }[] = [];

      for (const session of Object.values(snap.sessions)) {
        if (session.status !== 'scheduled') continue;
        const deltaMs = session.scheduledAtMs - nowMs;
        const minutesUntilStart = Math.max(1, Math.round(deltaMs / 60000));

        // 30-min reminder window: between 30 min and 5 min before start
        if (deltaMs <= 30 * 60 * 1000 && deltaMs > 5 * 60 * 1000 && !session.reminder30mSent) {
          session.reminder30mSent = true;
          session.reminder30mStats = {
            status: 'pending',
            sent: 0,
            failed: 0,
            pruned: 0,
            deferred: 0,
            atMs: nowMs,
          };
          session.updatedAtMs = nowMs;
          claimed.push({ session: { ...session }, kind: 'reminder30m', minutesUntilStart });
          continue;
        }

        // Start-time reminder window: from 1 min before up to 15 min after scheduled time
        if (deltaMs <= 60 * 1000 && deltaMs >= -15 * 60 * 1000 && !session.reminderStartSent) {
          session.reminderStartSent = true;
          session.reminderStartStats = {
            status: 'pending',
            sent: 0,
            failed: 0,
            pruned: 0,
            deferred: 0,
            atMs: nowMs,
          };
          session.updatedAtMs = nowMs;
          claimed.push({ session: { ...session }, kind: 'reminderStart', minutesUntilStart: 0 });
        }
      }

      return claimed;
    });
  }

  async recordReminderStats(
    sessionId: string,
    kind: 'reminder30m' | 'reminderStart',
    stats: PushDeliveryStats,
  ): Promise<void> {
    await this.runExclusive((snap) => {
      const s = snap.sessions[sessionId];
      if (!s) return;
      if (kind === 'reminder30m') {
        s.reminder30mStats = stats;
      } else {
        s.reminderStartStats = stats;
      }
      s.updatedAtMs = stats.atMs;
    });
  }

  async listExpiredLiveSessions(nowMs: number): Promise<StoredSessionRecord[]> {
    const snap = await this.store.load();
    return Object.values(snap.sessions).filter(
      (s) => s.status === 'live' && typeof s.expiresAtMs === 'number' && nowMs >= s.expiresAtMs,
    );
  }

  // ---- Push Subscription Management (atomic, max 5 devices/UID) ----
  async listPushDevices(filterUid?: string): Promise<StoredPushDevice[]> {
    const snap = await this.store.load();
    const all = Object.values(snap.pushDevices);
    return filterUid ? all.filter((d) => d.uid === filterUid) : all;
  }

  async countPushDevices(): Promise<number> {
    const snap = await this.store.load();
    return Object.keys(snap.pushDevices).length;
  }

  async upsertPushDevice(device: StoredPushDevice): Promise<
    | { ok: true; deviceCount: number; updatedExisting: boolean }
    | { ok: false; status: 429; error: string }
  > {
    return this.runExclusive((snap) => {
      const key = `${device.uid}:${device.endpointHash}`;
      const existingSame = Boolean(snap.pushDevices[key]);
      const userDevices = Object.values(snap.pushDevices).filter((d) => d.uid === device.uid);

      if (!existingSame && userDevices.length >= MAX_PUSH_DEVICES_PER_USER) {
        return {
          ok: false,
          status: 429,
          error: `Limite de ${MAX_PUSH_DEVICES_PER_USER} appareils atteinte pour votre compte. Désactivez les notifications sur un autre appareil avant d’en ajouter un nouveau.`,
        };
      }

      snap.pushDevices[key] = device;
      const newCount = Object.values(snap.pushDevices).filter((d) => d.uid === device.uid).length;
      return { ok: true, deviceCount: newCount, updatedExisting: existingSame };
    });
  }

  async removePushDevice(input: {
    uid: string;
    endpointHash?: string;
    all?: boolean;
  }): Promise<{ removed: number; remaining: number }> {
    return this.runExclusive((snap) => {
      let removed = 0;
      if (input.endpointHash) {
        const key = `${input.uid}:${input.endpointHash}`;
        if (snap.pushDevices[key]) {
          delete snap.pushDevices[key];
          removed = 1;
        }
      } else if (input.all) {
        for (const [key, dev] of Object.entries(snap.pushDevices)) {
          if (dev.uid === input.uid) {
            delete snap.pushDevices[key];
            removed += 1;
          }
        }
      }
      const remaining = Object.values(snap.pushDevices).filter((d) => d.uid === input.uid).length;
      return { removed, remaining };
    });
  }

  async prunePushDevicesByKeys(keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    await this.runExclusive((snap) => {
      for (const k of keys) {
        delete snap.pushDevices[k];
      }
    });
  }

  // ---- Rate Limiting for POST /push/test ----
  async checkAndConsumePushTestQuota(uid: string, nowMs: number): Promise<
    | { ok: true; remainingInWindow: number }
    | { ok: false; retryAfterSec: number; error: string }
  > {
    return this.runExclusive((snap) => {
      const prev = snap.pushTestLimits[uid]?.timestamps ?? [];
      const active = prev.filter((ts) => nowMs - ts < PUSH_TEST_WINDOW_MS);

      const last = active.length > 0 ? Math.max(...active) : 0;
      if (last && nowMs - last < PUSH_TEST_COOLDOWN_MS) {
        const retryAfterSec = Math.ceil((PUSH_TEST_COOLDOWN_MS - (nowMs - last)) / 1000);
        return {
          ok: false,
          retryAfterSec,
          error: `Patientez ${retryAfterSec} seconde(s) avant de renvoyer une notification de test.`,
        };
      }

      if (active.length >= PUSH_TEST_MAX_PER_WINDOW) {
        const oldest = Math.min(...active);
        const retryAfterSec = Math.max(1, Math.ceil((PUSH_TEST_WINDOW_MS - (nowMs - oldest)) / 1000));
        return {
          ok: false,
          retryAfterSec,
          error: `Limite de ${PUSH_TEST_MAX_PER_WINDOW} tests toutes les 10 minutes atteinte. Réessayez dans ${Math.ceil(retryAfterSec / 60)} minute(s).`,
        };
      }

      active.push(nowMs);
      snap.pushTestLimits[uid] = { uid, timestamps: active };
      return { ok: true, remainingInWindow: PUSH_TEST_MAX_PER_WINDOW - active.length };
    });
  }
}
