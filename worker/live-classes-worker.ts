/**
 * DAVID LUSÓFONO — Cloudflare Worker API pour les cours en direct
 *
 * Sécurité et fiabilité :
 * - Verrouillage atomique et état autoritatif via Durable Object SQLite
 *   (`LiveSessionLockDO`, compatible forfait gratuit Cloudflare Workers).
 *   Cloudflare KV n'est JAMAIS utilisé comme verrou.
 * - Vérification cryptographique des jetons Firebase Auth (RS256 via JWKS Google,
 *   rotation kid unique, contrôle iat <= exp, auth_time).
 * - Contrôle strict des droits administrateur uniquement sur les routes admin
 *   (email vérifié OU /admins/{uid} via Firestore REST avec délai maximal 5s).
 * - Plafond budgétaire strict côté serveur (9 000 min-participants/mois,
 *   15 participants max, 60 min max, blocage >= 95 %, fail-closed sur pagination
 *   incomplète ou erreur Daily.co, gestion des réunions à cheval sur deux mois).
 * - Fermeture vérifiée des salles Daily.co : expulsion active (`POST /eject`)
 *   puis suppression (`DELETE /rooms/{name}`) avec vérification des réponses HTTP.
 *   Ne retourne jamais un succès si la fermeture n'est pas confirmée.
 * - File de nettoyage automatique (rollback + Cron retry) pour les salles orphelines.
 * - Notifications Web Push (RFC 8291/8292 VAPID) sécurisées : max 5 appareils/UID,
 *   suppression individuelle, limitation des tests, lots <= 25 (limite 50 sous-requêtes
 *   Cloudflare Free), marquage anti-doublon AVANT envoi et endpoint de statut réel.
 */

import {
  base64UrlToBytes,
  isAllowedPushEndpoint,
  sendWebPush,
  type PushSubscriptionRecord,
  type WebPushPayload,
} from './webPush.ts';
import {
  HARD_BLOCK_THRESHOLD_PERCENT,
  HARD_MAX_DURATION_MINUTES,
  HARD_MAX_PARTICIPANTS,
  HARD_MONTHLY_MINUTES_CAP,
  LiveSessionCoordinator,
  MAX_PUSH_DEVICES_PER_USER,
  PUSH_TEST_MAX_PER_WINDOW,
  summarizePushOutcome,
  type CoordinatorSnapshot,
  type CoordinatorStateStore,
  type PendingCleanupRecord,
  type PushDeliveryStats,
  type StoredPushDevice,
  type StoredSessionRecord,
} from './liveSessionCoordinator.ts';

const MIN_DURATION_MINUTES = 5;
const MAX_MEETINGS_PAGES = 10; // 1 000 réunions/mois max avant blocage fail-closed
const MAX_PUSH_BATCH_SIZE = 25; // Respecte la limite gratuite Cloudflare de 50 sous-requêtes
const MONTH_BOUNDARY_LOOKBACK_SEC = 24 * 60 * 60; // 24 h avant début de mois UTC

const DEFAULT_FIREBASE_PROJECT_ID = 'gen-lang-client-0025903956';
const DEFAULT_FIRESTORE_DB_ID = 'ai-studio-29d11557-340c-452a-bc2b-2c44414bff26';
const DEFAULT_ADMIN_EMAIL = 'doedavid456@gmail.com';
const DEFAULT_ALLOWED_ORIGINS = [
  'https://david-lusofono.david-lusofono.workers.dev',
  'https://ais-dev-nxlo4qe2e3moxfqj3r6yr4-55523719778.europe-west2.run.app',
  'https://ais-pre-nxlo4qe2e3moxfqj3r6yr4-55523719778.europe-west2.run.app',
];

const DAILY_API_BASE = 'https://api.daily.co/v1';
const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const SESSIONS_INDEX_KEY = 'sessions_index';
const ROOM_NAME_REGEX = /^dl-[a-zA-Z0-9_-]+$/;
const GLOBAL_LOCK_NAME = 'global-live-lock';

// ---- Minimal Cloudflare Worker interfaces (no @cloudflare/workers-types needed) ----
interface WorkerKVNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

interface SqlStorageCursorLike {
  toArray(): Record<string, unknown>[];
}

interface SqlStorageLike {
  exec(query: string, ...bindings: unknown[]): SqlStorageCursorLike;
}

interface DurableObjectStorageLike {
  sql: SqlStorageLike;
}

interface DurableObjectStateLike {
  storage: DurableObjectStorageLike;
}

interface DurableObjectStubLike {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

interface DurableObjectNamespaceLike {
  idFromName(name: string): unknown;
  get(id: unknown): DurableObjectStubLike;
}

export interface WorkerEnv {
  DAILY_API_KEY: string;
  LIVE_LOCK?: DurableObjectNamespaceLike;
  LIVE_KV?: WorkerKVNamespace;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
  FIREBASE_PROJECT_ID?: string;
  FIRESTORE_DATABASE_ID?: string;
  ADMIN_EMAIL?: string;
  ALLOWED_ORIGINS?: string;
  MONTHLY_MINUTES_CAP?: string;
}

interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

interface WorkerScheduledController {
  cron: string;
  scheduledTime: number;
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  idToken: string;
  isBootstrapAdmin: boolean;
  isAdmin: boolean;
}

export interface DailyMeetingRecord {
  id?: string;
  room?: string;
  ongoing?: boolean;
  duration?: number;
  max_participants?: number;
  start_time?: number;
  participants?: { duration?: number }[];
}

export interface UsageSummary {
  monthKey: string;
  usedMinutes: number;
  ongoingReservedMinutes: number;
  effectiveUsedMinutes: number;
  capMinutes: number;
  remainingMinutes: number;
  usagePercent: number;
  alertLevel: 'ok' | 'warn' | 'critical' | 'blocked';
  blockedForNewSessions: boolean;
  meetingsCount: number;
  ongoingMeetingsCount: number;
  maxParticipantsLimit: number;
  maxDurationMinutesLimit: number;
  cloudRecordingEnabled: false;
  pushConfigured: boolean;
  pushSubscribersCount: number;
  recentMeetings: {
    room: string;
    startedAtMs: number;
    participantMinutes: number;
    ongoing: boolean;
    maxParticipants: number;
  }[];
  checkedAtMs: number;
}

export interface CloseRoomResult {
  roomName: string;
  confirmedClosed: boolean;
  roomDeleted: boolean;
  ejectedCount: number;
  ejectConfirmed: boolean;
  error?: string;
  warnings: string[];
}

// =========================================================================
// Pure Daily.co Month-Boundary & Pagination Helpers (exported for unit tests)
// =========================================================================

export function estimateMeetingParticipantMinutesInMonth(
  m: DailyMeetingRecord,
  monthStartSec: number,
  nowSec: number,
): number {
  const startSec = typeof m.start_time === 'number' && m.start_time > 0 ? m.start_time : 0;
  const maxP = Math.max(1, Number(m.max_participants || 1));
  const rawDurationSec =
    typeof m.duration === 'number' && m.duration > 0
      ? m.duration
      : m.ongoing && startSec > 0
        ? Math.max(0, nowSec - startSec)
        : 0;
  const endSec = startSec > 0 ? startSec + rawDurationSec : nowSec;

  // Meeting finished strictly before the current UTC month
  if (startSec > 0 && endSec <= monthStartSec && !m.ongoing) {
    return 0;
  }

  // Meeting crossed UTC midnight from previous month into current month:
  // count conservative upper bound (overlapSec * max_participants) so we never undercount.
  if (startSec > 0 && startSec < monthStartSec && (endSec > monthStartSec || m.ongoing)) {
    const effectiveEnd = m.ongoing ? Math.max(endSec, nowSec) : endSec;
    const overlapSec = Math.max(0, effectiveEnd - monthStartSec);
    return Math.ceil((overlapSec * maxP) / 60);
  }

  // Started inside current UTC month: prefer exact participant durations when provided.
  if (Array.isArray(m.participants) && m.participants.length > 0) {
    const totalSeconds = m.participants.reduce(
      (sum, p) => sum + Math.max(0, Number(p.duration || 0)),
      0,
    );
    if (totalSeconds > 0) {
      return Math.ceil(totalSeconds / 60);
    }
  }

  return Math.ceil((rawDurationSec * maxP) / 60);
}

export async function fetchAllMonthlyMeetings(
  fetchPage: (params: URLSearchParams) => Promise<Response>,
  monthStartSec: number,
  nowSec: number,
): Promise<DailyMeetingRecord[]> {
  const lookbackStartSec = Math.max(0, monthStartSec - MONTH_BOUNDARY_LOOKBACK_SEC);
  const byId = new Map<string, DailyMeetingRecord>();
  const anonymous: DailyMeetingRecord[] = [];
  let startingAfter: string | undefined;

  for (let page = 0; page < MAX_MEETINGS_PAGES; page++) {
    const params = new URLSearchParams({
      timeframe_start: String(lookbackStartSec),
      timeframe_end: String(nowSec),
      limit: '100',
    });
    if (startingAfter) params.set('starting_after', startingAfter);

    const resp = await fetchPage(params);
    if (!resp.ok) {
      throw new Error(`Daily.co /meetings a répondu HTTP ${resp.status}`);
    }

    let body: { data?: unknown };
    try {
      body = (await resp.json()) as { data?: unknown };
    } catch {
      throw new Error('Réponse JSON Daily.co /meetings invalide.');
    }

    if (!Array.isArray(body?.data)) {
      throw new Error('Format inattendu de Daily.co /meetings (tableau data manquant).');
    }

    const items = body.data as DailyMeetingRecord[];
    for (const item of items) {
      if (item && typeof item.id === 'string' && item.id) {
        byId.set(item.id, item);
      } else if (item) {
        anonymous.push(item);
      }
    }

    if (items.length < 100) {
      return [...byId.values(), ...anonymous];
    }

    const lastId = items[items.length - 1]?.id;
    if (!lastId || typeof lastId !== 'string') {
      throw new Error('Pagination Daily.co incomplète (identifiant de curseur manquant).');
    }
    if (page === MAX_MEETINGS_PAGES - 1) {
      throw new Error(
        `Historique Daily.co incomplet (> ${MAX_MEETINGS_PAGES * 100} réunions). Démarrage bloqué par sécurité.`,
      );
    }
    if (lastId === startingAfter) {
      throw new Error('Boucle de pagination Daily.co détectée. Démarrage bloqué par sécurité.');
    }
    startingAfter = lastId;
  }

  throw new Error('Pagination Daily.co interrompue. Démarrage bloqué par sécurité.');
}

// =========================================================================
// Durable Object SQLite Wrapper (Atomic Lock & Authoritative Live State)
// =========================================================================

function createEmptySnapshot(): CoordinatorSnapshot {
  return {
    sessions: {},
    pushDevices: {},
    pendingCleanups: {},
    pushTestLimits: {},
  };
}

function createSqliteStore(sql: SqlStorageLike): CoordinatorStateStore {
  sql.exec(
    'CREATE TABLE IF NOT EXISTS coordinator_state (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL)',
  );

  return {
    async load(): Promise<CoordinatorSnapshot> {
      const rows = sql.exec('SELECT json FROM coordinator_state WHERE id = 1').toArray();
      if (rows.length === 0 || typeof rows[0]?.json !== 'string') {
        return createEmptySnapshot();
      }
      try {
        const parsed = JSON.parse(rows[0].json) as Partial<CoordinatorSnapshot>;
        return {
          sessions: parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {},
          pushDevices:
            parsed.pushDevices && typeof parsed.pushDevices === 'object' ? parsed.pushDevices : {},
          pendingCleanups:
            parsed.pendingCleanups && typeof parsed.pendingCleanups === 'object'
              ? parsed.pendingCleanups
              : {},
          pushTestLimits:
            parsed.pushTestLimits && typeof parsed.pushTestLimits === 'object'
              ? parsed.pushTestLimits
              : {},
        };
      } catch {
        throw new Error('État interne Durable Object corrompu — opération bloquée par sécurité.');
      }
    },
    async save(snapshot: CoordinatorSnapshot): Promise<void> {
      sql.exec(
        'INSERT INTO coordinator_state (id, json) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET json = excluded.json',
        JSON.stringify(snapshot),
      );
    },
  };
}

export class LiveSessionLockDO {
  private coordinator: LiveSessionCoordinator;

  constructor(state: DurableObjectStateLike) {
    this.coordinator = new LiveSessionCoordinator(createSqliteStore(state.storage.sql));
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const op = url.pathname;
    try {
      const body = request.method === 'POST' ? ((await request.json()) as Record<string, unknown>) : {};
      let result: unknown;

      switch (op) {
        case '/sessions/list':
          result = await this.coordinator.listSessions();
          break;
        case '/sessions/get':
          result = await this.coordinator.getSession(String(body.sessionId || ''));
          break;
        case '/sessions/reserved':
          result = {
            reservedMinutes: await this.coordinator.getReservedMinutes(
              Number(body.nowMs || Date.now()),
              typeof body.excludeSessionId === 'string' ? body.excludeSessionId : undefined,
            ),
          };
          break;
        case '/sessions/upsert':
          result = await this.coordinator.upsertScheduledSession(
            body as unknown as Parameters<LiveSessionCoordinator['upsertScheduledSession']>[0],
          );
          break;
        case '/sessions/acquire-lock':
          result = await this.coordinator.acquireStartLock(
            body as unknown as Parameters<LiveSessionCoordinator['acquireStartLock']>[0],
          );
          break;
        case '/sessions/commit-started':
          result = await this.coordinator.commitStartedSession(
            body as unknown as Parameters<LiveSessionCoordinator['commitStartedSession']>[0],
          );
          break;
        case '/sessions/release-lock':
          await this.coordinator.releaseStartLock(
            body as unknown as Parameters<LiveSessionCoordinator['releaseStartLock']>[0],
          );
          result = { ok: true };
          break;
        case '/sessions/live-push-stats':
          await this.coordinator.recordLivePushStats(
            String(body.sessionId || ''),
            body.stats as PushDeliveryStats,
          );
          result = { ok: true };
          break;
        case '/sessions/end':
          result = await this.coordinator.markSessionEnded(
            body as unknown as Parameters<LiveSessionCoordinator['markSessionEnded']>[0],
          );
          break;
        case '/sessions/close-error':
          await this.coordinator.recordCloseError(
            String(body.sessionId || ''),
            String(body.errorMsg || ''),
            Number(body.nowMs || Date.now()),
          );
          result = { ok: true };
          break;
        case '/sessions/delete':
          result = await this.coordinator.deleteSession(String(body.sessionId || ''));
          break;
        case '/sessions/expired-live':
          result = await this.coordinator.listExpiredLiveSessions(Number(body.nowMs || Date.now()));
          break;
        case '/cleanups/enqueue':
          await this.coordinator.enqueuePendingCleanup(
            body as unknown as Parameters<LiveSessionCoordinator['enqueuePendingCleanup']>[0],
          );
          result = { ok: true };
          break;
        case '/cleanups/remove':
          await this.coordinator.removePendingCleanup(String(body.roomName || ''));
          result = { ok: true };
          break;
        case '/cleanups/list':
          result = await this.coordinator.listPendingCleanups();
          break;
        case '/reminders/claim':
          result = await this.coordinator.claimDueReminders(Number(body.nowMs || Date.now()));
          break;
        case '/reminders/stats':
          await this.coordinator.recordReminderStats(
            String(body.sessionId || ''),
            body.kind as 'reminder30m' | 'reminderStart',
            body.stats as PushDeliveryStats,
          );
          result = { ok: true };
          break;
        case '/push/list':
          result = await this.coordinator.listPushDevices(
            typeof body.filterUid === 'string' && body.filterUid ? body.filterUid : undefined,
          );
          break;
        case '/push/count':
          result = { count: await this.coordinator.countPushDevices() };
          break;
        case '/push/upsert':
          result = await this.coordinator.upsertPushDevice(body.device as StoredPushDevice);
          break;
        case '/push/remove':
          result = await this.coordinator.removePushDevice(
            body as unknown as Parameters<LiveSessionCoordinator['removePushDevice']>[0],
          );
          break;
        case '/push/prune':
          await this.coordinator.prunePushDevicesByKeys(
            Array.isArray(body.keys) ? (body.keys as string[]) : [],
          );
          result = { ok: true };
          break;
        case '/push/test-quota':
          result = await this.coordinator.checkAndConsumePushTestQuota(
            String(body.uid || ''),
            Number(body.nowMs || Date.now()),
          );
          break;
        default:
          return new Response(JSON.stringify({ error: 'Opération DO inconnue.' }), { status: 404 });
      }

      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      return new Response(
        JSON.stringify({
          error: err instanceof Error ? err.message : 'Erreur interne Durable Object.',
        }),
        { status: 500, headers: { 'Content-Type': 'application/json' } },
      );
    }
  }
}

async function callLockDO<T>(env: WorkerEnv, op: string, payload?: unknown): Promise<T> {
  if (!env.LIVE_LOCK) {
    throw new Error(
      'Verrouillage atomique indisponible (binding Durable Object LIVE_LOCK manquant). Démarrez ou configurez wrangler.live.toml avant utilisation.',
    );
  }
  const id = env.LIVE_LOCK.idFromName(GLOBAL_LOCK_NAME);
  const stub = env.LIVE_LOCK.get(id);
  const resp = await stub.fetch(`https://live-lock.internal${op}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload ?? {}),
  });
  const data = (await resp.json()) as { error?: string } & T;
  if (!resp.ok) {
    throw new Error(data?.error || `Erreur Durable Object (${resp.status}).`);
  }
  return data;
}

// Secondary read-only backup mirror to KV (never used as lock or source of truth)
async function mirrorSessionsToKvBestEffort(env: WorkerEnv): Promise<void> {
  if (!env.LIVE_KV) return;
  try {
    const sessions = await callLockDO<StoredSessionRecord[]>(env, '/sessions/list');
    await env.LIVE_KV.put(SESSIONS_INDEX_KEY, JSON.stringify(sessions.slice(0, 60)));
  } catch {
    // Non-blocking secondary backup
  }
}

// =========================================================================
// Firebase ID Token Verification (RS256 + JWKS Rotation + Strict Claims)
// =========================================================================

let cachedJwks: { keys: JsonWebKey[]; expiresAtMs: number } | null = null;

async function getFirebaseJwks(forceRefresh = false): Promise<JsonWebKey[]> {
  const now = Date.now();
  if (!forceRefresh && cachedJwks && cachedJwks.expiresAtMs > now) {
    return cachedJwks.keys;
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  let resp: Response;
  try {
    resp = await fetch(FIREBASE_JWKS_URL, { signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
  if (!resp.ok) {
    throw new Error('Impossible de récupérer les clés publiques Firebase.');
  }
  const data = (await resp.json()) as { keys?: JsonWebKey[] };
  if (!Array.isArray(data.keys) || data.keys.length === 0) {
    throw new Error('Format JWKS Firebase invalide.');
  }
  const cacheControl = resp.headers.get('Cache-Control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const ttlSec = maxAgeMatch ? Math.min(3600, Math.max(300, Number(maxAgeMatch[1]))) : 900;
  cachedJwks = { keys: data.keys, expiresAtMs: now + ttlSec * 1000 };
  return data.keys;
}

function decodeJwtPart<T>(segment: string): T {
  const bytes = base64UrlToBytes(segment);
  const json = new TextDecoder().decode(bytes);
  return JSON.parse(json) as T;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function validateFirebaseTokenClaims(
  header: { alg?: string; kid?: string },
  payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
  },
  projectId: string,
  nowSec: number,
): boolean {
  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) return false;
  if (payload.aud !== projectId) return false;
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) return false;
  if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) return false;
  if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp) || payload.exp <= nowSec) {
    return false;
  }
  if (typeof payload.iat !== 'number' || !Number.isFinite(payload.iat) || payload.iat > nowSec + 300) {
    return false;
  }
  if (payload.iat > payload.exp) return false;
  if (
    payload.auth_time !== undefined &&
    (typeof payload.auth_time !== 'number' ||
      !Number.isFinite(payload.auth_time) ||
      payload.auth_time > nowSec + 300)
  ) {
    return false;
  }
  return true;
}

async function hasAdminDocInFirestore(
  uid: string,
  idToken: string,
  env: WorkerEnv,
): Promise<boolean> {
  const projectId = env.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT_ID;
  const dbId = env.FIRESTORE_DATABASE_ID || DEFAULT_FIRESTORE_DB_ID;
  const safeUid = encodeURIComponent(uid);
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/admins/${safeUid}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: { Authorization: `Bearer ${idToken}` },
    });
    return resp.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

async function verifyFirebaseAuth(
  request: Request,
  env: WorkerEnv,
): Promise<VerifiedFirebaseUser | null> {
  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = decodeJwtPart<{ alg?: string; kid?: string }>(parts[0]);
    const payload = decodeJwtPart<{
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      auth_time?: number;
      email?: string;
      email_verified?: boolean;
      name?: string;
    }>(parts[1]);

    const projectId = env.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT_ID;
    const nowSec = Math.floor(Date.now() / 1000);
    if (!validateFirebaseTokenClaims(header, payload, projectId, nowSec)) {
      return null;
    }

    let keys = await getFirebaseJwks(false);
    let jwk = keys.find((k) => (k as JsonWebKey & { kid?: string }).kid === header.kid);
    if (!jwk) {
      // Single forced refresh on unknown kid (Google key rotation)
      keys = await getFirebaseJwks(true);
      jwk = keys.find((k) => (k as JsonWebKey & { kid?: string }).kid === header.kid);
    }
    if (!jwk) return null;

    const publicKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    const signingData = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const signature = base64UrlToBytes(parts[2]);

    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      publicKey,
      toArrayBuffer(signature),
      toArrayBuffer(signingData),
    );
    if (!valid) return null;

    const adminEmail = (env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
    const email = typeof payload.email === 'string' ? payload.email.trim() : '';
    const emailVerified = payload.email_verified === true;
    const isBootstrapAdmin = email.toLowerCase() === adminEmail && emailVerified;

    return {
      uid: payload.sub!,
      email,
      emailVerified,
      name: sanitizeDisplayName(payload.name, 'Apprenant'),
      idToken,
      isBootstrapAdmin,
      isAdmin: isBootstrapAdmin, // Firestore /admins/{uid} checked lazily only on admin routes
    };
  } catch {
    return null;
  }
}

async function resolveIsAdmin(user: VerifiedFirebaseUser, env: WorkerEnv): Promise<boolean> {
  if (user.isBootstrapAdmin) return true;
  return hasAdminDocInFirestore(user.uid, user.idToken, env);
}

// =========================================================================
// CORS, Caps & Sanitization Helpers
// =========================================================================

function getAllowedOrigins(env: WorkerEnv): string[] {
  if (env.ALLOWED_ORIGINS && env.ALLOWED_ORIGINS.trim()) {
    return env.ALLOWED_ORIGINS.split(',')
      .map((s) => s.trim().replace(/\/+$/, ''))
      .filter(Boolean);
  }
  return DEFAULT_ALLOWED_ORIGINS;
}

function buildCorsHeaders(request: Request, env: WorkerEnv): Headers {
  const headers = new Headers();
  const origin = (request.headers.get('Origin') || '').replace(/\/+$/, '');
  const allowed = getAllowedOrigins(env);
  if (origin && allowed.includes(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Vary', 'Origin');
  }
  headers.set('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  headers.set('Access-Control-Max-Age', '86400');
  headers.set('X-Content-Type-Options', 'nosniff');
  return headers;
}

function jsonResponse(
  body: unknown,
  status: number,
  request: Request,
  env: WorkerEnv,
): Response {
  const headers = buildCorsHeaders(request, env);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(body), { status, headers });
}

function getEffectiveMonthlyCap(env: WorkerEnv): number {
  const parsed = Number(env.MONTHLY_MINUTES_CAP || HARD_MONTHLY_MINUTES_CAP);
  if (!Number.isFinite(parsed) || parsed <= 0) return HARD_MONTHLY_MINUTES_CAP;
  return Math.min(HARD_MONTHLY_MINUTES_CAP, Math.round(parsed));
}

function clampDuration(val: unknown): number {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return HARD_MAX_DURATION_MINUTES;
  return Math.max(MIN_DURATION_MINUTES, Math.min(HARD_MAX_DURATION_MINUTES, n));
}

function clampParticipants(val: unknown): number {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return HARD_MAX_PARTICIPANTS;
  return Math.max(1, Math.min(HARD_MAX_PARTICIPANTS, n));
}

function sanitizeId(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  return s.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
}

function sanitizeDisplayName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 60);
  return cleaned || fallback;
}

function isValidDailyRoomUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && parsed.hostname.toLowerCase().endsWith('.daily.co');
  } catch {
    return false;
  }
}

function isPushConfigured(env: WorkerEnv): boolean {
  return Boolean(
    env.VAPID_PUBLIC_KEY &&
      env.VAPID_PUBLIC_KEY.trim().length > 20 &&
      env.VAPID_PRIVATE_KEY &&
      env.VAPID_PRIVATE_KEY.trim().length > 20,
  );
}

async function sha256Short(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const bytes = new Uint8Array(digest);
  return Array.from(bytes.slice(0, 8))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// =========================================================================
// Web Push Broadcast (Batched <= 25 subrequests for Cloudflare Free tier)
// =========================================================================

async function broadcastPush(
  env: WorkerEnv,
  payload: WebPushPayload,
  filterUid?: string,
): Promise<{
  sent: number;
  failed: number;
  pruned: number;
  deferred: number;
  skippedReason?: string;
}> {
  if (!isPushConfigured(env)) {
    return { sent: 0, failed: 0, pruned: 0, deferred: 0, skippedReason: 'vapid_not_configured' };
  }
  const vapidPublicKey = env.VAPID_PUBLIC_KEY!.trim();
  const vapidPrivateKey = env.VAPID_PRIVATE_KEY!.trim();
  const vapidSubject = (env.VAPID_SUBJECT || `mailto:${env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL}`).trim();

  const allTargets = await callLockDO<StoredPushDevice[]>(env, '/push/list', {
    filterUid: filterUid || '',
  });
  const batch = allTargets.slice(0, MAX_PUSH_BATCH_SIZE);
  const deferred = Math.max(0, allTargets.length - batch.length);

  let sent = 0;
  let failed = 0;
  const expiredKeys: string[] = [];

  await Promise.all(
    batch.map(async (record) => {
      const sub: PushSubscriptionRecord = {
        endpoint: record.endpoint,
        keys: record.keys,
      };
      const outcome = await sendWebPush({
        subscription: sub,
        payload,
        vapidPublicKey,
        vapidPrivateKey,
        vapidSubject,
      });
      if (outcome.ok) {
        sent += 1;
      } else {
        failed += 1;
        if (outcome.expired) {
          expiredKeys.push(`${record.uid}:${record.endpointHash}`);
        }
      }
    }),
  );

  if (expiredKeys.length > 0) {
    await callLockDO(env, '/push/prune', { keys: expiredKeys }).catch(() => {});
  }

  return {
    sent,
    failed,
    pruned: expiredKeys.length,
    deferred,
  };
}

// =========================================================================
// Daily.co REST API Helpers (Strict Eject-Then-Delete Verification)
// =========================================================================

async function dailyFetch(env: WorkerEnv, path: string, init?: RequestInit): Promise<Response> {
  if (!env.DAILY_API_KEY || !env.DAILY_API_KEY.trim()) {
    throw new Error('DAILY_API_KEY manquant sur le Worker Cloudflare.');
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    return await fetch(`${DAILY_API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${env.DAILY_API_KEY.trim()}`,
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
    });
  } finally {
    clearTimeout(timeout);
  }
}

export async function closeDailyRoomVerified(
  fetchDaily: (path: string, init?: RequestInit) => Promise<Response>,
  roomName: string,
): Promise<CloseRoomResult> {
  const warnings: string[] = [];
  if (!roomName || !ROOM_NAME_REGEX.test(roomName)) {
    return {
      roomName,
      confirmedClosed: false,
      roomDeleted: false,
      ejectedCount: 0,
      ejectConfirmed: false,
      error: 'Nom de salle Daily.co invalide.',
      warnings,
    };
  }

  let ejectedCount = 0;
  let ejectConfirmed = true;

  // Step 1: Discover active participants via GET /v1/presence and eject them immediately
  try {
    const presenceResp = await fetchDaily('/presence', { method: 'GET' });
    if (presenceResp.ok) {
      const presenceMap = (await presenceResp.json()) as Record<
        string,
        { id?: string; userId?: string }[] | undefined
      >;
      const active = Array.isArray(presenceMap?.[roomName]) ? presenceMap[roomName]! : [];
      const ids = active
        .map((p) => (typeof p?.id === 'string' ? p.id : ''))
        .filter(Boolean);

      if (ids.length > 0) {
        for (let i = 0; i < ids.length; i += 100) {
          const chunk = ids.slice(i, i + 100);
          const ejectResp = await fetchDaily(`/rooms/${encodeURIComponent(roomName)}/eject`, {
            method: 'POST',
            body: JSON.stringify({ ids: chunk, ban: true }),
          });
          if (ejectResp.ok) {
            const ejectBody = (await ejectResp.json().catch(() => ({}))) as {
              ejectedIds?: string[];
            };
            ejectedCount += Array.isArray(ejectBody.ejectedIds)
              ? ejectBody.ejectedIds.length
              : chunk.length;
          } else if (ejectResp.status !== 404) {
            ejectConfirmed = false;
            warnings.push(`Expulsion des participants échouée (HTTP ${ejectResp.status}).`);
          }
        }
      }
    } else if (presenceResp.status !== 404) {
      ejectConfirmed = false;
      warnings.push(`Vérification de présence Daily.co échouée (HTTP ${presenceResp.status}).`);
    }
  } catch (err) {
    ejectConfirmed = false;
    warnings.push(
      err instanceof Error
        ? `Erreur présence/expulsion : ${err.message}`
        : 'Impossible de contacter Daily.co pour expulser les participants.',
    );
  }

  // Step 2: Delete room on Daily.co and verify response
  let roomDeleted = false;
  let deleteError: string | undefined;
  try {
    const deleteResp = await fetchDaily(`/rooms/${encodeURIComponent(roomName)}`, {
      method: 'DELETE',
    });
    if (deleteResp.ok || deleteResp.status === 404) {
      roomDeleted = true;
      if (deleteResp.status === 404) {
        // Room no longer exists at all on Daily.co
        ejectConfirmed = true;
      }
    } else {
      deleteError = `Suppression Daily.co refusée (HTTP ${deleteResp.status}).`;
    }
  } catch (err) {
    deleteError =
      err instanceof Error ? `Erreur suppression Daily.co : ${err.message}` : 'Erreur réseau DELETE Daily.co.';
  }

  const confirmedClosed = roomDeleted && ejectConfirmed;
  const error = !confirmedClosed
    ? deleteError || warnings.join(' ') || 'Fermeture non confirmée par Daily.co.'
    : undefined;

  return {
    roomName,
    confirmedClosed,
    roomDeleted,
    ejectedCount,
    ejectConfirmed,
    ...(error ? { error } : {}),
    warnings,
  };
}

async function computeMonthlyUsage(
  env: WorkerEnv,
  excludeSessionIdForReserved?: string,
): Promise<UsageSummary> {
  const now = new Date();
  const nowSec = Math.floor(now.getTime() / 1000);
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0));
  const monthStartSec = Math.floor(monthStart.getTime() / 1000);
  const monthKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;

  const capMinutes = getEffectiveMonthlyCap(env);
  const meetings = await fetchAllMonthlyMeetings(
    (params) => dailyFetch(env, `/meetings?${params.toString()}`, { method: 'GET' }),
    monthStartSec,
    nowSec,
  );

  let usedMinutes = 0;
  let ongoingMeetingsCount = 0;
  const monthlyMeetings: {
    room: string;
    startedAtMs: number;
    participantMinutes: number;
    ongoing: boolean;
    maxParticipants: number;
  }[] = [];

  for (const m of meetings) {
    const minutes = estimateMeetingParticipantMinutesInMonth(m, monthStartSec, nowSec);
    if (minutes > 0 || m.ongoing) {
      usedMinutes += minutes;
      if (m.ongoing) ongoingMeetingsCount += 1;
      monthlyMeetings.push({
        room: m.room || 'salle',
        startedAtMs: (m.start_time || 0) * 1000,
        participantMinutes: minutes,
        ongoing: Boolean(m.ongoing),
        maxParticipants: Math.max(0, Number(m.max_participants || 0)),
      });
    }
  }

  const { reservedMinutes: ongoingReservedMinutes } = await callLockDO<{ reservedMinutes: number }>(
    env,
    '/sessions/reserved',
    { nowMs: now.getTime(), excludeSessionId: excludeSessionIdForReserved },
  );

  const effectiveUsedMinutes = usedMinutes + ongoingReservedMinutes;
  const remainingMinutes = Math.max(0, capMinutes - effectiveUsedMinutes);
  const usagePercent = Math.min(100, Math.round((effectiveUsedMinutes / capMinutes) * 1000) / 10);

  let alertLevel: UsageSummary['alertLevel'] = 'ok';
  if (usagePercent >= HARD_BLOCK_THRESHOLD_PERCENT || remainingMinutes <= 0) {
    alertLevel = 'blocked';
  } else if (usagePercent >= 85) {
    alertLevel = 'critical';
  } else if (usagePercent >= 70) {
    alertLevel = 'warn';
  }

  const { count: pushSubscribersCount } = await callLockDO<{ count: number }>(env, '/push/count');
  const recentMeetings = monthlyMeetings
    .sort((a, b) => b.startedAtMs - a.startedAtMs)
    .slice(0, 20);

  return {
    monthKey,
    usedMinutes,
    ongoingReservedMinutes,
    effectiveUsedMinutes,
    capMinutes,
    remainingMinutes,
    usagePercent,
    alertLevel,
    blockedForNewSessions: alertLevel === 'blocked',
    meetingsCount: monthlyMeetings.length,
    ongoingMeetingsCount,
    maxParticipantsLimit: HARD_MAX_PARTICIPANTS,
    maxDurationMinutesLimit: HARD_MAX_DURATION_MINUTES,
    cloudRecordingEnabled: false,
    pushConfigured: isPushConfigured(env),
    pushSubscribersCount,
    recentMeetings,
    checkedAtMs: now.getTime(),
  };
}

// =========================================================================
// Cron Trigger Handler (Reminders without duplicates + Expiry + Orphan Cleanup)
// =========================================================================

async function runScheduledJob(env: WorkerEnv): Promise<void> {
  if (!env.LIVE_LOCK) return;
  const now = Date.now();

  // 1. Retry deletion of any orphaned or unconfirmed-closed Daily.co rooms
  const cleanups = await callLockDO<PendingCleanupRecord[]>(env, '/cleanups/list');
  for (const item of cleanups) {
    const closeRes = await closeDailyRoomVerified(
      (path, init) => dailyFetch(env, path, init),
      item.roomName,
    );
    if (closeRes.confirmedClosed) {
      await callLockDO(env, '/cleanups/remove', { roomName: item.roomName });
      if (item.sessionId) {
        await callLockDO(env, '/sessions/end', {
          sessionId: item.sessionId,
          endedAtMs: now,
          clearRoom: true,
        });
      }
    } else {
      await callLockDO(env, '/cleanups/enqueue', {
        roomName: item.roomName,
        sessionId: item.sessionId,
        reason: item.reason,
        lastError: closeRes.error || 'Nouvelle tentative requise',
        nowMs: now,
      });
    }
  }

  // 2. Atomically claim due reminders BEFORE sending any push HTTP requests
  const claimed = await callLockDO<
    { session: StoredSessionRecord; kind: 'reminder30m' | 'reminderStart'; minutesUntilStart: number }[]
  >(env, '/reminders/claim', { nowMs: now });

  for (const { session, kind, minutesUntilStart } of claimed) {
    let payload: WebPushPayload;
    if (kind === 'reminder30m') {
      const shortWindow = minutesUntilStart < 25;
      payload = {
        title: shortWindow ? `Cours dans ${minutesUntilStart} minutes` : 'Cours dans 30 minutes',
        body: `${session.title} — ${session.theme}. Préparez-vous pour la séance en direct.`,
        url: `/?view=live&session=${encodeURIComponent(session.id)}`,
        tag: `dl-rem30-${session.id}`,
        sessionId: session.id,
      };
    } else {
      payload = {
        title: 'C’est l’heure du cours en direct',
        body: `${session.title} est prévu maintenant. Rejoignez votre espace DAVID LUSÓFONO.`,
        url: `/?view=live&session=${encodeURIComponent(session.id)}`,
        tag: `dl-start-${session.id}`,
        sessionId: session.id,
      };
    }

    const pushOutcome = await broadcastPush(env, payload);
    const stats = summarizePushOutcome(pushOutcome, Date.now());
    await callLockDO(env, '/reminders/stats', {
      sessionId: session.id,
      kind,
      stats,
    });
  }

  // 3. Failsafe forced shutdown for any live room past its hard expiration
  const expired = await callLockDO<StoredSessionRecord[]>(env, '/sessions/expired-live', {
    nowMs: now,
  });
  for (const session of expired) {
    if (session.roomName) {
      const closeRes = await closeDailyRoomVerified(
        (path, init) => dailyFetch(env, path, init),
        session.roomName,
      );
      if (closeRes.confirmedClosed) {
        await callLockDO(env, '/sessions/end', {
          sessionId: session.id,
          endedAtMs: now,
          clearRoom: true,
        });
      } else {
        await callLockDO(env, '/sessions/close-error', {
          sessionId: session.id,
          errorMsg: closeRes.error || 'Fermeture expirée non confirmée',
          nowMs: now,
        });
        await callLockDO(env, '/cleanups/enqueue', {
          roomName: session.roomName,
          sessionId: session.id,
          reason: 'expired_failsafe',
          lastError: closeRes.error,
          nowMs: now,
        });
      }
    } else {
      await callLockDO(env, '/sessions/end', {
        sessionId: session.id,
        endedAtMs: now,
      });
    }
  }

  await mirrorSessionsToKvBestEffort(env);
}

// =========================================================================
// Main Worker Export
// =========================================================================

export default {
  async fetch(
    request: Request,
    env: WorkerEnv,
    ctx: WorkerExecutionContext,
  ): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: buildCorsHeaders(request, env) });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    // 1. Public health check (zero secrets exposed)
    if (request.method === 'GET' && path === '/health') {
      return jsonResponse(
        {
          ok: true,
          capMinutes: getEffectiveMonthlyCap(env),
          maxParticipants: HARD_MAX_PARTICIPANTS,
          maxDurationMinutes: HARD_MAX_DURATION_MINUTES,
          cloudRecordingEnabled: false,
          pushConfigured: isPushConfigured(env),
          atomicLockConfigured: Boolean(env.LIVE_LOCK),
          maxPushDevicesPerUser: MAX_PUSH_DEVICES_PER_USER,
        },
        200,
        request,
        env,
      );
    }

    // 2. Every other endpoint requires a verified Firebase Auth ID token
    const user = await verifyFirebaseAuth(request, env);
    if (!user) {
      return jsonResponse(
        { error: 'Authentification Firebase requise ou expirée.' },
        401,
        request,
        env,
      );
    }

    // 3. Fail closed if Durable Object atomic lock is not bound
    if (!env.LIVE_LOCK) {
      return jsonResponse(
        {
          error:
            'Configuration serveur incomplète : verrouillage atomique LIVE_LOCK (Durable Object) non lié.',
        },
        503,
        request,
        env,
      );
    }

    // 4. Push Subscription endpoints (max 5 devices/UID, individual delete, rate-limited test)
    if (request.method === 'GET' && path === '/push/status') {
      const devices = await callLockDO<StoredPushDevice[]>(env, '/push/list', {
        filterUid: user.uid,
      });
      return jsonResponse(
        {
          subscribed: devices.length > 0,
          count: devices.length,
          maxDevices: MAX_PUSH_DEVICES_PER_USER,
          pushConfigured: isPushConfigured(env),
        },
        200,
        request,
        env,
      );
    }

    if (request.method === 'POST' && path === '/push/subscribe') {
      let body: { subscription?: PushSubscriptionRecord };
      try {
        body = (await request.json()) as { subscription?: PushSubscriptionRecord };
      } catch {
        return jsonResponse({ error: 'Requête JSON invalide.' }, 400, request, env);
      }
      const sub = body?.subscription;
      if (
        !sub ||
        typeof sub.endpoint !== 'string' ||
        sub.endpoint.length > 1000 ||
        !isAllowedPushEndpoint(sub.endpoint) ||
        !sub.keys ||
        typeof sub.keys.p256dh !== 'string' ||
        sub.keys.p256dh.length < 40 ||
        sub.keys.p256dh.length > 200 ||
        typeof sub.keys.auth !== 'string' ||
        sub.keys.auth.length < 16 ||
        sub.keys.auth.length > 100
      ) {
        return jsonResponse({ error: 'Abonnement push invalide ou non pris en charge.' }, 400, request, env);
      }

      const endpointHash = await sha256Short(sub.endpoint);
      const res = await callLockDO<
        | { ok: true; deviceCount: number; updatedExisting: boolean }
        | { ok: false; status: 429; error: string }
      >(env, '/push/upsert', {
        device: {
          uid: user.uid,
          endpointHash,
          endpoint: sub.endpoint,
          keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
          updatedAtMs: Date.now(),
        },
      });

      if (!res.ok) {
        return jsonResponse({ error: res.error }, res.status, request, env);
      }
      return jsonResponse(
        {
          ok: true,
          deviceCount: res.deviceCount,
          maxDevices: MAX_PUSH_DEVICES_PER_USER,
          pushConfigured: isPushConfigured(env),
        },
        200,
        request,
        env,
      );
    }

    if (request.method === 'DELETE' && path === '/push/subscribe') {
      let endpoint = url.searchParams.get('endpoint') || '';
      let removeAll = url.searchParams.get('all') === 'true';
      try {
        const body = (await request.json()) as { endpoint?: unknown; all?: unknown };
        if (typeof body?.endpoint === 'string') endpoint = body.endpoint;
        if (body?.all === true) removeAll = true;
      } catch {
        // Empty DELETE body is allowed when passing query params
      }

      if (!endpoint && !removeAll) {
        return jsonResponse(
          { error: 'Précisez l’appareil (endpoint) à désactiver ou all=true.' },
          400,
          request,
          env,
        );
      }

      const endpointHash = endpoint ? await sha256Short(endpoint) : undefined;
      const result = await callLockDO<{ removed: number; remaining: number }>(env, '/push/remove', {
        uid: user.uid,
        endpointHash,
        all: removeAll,
      });
      return jsonResponse({ ok: true, ...result }, 200, request, env);
    }

    if (request.method === 'POST' && path === '/push/test') {
      if (!isPushConfigured(env)) {
        return jsonResponse(
          { error: 'Les clés VAPID ne sont pas encore configurées sur le Worker Cloudflare.' },
          503,
          request,
          env,
        );
      }

      const quota = await callLockDO<
        { ok: true; remainingInWindow: number } | { ok: false; retryAfterSec: number; error: string }
      >(env, '/push/test-quota', { uid: user.uid, nowMs: Date.now() });

      if (!quota.ok) {
        const resp = jsonResponse(
          { error: quota.error, maxPerWindow: PUSH_TEST_MAX_PER_WINDOW },
          429,
          request,
          env,
        );
        resp.headers.set('Retry-After', String(quota.retryAfterSec));
        return resp;
      }

      const outcome = await broadcastPush(
        env,
        {
          title: 'Test de notification DAVID LUSÓFONO',
          body: 'Vos notifications de cours en direct sont bien actives sur cet appareil.',
          url: '/?view=live',
          tag: 'dl-test-push',
          requireInteraction: false,
        },
        user.uid,
      );
      return jsonResponse(
        { ok: outcome.sent > 0, ...outcome, remainingTests: quota.remainingInWindow },
        200,
        request,
        env,
      );
    }

    // 5. Admin-only routes (lazy Firestore /admins/{uid} lookup happens ONLY here)
    const isAdminRoute =
      (request.method === 'GET' && (path === '/usage' || path === '/sessions/statuses')) ||
      (request.method === 'POST' &&
        (path === '/sessions/sync' || path === '/sessions/start' || path === '/sessions/end')) ||
      (request.method === 'DELETE' && path.startsWith('/sessions/'));

    if (isAdminRoute) {
      user.isAdmin = await resolveIsAdmin(user, env);
      if (!user.isAdmin) {
        return jsonResponse({ error: 'Accès réservé à l’administrateur.' }, 403, request, env);
      }
    }

    // 5a. Usage dashboard
    if (request.method === 'GET' && path === '/usage') {
      try {
        const usage = await computeMonthlyUsage(env);
        return jsonResponse(usage, 200, request, env);
      } catch (err) {
        return jsonResponse(
          {
            error:
              err instanceof Error
                ? `Vérification du quota impossible : ${err.message}`
                : 'Impossible de consulter la consommation Daily.co.',
          },
          503,
          request,
          env,
        );
      }
    }

    // 5b. Real Worker-side reminder & push statuses for admin UI
    if (request.method === 'GET' && path === '/sessions/statuses') {
      const sessions = await callLockDO<StoredSessionRecord[]>(env, '/sessions/list');
      const cleanups = await callLockDO<PendingCleanupRecord[]>(env, '/cleanups/list');
      const statuses = sessions.map((s) => ({
        id: s.id,
        status: s.status,
        reminder30mSent: Boolean(s.reminder30mSent),
        reminder30mStats: s.reminder30mStats,
        reminderStartSent: Boolean(s.reminderStartSent),
        reminderStartStats: s.reminderStartStats,
        liveNotified: Boolean(s.liveNotified),
        livePushStats: s.livePushStats,
        lastCloseError: s.lastCloseError,
        pendingCleanup: cleanups.some((c) => c.sessionId === s.id || (s.roomName && c.roomName === s.roomName)),
        updatedAtMs: s.updatedAtMs,
      }));
      return jsonResponse(
        {
          sessions: statuses,
          pendingCleanupsCount: cleanups.length,
          checkedAtMs: Date.now(),
        },
        200,
        request,
        env,
      );
    }

    // 5c. Sync scheduled session metadata into Durable Object for cron reminders
    if (request.method === 'POST' && path === '/sessions/sync') {
      let body: Record<string, unknown>;
      try {
        body = (await request.json()) as Record<string, unknown>;
      } catch {
        return jsonResponse({ error: 'JSON invalide.' }, 400, request, env);
      }
      const sessionId = sanitizeId(body.id);
      if (!sessionId) {
        return jsonResponse({ error: 'Identifiant de séance manquant.' }, 400, request, env);
      }
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 160) : '';
      const theme = typeof body.theme === 'string' ? body.theme.trim().slice(0, 120) : '';
      const scheduledAtMs = Number(body.scheduledAtMs);
      const status =
        body.status === 'scheduled' ||
        body.status === 'live' ||
        body.status === 'ended' ||
        body.status === 'cancelled'
          ? body.status
          : 'scheduled';

      if (!title || !Number.isFinite(scheduledAtMs) || scheduledAtMs <= 0) {
        return jsonResponse({ error: 'Titre ou date/heure de programmation invalide.' }, 400, request, env);
      }

      const next = await callLockDO<StoredSessionRecord>(env, '/sessions/upsert', {
        id: sessionId,
        title,
        theme: theme || 'Cours de portugais',
        scheduledAtMs,
        durationMinutes: clampDuration(body.durationMinutes),
        maxParticipants: clampParticipants(body.maxParticipants),
        status,
        nowMs: Date.now(),
      });
      ctx.waitUntil(mirrorSessionsToKvBestEffort(env));
      return jsonResponse({ ok: true, session: next }, 200, request, env);
    }

    // 5d. Delete session record (close Daily room first and refuse silent success)
    if (request.method === 'DELETE' && path.startsWith('/sessions/')) {
      const sessionId = sanitizeId(path.slice('/sessions/'.length));
      if (!sessionId) {
        return jsonResponse({ error: 'Identifiant invalide.' }, 400, request, env);
      }
      const found = await callLockDO<StoredSessionRecord | null>(env, '/sessions/get', {
        sessionId,
      });
      if (found?.roomName && (found.status === 'live' || found.status === 'starting')) {
        const closeRes = await closeDailyRoomVerified(
          (p, init) => dailyFetch(env, p, init),
          found.roomName,
        );
        if (!closeRes.confirmedClosed) {
          await callLockDO(env, '/cleanups/enqueue', {
            roomName: found.roomName,
            sessionId,
            reason: 'delete_requested',
            lastError: closeRes.error,
            nowMs: Date.now(),
          });
          return jsonResponse(
            {
              ok: false,
              error: `Suppression bloquée : fermeture de la salle Daily.co non confirmée (${closeRes.error}).`,
              closeResult: closeRes,
            },
            502,
            request,
            env,
          );
        }
      }
      await callLockDO(env, '/sessions/delete', { sessionId });
      ctx.waitUntil(mirrorSessionsToKvBestEffort(env));
      return jsonResponse({ ok: true }, 200, request, env);
    }

    // 5e. Start live class (atomic Durable Object lock + fail-closed quota + verified rollback)
    if (request.method === 'POST' && path === '/sessions/start') {
      let body: Record<string, unknown>;
      try {
        body = (await request.json()) as Record<string, unknown>;
      } catch {
        return jsonResponse({ error: 'JSON invalide.' }, 400, request, env);
      }

      const sessionId = sanitizeId(body.sessionId);
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 160) : 'Cours en direct';
      const theme = typeof body.theme === 'string' ? body.theme.trim().slice(0, 120) : 'Portugais';
      const durationMinutes = clampDuration(body.durationMinutes);
      const maxParticipants = clampParticipants(body.maxParticipants);
      const teacherName = sanitizeDisplayName(body.teacherName, user.name || 'David');

      if (!sessionId) {
        return jsonResponse({ error: 'Identifiant de séance invalide.' }, 400, request, env);
      }

      // Step 1: Fail-closed quota read from Daily.co (includes month-boundary & pagination checks)
      let usage: UsageSummary;
      try {
        usage = await computeMonthlyUsage(env);
      } catch (err) {
        return jsonResponse(
          {
            error:
              'Démarrage bloqué par sécurité : impossible de vérifier le quota Daily.co actuellement.',
            details: err instanceof Error ? err.message : undefined,
          },
          503,
          request,
          env,
        );
      }

      // Step 2: Acquire atomic server-side lock & reserve budget in Durable Object SQLite
      const lockToken = crypto.randomUUID();
      const lockResult = await callLockDO<
        | { ok: true; lockToken: string; reservedMinutes: number; totalReservedMinutes: number }
        | { ok: false; status: 409 | 429; error: string; otherReservedMinutes: number }
      >(env, '/sessions/acquire-lock', {
        sessionId,
        title,
        theme,
        durationMinutes,
        maxParticipants,
        usedMinutesFromDaily: usage.usedMinutes,
        capMinutes: usage.capMinutes,
        nowMs: Date.now(),
        lockToken,
      });

      if (!lockResult.ok) {
        return jsonResponse({ error: lockResult.error, usage }, lockResult.status, request, env);
      }

      // Step 3: Create room -> token -> commit state with guaranteed rollback on ANY failure
      let createdRoomName: string | undefined;
      try {
        const nowMs = Date.now();
        const nowSec = Math.floor(nowMs / 1000);
        const expSec = nowSec + durationMinutes * 60;
        const randSuffix = crypto.randomUUID().replace(/-/g, '').slice(0, 6);
        const roomName = `dl-${sessionId.slice(0, 48)}-${randSuffix}`;

        const roomResp = await dailyFetch(env, '/rooms', {
          method: 'POST',
          body: JSON.stringify({
            name: roomName,
            privacy: 'private',
            properties: {
              exp: expSec,
              eject_at_room_exp: true,
              max_participants: maxParticipants,
              enable_recording: false,
              enable_screenshare: true,
              enable_chat: true,
              enable_people_ui: true,
              enable_prejoin_ui: true,
              enable_network_ui: true,
              enable_hand_raising: true,
              lang: 'fr',
              start_audio_off: false,
              start_video_off: false,
            },
          }),
        });

        if (!roomResp.ok) {
          const errText = await roomResp.text().catch(() => '');
          throw new Error(`Impossible de créer la salle Daily.co (${errText.slice(0, 180) || roomResp.status}).`);
        }

        const roomData = (await roomResp.json()) as { name?: string; url?: string };
        if (
          !roomData.name ||
          !ROOM_NAME_REGEX.test(roomData.name) ||
          !roomData.url ||
          !isValidDailyRoomUrl(roomData.url)
        ) {
          if (roomData.name) createdRoomName = roomData.name;
          throw new Error('Réponse de création Daily.co invalide.');
        }
        createdRoomName = roomData.name;

        const tokenResp = await dailyFetch(env, '/meeting-tokens', {
          method: 'POST',
          body: JSON.stringify({
            properties: {
              room_name: roomData.name,
              user_id: user.uid,
              user_name: teacherName,
              is_owner: true,
              exp: expSec,
              eject_at_token_exp: true,
              start_cloud_recording: false,
              start_audio_off: false,
              enable_screenshare: true,
            },
          }),
        });

        if (!tokenResp.ok) {
          throw new Error(`Impossible de générer le jeton hôte (HTTP ${tokenResp.status}).`);
        }

        const tokenData = (await tokenResp.json()) as { token?: string };
        if (!tokenData.token) {
          throw new Error('Jeton hôte Daily.co vide.');
        }

        const expiresAtMs = expSec * 1000;
        await callLockDO(env, '/sessions/commit-started', {
          sessionId,
          lockToken,
          roomName: roomData.name,
          roomUrl: roomData.url,
          startedAtMs: nowMs,
          expiresAtMs,
          durationMinutes,
          maxParticipants,
          title,
          theme,
        });

        // Push notification is sent ONLY after atomic commit succeeds
        const pushOutcome = await broadcastPush(env, {
          title: 'Cours en direct démarré',
          body: `${title} (${theme}) vient de commencer ! Appuyez pour rejoindre la classe.`,
          url: `/?view=live&session=${encodeURIComponent(sessionId)}`,
          tag: `dl-live-${sessionId}`,
          sessionId,
        });
        const pushStats = summarizePushOutcome(pushOutcome, Date.now());
        await callLockDO(env, '/sessions/live-push-stats', {
          sessionId,
          stats: pushStats,
        });
        ctx.waitUntil(mirrorSessionsToKvBestEffort(env));

        return jsonResponse(
          {
            roomName: roomData.name,
            roomUrl: roomData.url,
            token: tokenData.token,
            startedAtMs: nowMs,
            expiresAtMs,
            durationMinutes,
            maxParticipants,
            push: pushOutcome,
            pushStats,
          },
          200,
          request,
          env,
        );
      } catch (err) {
        let rollbackWarning = '';
        if (createdRoomName) {
          const rollbackRes = await closeDailyRoomVerified(
            (p, init) => dailyFetch(env, p, init),
            createdRoomName,
          );
          if (!rollbackRes.confirmedClosed) {
            rollbackWarning = ` ATTENTION : la suppression de la salle ${createdRoomName} n’a pas été confirmée (${rollbackRes.error}). Une nouvelle tentative automatique est planifiée.`;
            await callLockDO(env, '/cleanups/enqueue', {
              roomName: createdRoomName,
              sessionId,
              reason: 'start_rollback_failed',
              lastError: rollbackRes.error,
              nowMs: Date.now(),
            }).catch(() => {});
          }
        }
        await callLockDO(env, '/sessions/release-lock', {
          sessionId,
          lockToken,
          nowMs: Date.now(),
        }).catch(() => {});

        return jsonResponse(
          {
            error:
              (err instanceof Error ? err.message : 'Échec du démarrage du cours en direct.') +
              rollbackWarning,
            orphanedRoomName: rollbackWarning ? createdRoomName : undefined,
          },
          502,
          request,
          env,
        );
      }
    }

    // 5f. End live class immediately for ALL participants (verified eject + delete!)
    if (request.method === 'POST' && path === '/sessions/end') {
      let body: Record<string, unknown>;
      try {
        body = (await request.json()) as Record<string, unknown>;
      } catch {
        return jsonResponse({ error: 'JSON invalide.' }, 400, request, env);
      }
      const sessionId = sanitizeId(body.sessionId);
      const explicitRoomName =
        typeof body.roomName === 'string' && ROOM_NAME_REGEX.test(body.roomName.trim())
          ? body.roomName.trim()
          : '';

      const session = sessionId
        ? await callLockDO<StoredSessionRecord | null>(env, '/sessions/get', { sessionId })
        : null;
      const roomToClose = session?.roomName || explicitRoomName;

      if (!roomToClose) {
        if (session) {
          const endedAtMs = Date.now();
          await callLockDO(env, '/sessions/end', { sessionId, endedAtMs });
          ctx.waitUntil(mirrorSessionsToKvBestEffort(env));
          return jsonResponse({ ok: true, confirmedClosed: true, endedAtMs, ejectedCount: 0 }, 200, request, env);
        }
        return jsonResponse(
          { ok: false, error: 'Aucune salle active associée à cette séance.' },
          404,
          request,
          env,
        );
      }

      const closeRes = await closeDailyRoomVerified(
        (p, init) => dailyFetch(env, p, init),
        roomToClose,
      );

      if (!closeRes.confirmedClosed) {
        const nowMs = Date.now();
        if (session) {
          await callLockDO(env, '/sessions/close-error', {
            sessionId,
            errorMsg: closeRes.error || 'Fermeture Daily.co non confirmée.',
            nowMs,
          });
        }
        await callLockDO(env, '/cleanups/enqueue', {
          roomName: roomToClose,
          sessionId: sessionId || undefined,
          reason: 'manual_end_unconfirmed',
          lastError: closeRes.error,
          nowMs,
        });
        return jsonResponse(
          {
            ok: false,
            error: `La fermeture de la salle Daily.co n’a pas pu être confirmée : ${closeRes.error}. Une nouvelle tentative automatique est planifiée.`,
            closeResult: closeRes,
          },
          502,
          request,
          env,
        );
      }

      const endedAtMs = Date.now();
      if (session) {
        await callLockDO(env, '/sessions/end', {
          sessionId,
          endedAtMs,
          clearRoom: true,
        });
      }
      await callLockDO(env, '/cleanups/remove', { roomName: roomToClose }).catch(() => {});
      ctx.waitUntil(mirrorSessionsToKvBestEffort(env));

      return jsonResponse(
        {
          ok: true,
          confirmedClosed: true,
          roomDeleted: closeRes.roomDeleted,
          ejectedCount: closeRes.ejectedCount,
          endedAtMs,
        },
        200,
        request,
        env,
      );
    }

    // 6. Authenticated learner or admin: Join (or rejoin!) an active live class
    if (request.method === 'POST' && path === '/sessions/join') {
      let body: Record<string, unknown>;
      try {
        body = (await request.json()) as Record<string, unknown>;
      } catch {
        return jsonResponse({ error: 'JSON invalide.' }, 400, request, env);
      }

      const sessionId = sanitizeId(body.sessionId);
      if (!sessionId) {
        return jsonResponse({ error: 'Identifiant de séance manquant.' }, 400, request, env);
      }

      const session = await callLockDO<StoredSessionRecord | null>(env, '/sessions/get', {
        sessionId,
      });
      if (!session || session.status !== 'live' || !session.roomName || !session.roomUrl) {
        return jsonResponse(
          { error: 'Ce cours en direct n’est pas actif actuellement.' },
          404,
          request,
          env,
        );
      }

      const nowMs = Date.now();
      if (!session.expiresAtMs || session.expiresAtMs <= nowMs) {
        return jsonResponse(
          { error: 'Cette séance est arrivée à sa durée maximale autorisée.' },
          410,
          request,
          env,
        );
      }

      // Check admin status ONLY when issuing owner privileges (learners get false without extra Firestore call)
      const isCallerAdmin = await resolveIsAdmin(user, env);

      // Fail-closed quota check on join (excludes THIS session's own reservation so invited learners can rejoin!)
      try {
        const usage = await computeMonthlyUsage(env, sessionId);
        if (usage.usedMinutes >= usage.capMinutes || usage.effectiveUsedMinutes >= usage.capMinutes) {
          return jsonResponse(
            { error: `Plafond mensuel atteint (${usage.capMinutes} min). Connexion refusée.` },
            429,
            request,
            env,
          );
        }
      } catch {
        return jsonResponse(
          { error: 'Vérification du quota impossible pour le moment. Réessayez dans un instant.' },
          503,
          request,
          env,
        );
      }

      const displayName = sanitizeDisplayName(body.displayName, user.name || 'Apprenant');
      const nowSec = Math.floor(nowMs / 1000);
      const tokenExpSec = Math.min(
        Math.floor(session.expiresAtMs / 1000),
        nowSec + HARD_MAX_DURATION_MINUTES * 60,
      );

      const tokenResp = await dailyFetch(env, '/meeting-tokens', {
        method: 'POST',
        body: JSON.stringify({
          properties: {
            room_name: session.roomName,
            user_id: user.uid,
            user_name: displayName,
            is_owner: isCallerAdmin,
            exp: tokenExpSec,
            eject_at_token_exp: true,
            start_cloud_recording: false,
            start_audio_off: !isCallerAdmin,
            enable_screenshare: isCallerAdmin,
          },
        }),
      });

      if (!tokenResp.ok) {
        return jsonResponse(
          { error: 'Impossible de rejoindre la salle actuellement (la salle est peut-être pleine ou fermée).' },
          502,
          request,
          env,
        );
      }

      const tokenData = (await tokenResp.json()) as { token?: string };
      if (!tokenData.token) {
        return jsonResponse({ error: 'Jeton de salle Daily.co vide.' }, 502, request, env);
      }

      return jsonResponse(
        {
          roomName: session.roomName,
          roomUrl: session.roomUrl,
          token: tokenData.token,
          expiresAtMs: session.expiresAtMs,
          isOwner: isCallerAdmin,
        },
        200,
        request,
        env,
      );
    }

    return jsonResponse({ error: 'Route introuvable.' }, 404, request, env);
  },

  async scheduled(
    _controller: WorkerScheduledController,
    env: WorkerEnv,
    ctx: WorkerExecutionContext,
  ): Promise<void> {
    ctx.waitUntil(runScheduledJob(env));
  },
};
