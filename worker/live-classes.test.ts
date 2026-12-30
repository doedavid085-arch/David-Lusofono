/**
 * Suite de tests automatisés locaux pour les cours en direct DAVID LUSÓFONO.
 * Exécuter avec : npx tsx worker/live-classes.test.ts
 *
 * Couvre (sans compte Daily.co ni téléphone réel) :
 * - Démarrages simultanés (même séance & séances différentes près de 9 000 min)
 * - Rollback et file de nettoyage après échec Daily.co
 * - Calcul mensuel, réunions à cheval sur deux mois UTC, déduplication & pagination fail-closed
 * - Fermeture vérifiée des salles (expulsion + suppression + erreurs HTTP)
 * - Validation stricte des claims Firebase JWT
 * - Sécurité Web Push (domaines stricts, max 5 appareils/UID, suppression individuelle, rate limit)
 * - Anti-doublon des rappels Cron
 * - Vérification statique de firestore.rules, manifest.json, icônes PWA et sw.js
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  createInMemoryCoordinatorStore,
  LiveSessionCoordinator,
  MAX_PUSH_DEVICES_PER_USER,
  PUSH_TEST_COOLDOWN_MS,
  PUSH_TEST_MAX_PER_WINDOW,
  summarizePushOutcome,
} from './liveSessionCoordinator.ts';
import worker, {
  closeDailyRoomVerified,
  estimateMeetingParticipantMinutesInMonth,
  fetchAllMonthlyMeetings,
  validateFirebaseTokenClaims,
  type DailyMeetingRecord,
} from './live-classes-worker.ts';
import { isAllowedPushEndpoint } from './webPush.ts';

async function testConcurrentSameSessionStart() {
  const coord = new LiveSessionCoordinator(createInMemoryCoordinatorStore());
  const now = Date.now();
  const [a, b] = await Promise.all([
    coord.acquireStartLock({
      sessionId: 'sess-1',
      title: 'Conversation',
      theme: 'Café',
      durationMinutes: 45,
      maxParticipants: 10,
      usedMinutesFromDaily: 1000,
      capMinutes: 9000,
      nowMs: now,
      lockToken: 'tok-a',
    }),
    coord.acquireStartLock({
      sessionId: 'sess-1',
      title: 'Conversation',
      theme: 'Café',
      durationMinutes: 45,
      maxParticipants: 10,
      usedMinutesFromDaily: 1000,
      capMinutes: 9000,
      nowMs: now,
      lockToken: 'tok-b',
    }),
  ]);
  const winners = [a, b].filter((r) => r.ok);
  const losers = [a, b].filter((r) => !r.ok);
  assert.equal(winners.length, 1, 'Un seul démarrage simultané doit gagner pour la même séance');
  assert.equal(losers.length, 1, 'Le second démarrage doit être bloqué');
  assert.equal(losers[0].status, 409, 'Le double clic doit retourner HTTP 409');
}

async function testConcurrentDifferentSessionsNearCap() {
  const coord = new LiveSessionCoordinator(createInMemoryCoordinatorStore());
  const now = Date.now();
  // 8 100 utilisés + 450 réservés = 8 550 (95 % exact -> deuxième séance bloquée 429)
  const [a, b] = await Promise.all([
    coord.acquireStartLock({
      sessionId: 'sess-a',
      title: 'A',
      theme: 'T',
      durationMinutes: 45,
      maxParticipants: 10, // 450 min max
      usedMinutesFromDaily: 8100,
      capMinutes: 9000,
      nowMs: now,
      lockToken: 'tok-1',
    }),
    coord.acquireStartLock({
      sessionId: 'sess-b',
      title: 'B',
      theme: 'T',
      durationMinutes: 45,
      maxParticipants: 10, // 450 min max
      usedMinutesFromDaily: 8100,
      capMinutes: 9000,
      nowMs: now,
      lockToken: 'tok-2',
    }),
  ]);
  const winners = [a, b].filter((r) => r.ok);
  const losers = [a, b].filter((r) => !r.ok);
  assert.equal(winners.length, 1, 'Une seule séance doit passer près du seuil de 95 %');
  assert.equal(losers.length, 1, 'La seconde séance concurrente doit être refusée');
  assert.equal(losers[0].status, 429, 'La course budgétaire doit retourner HTTP 429');

  // Libération de verrou en cas d'erreur de création Daily.co
  const winnerToken = winners[0].ok ? winners[0].lockToken : '';
  const winnerId = a.ok ? 'sess-a' : 'sess-b';
  await coord.releaseStartLock({ sessionId: winnerId, lockToken: winnerToken, nowMs: now + 1000 });
  const reservedAfterRelease = await coord.getReservedMinutes(now + 2000);
  assert.equal(reservedAfterRelease, 0, 'Le verrou libéré doit rendre immédiatement les minutes réservées');
}

async function testRollbackQueueOnFailure() {
  const coord = new LiveSessionCoordinator(createInMemoryCoordinatorStore());
  const now = Date.now();
  await coord.enqueuePendingCleanup({
    roomName: 'dl-orphan-abc',
    sessionId: 'sess-orphan',
    reason: 'start_rollback_failed',
    lastError: 'HTTP 503',
    nowMs: now,
  });
  await coord.enqueuePendingCleanup({
    roomName: 'dl-orphan-abc',
    sessionId: 'sess-orphan',
    reason: 'start_rollback_failed',
    lastError: 'HTTP 500',
    nowMs: now + 60_000,
  });
  const list = await coord.listPendingCleanups();
  assert.equal(list.length, 1);
  assert.equal(list[0].attempts, 2);
  await coord.removePendingCleanup('dl-orphan-abc');
  assert.equal((await coord.listPendingCleanups()).length, 0);
}

async function testMonthBoundaryAndPaginationFailClosed() {
  const monthStartSec = Date.UTC(2026, 11, 1, 0, 0, 0) / 1000; // 1er déc 2026 00:00 UTC
  const nowSec = monthStartSec + 3600;

  // 1) Terminée avant le début du mois -> 0 min
  assert.equal(
    estimateMeetingParticipantMinutesInMonth(
      { id: 'm-prev', start_time: monthStartSec - 3600, duration: 1800, max_participants: 10 },
      monthStartSec,
      nowSec,
    ),
    0,
  );

  // 2) À cheval sur minuit UTC (23:30 -> 00:30, max 4 participants) -> 30 min * 4 = 120 min
  assert.equal(
    estimateMeetingParticipantMinutesInMonth(
      { id: 'm-cross', start_time: monthStartSec - 1800, duration: 3600, max_participants: 4 },
      monthStartSec,
      nowSec,
    ),
    120,
  );

  // 3) Dans le mois avec durées participants exactes (120s + 65s = 185s -> ceil = 4 min)
  assert.equal(
    estimateMeetingParticipantMinutesInMonth(
      {
        id: 'm-curr',
        start_time: monthStartSec + 600,
        duration: 300,
        max_participants: 10,
        participants: [{ duration: 120 }, { duration: 65 }],
      },
      monthStartSec,
      nowSec,
    ),
    4,
  );

  // 4) Déduplication sur deux pages + lookback 24h
  let seenLookback = '';
  let callIdx = 0;
  const deduped = await fetchAllMonthlyMeetings(
    async (params) => {
      seenLookback = params.get('timeframe_start') || '';
      callIdx += 1;
      if (callIdx === 1) {
        const page1: DailyMeetingRecord[] = Array.from({ length: 100 }, (_, i) => ({
          id: `id-${i}`,
          duration: 60,
        }));
        return new Response(JSON.stringify({ data: page1 }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          data: [
            { id: 'id-99', duration: 60 }, // doublon
            { id: 'id-100', duration: 120 },
          ],
        }),
        { status: 200 },
      );
    },
    monthStartSec,
    nowSec,
  );
  assert.equal(seenLookback, String(monthStartSec - 86400), 'La requête doit regarder 24h avant le 1er UTC');
  assert.equal(deduped.length, 101, 'Les doublons entre pages doivent être dédupliqués');

  // 5) Pagination tronquée (> 1 000 réunions) -> fail-closed (exception)
  let infiniteIdx = 0;
  await assert.rejects(
    () =>
      fetchAllMonthlyMeetings(
        async () => {
          infiniteIdx += 1;
          const page = Array.from({ length: 100 }, (_, i) => ({ id: `p${infiniteIdx}-${i}` }));
          return new Response(JSON.stringify({ data: page }), { status: 200 });
        },
        monthStartSec,
        nowSec,
      ),
    /incomplet/i,
  );

  // 6) Erreur API Daily.co -> fail-closed
  await assert.rejects(
    () =>
      fetchAllMonthlyMeetings(
        async () => new Response('error', { status: 502 }),
        monthStartSec,
        nowSec,
      ),
    /502/,
  );
}

async function testRoomCloseVerification() {
  // 1) Expulsion + suppression réussies
  const calls: string[] = [];
  const okRes = await closeDailyRoomVerified(async (path, init) => {
    calls.push(`${init?.method || 'GET'} ${path}`);
    if (path === '/presence') {
      return new Response(
        JSON.stringify({ 'dl-test-1': [{ id: 'p-1' }, { id: 'p-2' }] }),
        { status: 200 },
      );
    }
    if (path === '/rooms/dl-test-1/eject') {
      const body = JSON.parse(String(init?.body || '{}'));
      assert.equal(body.ban, true);
      assert.deepEqual(body.ids, ['p-1', 'p-2']);
      return new Response(JSON.stringify({ ejectedIds: ['p-1', 'p-2'] }), { status: 200 });
    }
    if (path === '/rooms/dl-test-1' && init?.method === 'DELETE') {
      return new Response(JSON.stringify({ deleted: true }), { status: 200 });
    }
    return new Response('not found', { status: 404 });
  }, 'dl-test-1');
  assert.equal(okRes.confirmedClosed, true);
  assert.equal(okRes.ejectedCount, 2);
  assert.equal(okRes.roomDeleted, true);
  assert.deepEqual(calls, [
    'GET /presence',
    'POST /rooms/dl-test-1/eject',
    'DELETE /rooms/dl-test-1',
  ]);

  // 2) Échec expulsion -> confirmedClosed MUST be false
  const ejectFail = await closeDailyRoomVerified(async (path, init) => {
    if (path === '/presence') {
      return new Response(JSON.stringify({ 'dl-test-2': [{ id: 'p-1' }] }), { status: 200 });
    }
    if (path.endsWith('/eject')) {
      return new Response('server error', { status: 500 });
    }
    if (init?.method === 'DELETE') {
      return new Response(JSON.stringify({ deleted: true }), { status: 200 });
    }
    return new Response('', { status: 404 });
  }, 'dl-test-2');
  assert.equal(ejectFail.confirmedClosed, false, 'Ne jamais confirmer si /eject a échoué');
  assert.equal(ejectFail.ejectConfirmed, false);

  // 3) Échec DELETE -> confirmedClosed MUST be false
  const delFail = await closeDailyRoomVerified(async (path, init) => {
    if (path === '/presence') return new Response(JSON.stringify({}), { status: 200 });
    if (init?.method === 'DELETE') return new Response('err', { status: 500 });
    return new Response('', { status: 404 });
  }, 'dl-test-3');
  assert.equal(delFail.confirmedClosed, false);
  assert.equal(delFail.roomDeleted, false);

  // 4) DELETE 404 -> la salle n'existe déjà plus -> confirmedClosed true
  const goneRes = await closeDailyRoomVerified(async (path, init) => {
    if (path === '/presence') return new Response('err', { status: 503 });
    if (init?.method === 'DELETE') return new Response('not found', { status: 404 });
    return new Response('', { status: 404 });
  }, 'dl-test-4');
  assert.equal(goneRes.confirmedClosed, true);
}

async function testPushSecurityAndRateLimits() {
  // Domain allowlist strict check
  assert.equal(isAllowedPushEndpoint('https://fcm.googleapis.com/fcm/send/abc'), true);
  assert.equal(isAllowedPushEndpoint('https://web.push.apple.com/xyz'), true);
  assert.equal(isAllowedPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/x'), true);
  assert.equal(isAllowedPushEndpoint('https://storage.googleapis.com/bucket/obj'), false, 'googleapis.com générique doit être bloqué');
  assert.equal(isAllowedPushEndpoint('https://evil.googleapis.com/send'), false);
  assert.equal(isAllowedPushEndpoint('https://user:pass@fcm.googleapis.com/fcm/send/a'), false);
  assert.equal(isAllowedPushEndpoint('https://127.0.0.1/push'), false);
  assert.equal(isAllowedPushEndpoint('https://169.254.169.254/latest'), false);
  assert.equal(isAllowedPushEndpoint('http://fcm.googleapis.com/fcm/send/a'), false);

  // Max 5 devices per UID + individual delete
  const coord = new LiveSessionCoordinator(createInMemoryCoordinatorStore());
  for (let i = 1; i <= MAX_PUSH_DEVICES_PER_USER; i++) {
    const res = await coord.upsertPushDevice({
      uid: 'u1',
      endpointHash: `h${i}`,
      endpoint: `https://fcm.googleapis.com/fcm/send/dev-${i}`,
      keys: { p256dh: 'k'.repeat(60), auth: 'a'.repeat(20) },
      updatedAtMs: Date.now(),
    });
    assert.equal(res.ok, true);
  }
  const sixth = await coord.upsertPushDevice({
    uid: 'u1',
    endpointHash: 'h6',
    endpoint: 'https://fcm.googleapis.com/fcm/send/dev-6',
    keys: { p256dh: 'k'.repeat(60), auth: 'a'.repeat(20) },
    updatedAtMs: Date.now(),
  });
  assert.equal(sixth.ok, false, 'Le 6e appareil distinct doit être refusé');
  if (!sixth.ok) assert.equal(sixth.status, 429);

  // Updating an existing endpoint must still succeed
  const renew = await coord.upsertPushDevice({
    uid: 'u1',
    endpointHash: 'h1',
    endpoint: 'https://fcm.googleapis.com/fcm/send/dev-1',
    keys: { p256dh: 'm'.repeat(60), auth: 'b'.repeat(20) },
    updatedAtMs: Date.now(),
  });
  assert.equal(renew.ok, true);

  // Individual delete must leave other 4 devices intact
  const del = await coord.removePushDevice({ uid: 'u1', endpointHash: 'h2' });
  assert.equal(del.removed, 1);
  assert.equal(del.remaining, 4);

  // Push test rate limits: cooldown 30s + max 3 per 10 min
  const t0 = 1_700_000_000_000;
  assert.equal((await coord.checkAndConsumePushTestQuota('u1', t0)).ok, true);
  assert.equal((await coord.checkAndConsumePushTestQuota('u1', t0 + 5_000)).ok, false, 'Cooldown 30s');
  assert.equal((await coord.checkAndConsumePushTestQuota('u1', t0 + PUSH_TEST_COOLDOWN_MS + 1000)).ok, true);
  assert.equal((await coord.checkAndConsumePushTestQuota('u1', t0 + 2 * PUSH_TEST_COOLDOWN_MS + 2000)).ok, true);
  const fourth = await coord.checkAndConsumePushTestQuota('u1', t0 + 3 * PUSH_TEST_COOLDOWN_MS + 3000);
  assert.equal(fourth.ok, false, `Max ${PUSH_TEST_MAX_PER_WINDOW} tests par fenêtre de 10 min`);

  // Honest push outcome summaries
  assert.equal(
    summarizePushOutcome({ sent: 0, failed: 0, pruned: 0, skippedReason: 'vapid_not_configured' }, t0).status,
    'vapid_missing',
  );
  assert.equal(summarizePushOutcome({ sent: 0, failed: 0, pruned: 0 }, t0).status, 'no_subscribers');
  assert.equal(summarizePushOutcome({ sent: 2, failed: 0, pruned: 0 }, t0).status, 'sent');
}

async function testReminderDeduplication() {
  const coord = new LiveSessionCoordinator(createInMemoryCoordinatorStore());
  const now = 1_700_000_000_000;
  await coord.upsertScheduledSession({
    id: 'rem-1',
    title: 'Portugais B1',
    theme: 'Subjonctif',
    scheduledAtMs: now + 18 * 60 * 1000, // 18 min ahead (< 25 min)
    durationMinutes: 45,
    maxParticipants: 10,
    status: 'scheduled',
    nowMs: now,
  });

  const [c1, c2] = await Promise.all([
    coord.claimDueReminders(now),
    coord.claimDueReminders(now),
  ]);
  const totalClaimed = c1.length + c2.length;
  assert.equal(totalClaimed, 1, 'Le rappel ne doit être réclamé qu’une seule fois même en concurrence');
  const item = c1[0] || c2[0];
  assert.equal(item.kind, 'reminder30m');
  assert.equal(item.minutesUntilStart, 18);
}

async function testFirebaseClaimsAndWorkerResponses() {
  const projectId = 'gen-lang-client-0025903956';
  const now = 1_800_000_000;
  const goodHeader = { alg: 'RS256', kid: 'abc' };
  const goodPayload = {
    aud: projectId,
    iss: `https://securetoken.google.com/${projectId}`,
    sub: 'user-123',
    iat: now - 60,
    exp: now + 3600,
    auth_time: now - 60,
  };
  assert.equal(validateFirebaseTokenClaims(goodHeader, goodPayload, projectId, now), true);
  assert.equal(
    validateFirebaseTokenClaims(goodHeader, { ...goodPayload, iat: goodPayload.exp + 10 }, projectId, now),
    false,
    'iat > exp doit être refusé',
  );
  assert.equal(
    validateFirebaseTokenClaims(goodHeader, { ...goodPayload, exp: now - 1 }, projectId, now),
    false,
    'Jeton expiré doit être refusé',
  );
  assert.equal(
    validateFirebaseTokenClaims(goodHeader, { ...goodPayload, aud: 'wrong' }, projectId, now),
    false,
  );
  assert.equal(
    validateFirebaseTokenClaims({ alg: 'HS256', kid: 'abc' }, goodPayload, projectId, now),
    false,
  );
  assert.equal(
    validateFirebaseTokenClaims(goodHeader, { ...goodPayload, auth_time: now + 9999 }, projectId, now),
    false,
  );

  // Worker /health clamps cap to 9000 & exposes atomicLockConfigured: false when unbound
  const env = {
    DAILY_API_KEY: '',
    MONTHLY_MINUTES_CAP: '999999',
    ALLOWED_ORIGINS: 'https://david-lusofono.david-lusofono.workers.dev',
  };
  const health = await worker.fetch(
    new Request('https://worker.example/health', {
      headers: { Origin: 'https://evil.example' },
    }),
    env,
    { waitUntil: () => {} },
  );
  assert.equal(health.status, 200);
  assert.equal(health.headers.get('Access-Control-Allow-Origin'), null, 'Pas de CORS wildcard ni origine inconnue');
  const healthBody = (await health.json()) as {
    capMinutes: number;
    cloudRecordingEnabled: boolean;
    atomicLockConfigured: boolean;
  };
  assert.equal(healthBody.capMinutes, 9000);
  assert.equal(healthBody.cloudRecordingEnabled, false);
  assert.equal(healthBody.atomicLockConfigured, false);

  // Protected route refuses unauthenticated call
  const unauth = await worker.fetch(
    new Request('https://worker.example/usage'),
    env,
    { waitUntil: () => {} },
  );
  assert.equal(unauth.status, 401);
}

async function testStaticRulesAndPwaFiles() {
  const rules = fs.readFileSync('firestore.rules', 'utf8');
  assert.match(rules, /get\(\/databases\/\$\(database\)\/documents\/liveSessions\/\$\(sessionId\)\)\.data\.status == 'live'/);
  assert.match(rules, /data\.durationMinutes <= 60/);
  assert.match(rules, /data\.maxParticipants <= 15/);
  assert.match(rules, /incoming\(\)\.presence == 'left'/);

  const manifest = JSON.parse(fs.readFileSync('public/manifest.json', 'utf8')) as {
    name: string;
    short_name: string;
    display: string;
    icons: { src: string; sizes: string; purpose: string }[];
  };
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.short_name.length <= 12);
  for (const icon of manifest.icons) {
    assert.ok(fs.existsSync(`public${icon.src}`), `Icône manquante: public${icon.src}`);
  }
  assert.ok(fs.existsSync('public/apple-touch-icon.png'));
  assert.ok(fs.existsSync('public/sw.js'));
  const sw = fs.readFileSync('public/sw.js', 'utf8');
  assert.match(sw, /\/pwa-192x192\.png/);

  const html = fs.readFileSync('index.html', 'utf8');
  assert.match(html, /rel="manifest" href="\/manifest\.json"/);
  assert.match(html, /rel="apple-touch-icon"/);

  const toml = fs.readFileSync('worker/wrangler.live.toml.example', 'utf8');
  assert.match(toml, /new_sqlite_classes = \["LiveSessionLockDO"\]/);
}

async function main() {
  await testConcurrentSameSessionStart();
  await testConcurrentDifferentSessionsNearCap();
  await testRollbackQueueOnFailure();
  await testMonthBoundaryAndPaginationFailClosed();
  await testRoomCloseVerification();
  await testPushSecurityAndRateLimits();
  await testReminderDeduplication();
  await testFirebaseClaimsAndWorkerResponses();
  await testStaticRulesAndPwaFiles();
  console.log('ALL_LIVE_CLASSES_AUDIT_FIX_TESTS_PASSED');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
