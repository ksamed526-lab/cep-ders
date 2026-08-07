// Faz 6 — senkronizasyon kuyruğu, çakışma kuralları ve dışa aktarma testleri (node:test, saf).
// NOT: Bunlar mock/stub ile yazılmış MANTIK testleridir; gerçek sunucu/entegrasyon testi DEĞİLDİR.
// Gerçek Supabase bağlantısı, yapılandırma ve kurulum olmadan doğrulanamaz (docs/PHASE-6-ACCOUNT-SYNC.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSyncEvent, enqueueSyncEvent, prepareSyncBatch, applySyncSuccess, applySyncFailure,
  pruneQueue, queueSummary, retryDelayMs, isRetryDue, dedupeById, mergeFavorites,
  mergeReviewStates, mergeSettings, resolveExamAttemptConflict, computeDailyProgress,
  reconcileQueueAfterMerge, buildUserExport, localDayKey, MAX_ATTEMPTS, validateSyncEvent,
} from '../sync-core.js';

function nowIso() { return '2026-08-06T08:00:00.000Z'; }
function at(iso) { return new Date(iso); }

function makeAttempt(id, overrides = {}) {
  return {
    attemptId: id, sessionId: `s-${id}`, questionId: `q-${id}`, selectedOptionId: 'A',
    isCorrect: true, answeredAt: nowIso(), durationMs: 5000, wasSkipped: false,
    contentVersion: '0.1.0', ...overrides,
  };
}

// ---------------- KUYRUK ----------------

test('createSyncEvent idempotent eventId ile geçerli olay üretir', () => {
  const e = createSyncEvent({ entityType: 'answerAttempt', entityId: 'a-1', payload: { questionId: 'q1' }, now: at(nowIso()) });
  assert.ok(e.eventId);
  assert.equal(e.status, 'pending');
  assert.equal(validateSyncEvent(e).ok, true);
  // aynı içerikle verilen eventId korunur
  const e2 = createSyncEvent({ entityType: 'answerAttempt', entityId: 'a-1', payload: {}, now: at(nowIso()), eventId: 'ev-x' });
  assert.equal(e2.eventId, 'ev-x');
});

test('geçersiz olay reddedilir', () => {
  assert.throws(() => createSyncEvent({ entityType: 'yok', entityId: '1', payload: {} }));
  assert.throws(() => createSyncEvent({ entityType: 'settings', entityId: 'app', operation: 'delete', payload: {} }));
  assert.equal(validateSyncEvent({}).ok, false);
});

test('enqueueSyncEvent aynı entity için bekleyen kaydı ezer (kopya oluşmaz)', () => {
  const first = createSyncEvent({ entityType: 'reviewState', entityId: 'q1', payload: { updatedAt: '2026-08-06T08:00:00.000Z' }, now: at(nowIso()) });
  const second = createSyncEvent({ entityType: 'reviewState', entityId: 'q1', payload: { updatedAt: '2026-08-06T09:00:00.000Z' }, now: at('2026-08-06T09:00:00.000Z') });
  const queue = enqueueSyncEvent([first], second);
  assert.equal(queue.length, 1);
  assert.equal(queue[0].payload.updatedAt, '2026-08-06T09:00:00.000Z');
});

test('favori add sonrası delete tek kayda iner (net delete)', () => {
  const add = createSyncEvent({ entityType: 'favorite', entityId: 'q9', operation: 'upsert', payload: { questionId: 'q9' }, now: at(nowIso()) });
  const del = createSyncEvent({ entityType: 'favorite', entityId: 'q9', operation: 'delete', payload: { questionId: 'q9' }, now: at('2026-08-06T09:00:00.000Z') });
  const queue = enqueueSyncEvent([add], del);
  assert.equal(queue.length, 1);
  assert.equal(queue[0].operation, 'delete');
});

test('prepareSyncBatch önce append-only türleri sonra ayarları gönderir; limit uygular', () => {
  const events = [
    createSyncEvent({ entityType: 'settings', entityId: 'app', payload: {}, now: at(nowIso()) }),
    createSyncEvent({ entityType: 'examAttempt', entityId: 'ma-1', payload: {}, now: at(nowIso()) }),
    createSyncEvent({ entityType: 'answerAttempt', entityId: 'a-1', payload: {}, now: at(nowIso()) }),
  ];
  const { batch } = prepareSyncBatch(events, { limit: 10, now: at(nowIso()) });
  assert.deepEqual(batch.map((e) => e.entityType), ['examAttempt', 'answerAttempt', 'settings']);
  const small = prepareSyncBatch(events, { limit: 1, now: at(nowIso()) });
  assert.equal(small.batch.length, 1);
  assert.equal(small.batch[0].status, 'uploading');
});

test('retry bekleme süresi deneme sayısıyla büyür', () => {
  assert.equal(retryDelayMs({ attempts: 0 }, at(nowIso())), 0);
  assert.equal(retryDelayMs({ attempts: 1 }, at(nowIso())), 30000);
  assert.equal(retryDelayMs({ attempts: 2 }, at(nowIso())), 120000);
  assert.equal(retryDelayMs({ attempts: 9 }, at(nowIso())), 300000);
  // 1 başarısız deneme sonrası 30 sn beklenir
  assert.equal(isRetryDue({ attempts: 1, lastAttemptAt: nowIso() }, at('2026-08-06T08:00:10.000Z')), false);
  assert.equal(isRetryDue({ attempts: 1, lastAttemptAt: nowIso() }, at('2026-08-06T08:00:40.000Z')), true);
});

test('başarısızlık önce retry, MAX_ATTEMPTS sonrası failed olur', () => {
  const e = createSyncEvent({ entityType: 'answerAttempt', entityId: 'a-1', payload: {}, now: at(nowIso()) });
  let queue = [e];
  for (let i = 0; i < MAX_ATTEMPTS; i += 1) {
    queue = applySyncFailure(queue, [e.eventId], { now: at(nowIso()), error: 'network' });
  }
  assert.equal(queue[0].status, 'failed');
  assert.equal(queue[0].attempts, MAX_ATTEMPTS);
  assert.equal(queue[0].error, 'network');
  // başarılı gönderim synced yapar
  queue = applySyncSuccess(queue, [e.eventId], { now: at(nowIso()) });
  assert.equal(queue[0].status, 'synced');
});

test('kuyruk özeti ve budama', () => {
  const events = [
    { status: 'pending' }, { status: 'retry' }, { status: 'failed' },
    { status: 'synced', createdAt: '2026-01-01' }, { status: 'synced', createdAt: '2026-02-01' },
  ];
  const summary = queueSummary(events);
  assert.equal(summary.pending, 1);
  assert.equal(summary.failed, 1);
  const pruned = pruneQueue(events, { keepSynced: 1 });
  assert.equal(pruned.filter((e) => e.status === 'synced').length, 1);
  assert.ok(pruned.some((e) => e.status === 'failed'));
});

// ---------------- ÇAKIŞMA KURALLARI ----------------

test('dedupeById aynı kimliği tekilleştirir (ilk kayıt korunur)', () => {
  const rows = [makeAttempt('a-1', { isCorrect: true }), makeAttempt('a-1', { isCorrect: false }), makeAttempt('a-2')];
  const uniq = dedupeById(rows, 'attemptId');
  assert.equal(uniq.length, 2);
  assert.equal(uniq[0].isCorrect, true);
});

test('favoriler iki cihazda birleştirilir; silme deletedAt ile yayılır', () => {
  // Yerelde aktif q1; uzakta q1 silinmiş, q2 aktif → birleşim yalnızca q2
  const res = mergeFavorites({
    localActive: ['q1'],
    tombstones: {},
    remoteItems: [
      { questionId: 'q1', createdAt: '2026-08-01', deletedAt: '2026-08-05' },
      { questionId: 'q2', createdAt: '2026-08-02', deletedAt: null },
    ],
    now: at(nowIso()),
  });
  assert.deepEqual(res.active.sort(), ['q2']);
  assert.ok(res.tombstones.q1);
});

test('uzakta yeniden eklenen favori, yerel silme sonrası aktifleşir', () => {
  const res = mergeFavorites({
    localActive: [],
    tombstones: { q1: '2026-08-05T00:00:00.000Z' },
    remoteItems: [{ questionId: 'q1', createdAt: '2026-08-06T00:00:00.000Z', deletedAt: null }],
    now: at(nowIso()),
  });
  assert.ok(res.active.includes('q1'));
  assert.equal(res.tombstones.q1, undefined);
});

test('yerelde eklenen, uzakta olmayan favori korunur', () => {
  const res = mergeFavorites({ localActive: ['q3'], tombstones: {}, remoteItems: [], now: at(nowIso()) });
  assert.deepEqual(res.active, ['q3']);
});

test('review durumları soru başına en son updatedAt kazanır; yerel-özel korunur', () => {
  const merged = mergeReviewStates(
    { q1: { questionId: 'q1', reviewLevel: 1, updatedAt: '2026-08-06T08:00:00.000Z' }, q3: { questionId: 'q3', reviewLevel: 4, updatedAt: '2026-08-06T08:00:00.000Z' } },
    [{ questionId: 'q1', reviewLevel: 3, updatedAt: '2026-08-06T09:00:00.000Z' }, { questionId: 'q2', reviewLevel: 2, updatedAt: '2026-08-06T09:00:00.000Z' }],
    at(nowIso()),
  );
  const map = Object.fromEntries(merged.map((r) => [r.questionId, r]));
  assert.equal(map.q1.reviewLevel, 3); // uzak daha yeni
  assert.equal(map.q3.reviewLevel, 4); // yerel-özel
  assert.equal(map.q2.reviewLevel, 2); // uzakta olan yerel depoya eklenir
});

test('ayarlar en son updatedAt kazanır', () => {
  const local = { dailyGoal: 20, dailyGoalMinutes: 0, updatedAt: '2026-08-06T08:00:00.000Z' };
  const remoteNewer = { dailyGoal: 30, dailyGoalMinutes: 15, updatedAt: '2026-08-06T09:00:00.000Z' };
  assert.equal(mergeSettings(local, remoteNewer).dailyGoal, 30);
  const localNewer = { dailyGoal: 50, dailyGoalMinutes: 0, updatedAt: '2026-08-06T10:00:00.000Z' };
  assert.equal(mergeSettings(localNewer, remoteNewer).dailyGoal, 50);
  // updatedAt yoksa en eski sayılır
  assert.equal(mergeSettings(null, { dailyGoal: 10 }).dailyGoal, 10);
});

test('tamamlanmış deneme append-only: aynı attemptId bir kez, yerel korunur', () => {
  const local = [makeAttempt('ma-1', { status: 'completed', net: 5 })];
  const remote = [makeAttempt('ma-1', { status: 'completed', net: 99 }), makeAttempt('ma-2', { status: 'completed', net: 8 })];
  const merged = resolveExamAttemptConflict(local, remote);
  const map = Object.fromEntries(merged.map((m) => [m.attemptId, m]));
  assert.equal(Object.keys(map).length, 2);
  assert.equal(map['ma-1'].net, 5); // yerel (kullanıcı cihazındaki) korunur
  assert.equal(map['ma-2'].net, 8);
});

test('günlük ilerleme cevap kayıtlarından türetilir', () => {
  const attempts = [
    makeAttempt('a-1', { answeredAt: '2026-08-06T09:00:00.000Z', isCorrect: true, durationMs: 120000 }),
    makeAttempt('a-2', { answeredAt: '2026-08-06T10:00:00.000Z', isCorrect: false, durationMs: 60000 }),
    makeAttempt('a-3', { answeredAt: '2026-08-05T10:00:00.000Z', isCorrect: true, durationMs: 30000 }),
  ];
  const rows = computeDailyProgress(attempts, { localDayKey });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].date, '2026-08-05');
  assert.equal(rows[0].durationSeconds, 30);
  assert.equal(rows[1].date, '2026-08-06');
  assert.equal(rows[1].questionCount, 2);
  assert.equal(rows[1].correctCount, 1);
  assert.equal(rows[1].durationSeconds, 180);
});

// ---------------- BİRLEŞİM SONRASI KUYRUK UZLAŞTIRMASI ----------------

test('birleşim sonrası bayat favori delete olayı iptal edilir; geçerli add korunur', () => {
  const del = createSyncEvent({ entityType: 'favorite', entityId: 'q1', operation: 'delete', payload: { questionId: 'q1' }, now: at(nowIso()) });
  const upsert = createSyncEvent({ entityType: 'favorite', entityId: 'q5', operation: 'upsert', payload: { questionId: 'q5' }, now: at(nowIso()) });
  const queue = reconcileQueueAfterMerge([del, upsert], { favorites: ['q1'], tombstones: {} });
  // q1 birleşimde aktif → delete gönderilmez; q5 geçerli bekleyen add korunur
  assert.equal(queue.length, 1);
  assert.equal(queue[0].entityId, 'q5');
});

test('yereli uzaktan yeni olan review olayı gönderilir; eskisi iptal edilir', () => {
  const stale = createSyncEvent({ entityType: 'reviewState', entityId: 'q1', payload: { updatedAt: '2026-08-06T08:00:00.000Z' }, now: at(nowIso()) });
  const fresh = createSyncEvent({ entityType: 'reviewState', entityId: 'q2', payload: { updatedAt: '2026-08-06T09:00:00.000Z' }, now: at('2026-08-06T09:00:00.000Z') });
  const queue = reconcileQueueAfterMerge([stale, fresh], {
    reviews: [
      { questionId: 'q1', updatedAt: '2026-08-06T09:30:00.000Z' }, // birleşim daha yeni → stale iptal
      { questionId: 'q2', updatedAt: '2026-08-06T08:30:00.000Z' }, // event daha yeni → gönder
    ],
  });
  assert.equal(queue.length, 1);
  assert.equal(queue[0].entityId, 'q2');
});

test('eski ayar olayı birleşimden yeni değilse iptal edilir', () => {
  const event = createSyncEvent({ entityType: 'settings', entityId: 'app', payload: { dailyGoal: 20, updatedAt: '2026-08-06T08:00:00.000Z' }, now: at(nowIso()) });
  const queue = reconcileQueueAfterMerge([event], { settings: { dailyGoal: 30, updatedAt: '2026-08-06T09:00:00.000Z' } });
  assert.deepEqual(queue, []);
});

// ---------------- VERİ DIŞA AKTARMA ----------------

test('dışa aktarma kullanıcı verisini içerir, soru metni/içerik asla dahil etmez', () => {
  const mock = {
    attemptId: 'ma-1', mockId: 'mock-1', examId: 'kpss-ortaogretim', contentVersion: '0.1.0',
    startedAt: '2026-08-06T08:00:00.000Z', completedAt: '2026-08-06T09:00:00.000Z',
    status: 'completed', autoSubmitted: false, correctCount: 3, wrongCount: 1, blankCount: 1,
    net: 2.75, percentage: 60, scoringVersion: 'v1',
    answers: { 'q-1': 'A' }, questionIds: ['q-1', 'q-2', 'q-3', 'q-4', 'q-5'],
  };
  const json = buildUserExport({
    attempts: [makeAttempt('a-1', { isCorrect: false, durationMs: 90000 })],
    mockAttempts: [mock, { attemptId: 'ma-2', status: 'in_progress' }],
    favorites: ['q-1'],
    tombstones: { 'q-9': '2026-08-05T00:00:00.000Z' },
    reviews: [{ questionId: 'q-1', reviewLevel: 2, nextReviewAt: '2026-08-09', correctStreak: 2, wrongCount: 0, lastResult: 'correct', algorithmVersion: 1, updatedAt: '2026-08-06T08:00:00.000Z' }],
    settings: { dailyGoal: 20, dailyGoalMinutes: 0 },
    now: at(nowIso()),
  });
  const raw = JSON.stringify(json);
  assert.equal(json.schemaVersion, 1);
  assert.equal(json.examAttempts.length, 1); // yalnızca tamamlanmış denemeler
  assert.equal(json.answerAttempts.length, 1);
  assert.equal(json.favorites.some((f) => f.questionId === 'q-9' && f.deletedAt), true);
  assert.equal(json.reviewStates.length, 1);
  assert.equal(json.dailyProgress.length, 1);
  assert.equal(json.settings.dailyGoal, 20);
  // Soru metni/cevap metinleri ve içerik paketleri yok
  assert.equal(json.examAttempts[0].answers, undefined);
  assert.ok(!raw.includes('"prompt"'));
  assert.ok(!raw.includes('"options"'));
  assert.ok(!raw.includes('"explanation"'));
  assert.ok(!raw.includes('questionIds'));
});

test('aynı kayıt iki kez üretilmez: enqueueExistingData kopya bırakmaz (kuyruk mantığı)', () => {
  const first = createSyncEvent({ entityType: 'answerAttempt', entityId: 'a-1', payload: { questionId: 'q1' }, now: at(nowIso()) });
  const again = createSyncEvent({ entityType: 'answerAttempt', entityId: 'a-1', payload: { questionId: 'q1' }, now: at('2026-08-06T09:00:00.000Z') });
  const queue = enqueueSyncEvent([first], again);
  assert.equal(queue.filter((e) => e.entityId === 'a-1').length, 1);
});
