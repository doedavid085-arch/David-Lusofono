import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  limit,
  serverTimestamp,
  Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  LIVE_MAX_DURATION_MINUTES,
  LIVE_MAX_PARTICIPANTS,
  type CEFRLevelOrAll,
  type ContentVariant,
  type LiveParticipant,
  type LiveSession,
  type LiveUsageSummary,
} from '../types';
import { toMillis } from './videoUtils';

export function getLiveApiUrl(): string {
  const raw = (import.meta.env.VITE_LIVE_API_URL as string | undefined) || '';
  return raw.trim().replace(/\/+$/, '');
}

export function isLiveApiConfigured(): boolean {
  const url = getLiveApiUrl();
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.hostname === 'localhost';
  } catch {
    return false;
  }
}

export function getLocalTimeZoneLabel(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local';
    const offsetMin = -new Date().getTimezoneOffset();
    const sign = offsetMin >= 0 ? '+' : '-';
    const absH = Math.floor(Math.abs(offsetMin) / 60);
    const absM = Math.abs(offsetMin) % 60;
    const offsetStr = absM > 0 ? `UTC${sign}${absH}:${String(absM).padStart(2, '0')}` : `UTC${sign}${absH}`;
    return `${tz} (${offsetStr})`;
  } catch {
    return 'Fuseau local';
  }
}

export function formatLiveDateTime(value: unknown): string {
  const ms = toMillis(value);
  if (!ms) return 'Date à définir';
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(new Date(ms));
}

export function toDatetimeLocalInput(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function isSessionActiveNow(session: LiveSession, nowMs: number = Date.now()): boolean {
  if (session.status !== 'live') return false;
  const expiresMs = toMillis(session.expiresAt);
  if (expiresMs && expiresMs <= nowMs) return false;
  return true;
}

// ---- Authenticated Worker Requests ----

export async function liveWorkerFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const baseUrl = getLiveApiUrl();
  if (!baseUrl) {
    throw new Error(
      'Le Worker Cloudflare des cours en direct n’est pas encore configuré (variable VITE_LIVE_API_URL manquante). Aucun appel vidéo ne peut démarrer tant qu’il n’est pas déployé.',
    );
  }
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Vous devez être connecté pour accéder aux cours en direct.');
  }
  const idToken = await user.getIdToken();
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const serverMsg =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Erreur serveur (${response.status})`;
    throw new Error(serverMsg);
  }
  return data as T;
}

export async function fetchLiveUsage(): Promise<LiveUsageSummary> {
  return liveWorkerFetch<LiveUsageSummary>('/usage', { method: 'GET' });
}

export interface WorkerPushStats {
  status: 'pending' | 'sent' | 'partial' | 'vapid_missing' | 'no_subscribers' | 'failed';
  sent: number;
  failed: number;
  pruned: number;
  deferred: number;
  skippedReason?: string;
  atMs: number;
}

export interface WorkerSessionStatus {
  id: string;
  status: string;
  reminder30mSent: boolean;
  reminder30mStats?: WorkerPushStats;
  reminderStartSent: boolean;
  reminderStartStats?: WorkerPushStats;
  liveNotified: boolean;
  livePushStats?: WorkerPushStats;
  lastCloseError?: string;
  pendingCleanup: boolean;
  updatedAtMs: number;
}

export async function fetchWorkerSessionStatuses(): Promise<{
  sessions: WorkerSessionStatus[];
  pendingCleanupsCount: number;
  checkedAtMs: number;
}> {
  return liveWorkerFetch('/sessions/statuses', { method: 'GET' });
}

export async function syncSessionToWorker(session: {
  id: string;
  title: string;
  theme: string;
  scheduledAtMs: number;
  durationMinutes: number;
  maxParticipants: number;
  status: LiveSession['status'];
}): Promise<void> {
  if (!isLiveApiConfigured()) return;
  await liveWorkerFetch('/sessions/sync', {
    method: 'POST',
    body: JSON.stringify(session),
  });
}

export async function deleteSessionOnWorker(sessionId: string): Promise<void> {
  if (!isLiveApiConfigured()) return;
  await liveWorkerFetch(`/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' });
}

export interface StartLiveResponse {
  roomName: string;
  roomUrl: string;
  token: string;
  startedAtMs: number;
  expiresAtMs: number;
  durationMinutes: number;
  maxParticipants: number;
  push?: {
    sent: number;
    failed: number;
    pruned: number;
    skippedReason?: string;
  };
}

export async function startLiveSessionOnWorker(params: {
  sessionId: string;
  title: string;
  theme: string;
  durationMinutes: number;
  maxParticipants: number;
  teacherName: string;
}): Promise<StartLiveResponse> {
  return liveWorkerFetch<StartLiveResponse>('/sessions/start', {
    method: 'POST',
    body: JSON.stringify({
      ...params,
      durationMinutes: Math.max(5, Math.min(LIVE_MAX_DURATION_MINUTES, Math.round(params.durationMinutes))),
      maxParticipants: Math.max(1, Math.min(LIVE_MAX_PARTICIPANTS, Math.round(params.maxParticipants))),
    }),
  });
}

export interface JoinLiveResponse {
  roomName: string;
  roomUrl: string;
  token: string;
  expiresAtMs: number;
  isOwner: boolean;
}

export async function joinLiveSessionOnWorker(params: {
  sessionId: string;
  displayName: string;
}): Promise<JoinLiveResponse> {
  return liveWorkerFetch<JoinLiveResponse>('/sessions/join', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export interface EndLiveResponse {
  ok: boolean;
  confirmedClosed: boolean;
  roomDeleted?: boolean;
  ejectedCount?: number;
  endedAtMs?: number;
}

export async function endLiveSessionOnWorker(params: {
  sessionId: string;
  roomName?: string;
}): Promise<EndLiveResponse> {
  if (!isLiveApiConfigured()) {
    throw new Error(
      'Impossible de confirmer la fermeture de la salle Daily.co : le Worker Cloudflare (VITE_LIVE_API_URL) n’est pas configuré.',
    );
  }
  const result = await liveWorkerFetch<EndLiveResponse>('/sessions/end', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  if (!result?.ok || !result.confirmedClosed) {
    throw new Error('La fermeture de la salle Daily.co n’a pas été confirmée par le serveur.');
  }
  return result;
}

// ---- Firestore Live Sessions ----

export function subscribeLiveSessions(
  isAdmin: boolean,
  onData: (sessions: LiveSession[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = isAdmin
    ? query(collection(db, 'liveSessions'), limit(80))
    : query(
        collection(db, 'liveSessions'),
        where('status', 'in', ['scheduled', 'live', 'ended']),
        limit(50),
      );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<LiveSession, 'id'>) }))
        .sort((a, b) => {
          // Live sessions first, then upcoming scheduled ascending, then past descending
          const rank = (s: LiveSession) => (isSessionActiveNow(s) ? 0 : s.status === 'scheduled' ? 1 : 2);
          const ra = rank(a);
          const rb = rank(b);
          if (ra !== rb) return ra - rb;
          if (ra === 1) return toMillis(a.scheduledAt) - toMillis(b.scheduledAt);
          return toMillis(b.scheduledAt) - toMillis(a.scheduledAt);
        });
      onData(list);
    },
    (err) => {
      onError?.(err instanceof Error ? err : new Error(String(err)));
    },
  );
}

export function subscribeSessionParticipants(
  sessionId: string,
  onData: (participants: LiveParticipant[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'liveSessions', sessionId, 'participants'),
    where('sessionId', '==', sessionId),
    limit(40),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<LiveParticipant, 'id'>) }))
        .sort((a, b) => {
          if (a.role !== b.role) return a.role === 'host' ? -1 : 1;
          return a.displayName.localeCompare(b.displayName);
        });
      onData(list);
    },
    () => {
      onData([]);
    },
  );
}

export async function adminCreateScheduledSession(
  adminUid: string,
  input: {
    title: string;
    theme: string;
    description: string;
    level: CEFRLevelOrAll;
    variant: ContentVariant;
    scheduledAtMs: number;
    durationMinutes: number;
    maxParticipants: number;
    teacherName?: string;
  },
): Promise<{ id: string; workerSynced: boolean; workerSyncError?: string }> {
  const durationMinutes = Math.max(5, Math.min(LIVE_MAX_DURATION_MINUTES, Math.round(input.durationMinutes)));
  const maxParticipants = Math.max(1, Math.min(LIVE_MAX_PARTICIPANTS, Math.round(input.maxParticipants)));
  const ref = doc(collection(db, 'liveSessions'));

  try {
    await setDoc(ref, {
      title: input.title.trim().slice(0, 160),
      theme: input.theme.trim().slice(0, 120),
      description: input.description.trim().slice(0, 1000),
      level: input.level,
      variant: input.variant,
      scheduledAt: Timestamp.fromMillis(input.scheduledAtMs),
      durationMinutes,
      maxParticipants,
      status: 'scheduled',
      teacherName: (input.teacherName || 'David').trim().slice(0, 100),
      roomName: '',
      roomUrl: '',
      reminder30mSent: false,
      reminderStartSent: false,
      liveNotified: false,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'liveSessions');
  }

  let workerSynced = false;
  let workerSyncError: string | undefined;
  if (isLiveApiConfigured()) {
    try {
      await syncSessionToWorker({
        id: ref.id,
        title: input.title.trim().slice(0, 160),
        theme: input.theme.trim().slice(0, 120),
        scheduledAtMs: input.scheduledAtMs,
        durationMinutes,
        maxParticipants,
        status: 'scheduled',
      });
      workerSynced = true;
    } catch (err) {
      workerSyncError = err instanceof Error ? err.message : 'Synchronisation Worker en attente.';
    }
  }

  return { id: ref.id, workerSynced, workerSyncError };
}

export async function adminMarkSessionLiveInFirestore(
  sessionId: string,
  payload: {
    roomName: string;
    roomUrl: string;
    startedAtMs: number;
    expiresAtMs: number;
    durationMinutes: number;
    maxParticipants: number;
    liveNotified?: boolean;
  },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'liveSessions', sessionId), {
      status: 'live',
      roomName: payload.roomName.slice(0, 120),
      roomUrl: payload.roomUrl.slice(0, 1000),
      startedAt: Timestamp.fromMillis(payload.startedAtMs),
      expiresAt: Timestamp.fromMillis(payload.expiresAtMs),
      durationMinutes: Math.max(5, Math.min(LIVE_MAX_DURATION_MINUTES, Math.round(payload.durationMinutes))),
      maxParticipants: Math.max(1, Math.min(LIVE_MAX_PARTICIPANTS, Math.round(payload.maxParticipants))),
      liveNotified: Boolean(payload.liveNotified),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `liveSessions/${sessionId}`);
  }
}

export async function adminMarkSessionEndedInFirestore(sessionId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'liveSessions', sessionId), {
      status: 'ended',
      endedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `liveSessions/${sessionId}`);
  }
}

export async function adminCancelScheduledSession(session: LiveSession): Promise<void> {
  try {
    await updateDoc(doc(db, 'liveSessions', session.id), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
    if (isLiveApiConfigured()) {
      await syncSessionToWorker({
        id: session.id,
        title: session.title,
        theme: session.theme,
        scheduledAtMs: toMillis(session.scheduledAt),
        durationMinutes: session.durationMinutes,
        maxParticipants: session.maxParticipants,
        status: 'cancelled',
      }).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `liveSessions/${session.id}`);
  }
}

export async function adminDeleteLiveSession(sessionId: string): Promise<void> {
  if (isLiveApiConfigured()) {
    await deleteSessionOnWorker(sessionId);
  }
  try {
    await deleteDoc(doc(db, 'liveSessions', sessionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `liveSessions/${sessionId}`);
  }
}

export async function recordParticipantPresence(params: {
  sessionId: string;
  uid: string;
  displayName: string;
  role: 'host' | 'learner';
  presence: 'joined' | 'left';
}): Promise<void> {
  const ref = doc(db, 'liveSessions', params.sessionId, 'participants', params.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        sessionId: params.sessionId,
        uid: params.uid,
        displayName: (params.displayName || 'Apprenant').trim().slice(0, 100),
        role: params.role,
        presence: params.presence,
        mutedByHost: false,
        ...(params.presence === 'left' ? { leftAt: serverTimestamp() } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: (params.displayName || 'Apprenant').trim().slice(0, 100),
        presence: params.presence,
        ...(params.presence === 'left' ? { leftAt: serverTimestamp() } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-blocking presence update (rules may not be published yet during preview)
  }
}

export async function adminToggleParticipantMutedFlag(
  sessionId: string,
  participantUid: string,
  mutedByHost: boolean,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'liveSessions', sessionId, 'participants', participantUid), {
      mutedByHost,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking UI sync
  }
}
