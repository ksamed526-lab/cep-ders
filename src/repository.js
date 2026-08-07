// Faz 2 + Faz 3 — uygulama veri katmanı (repository).
// Ekranlar bu katmanı kullanır; AsyncStorage doğrudan ekranlarda kullanılmaz.
import {
  buildQuestionPool,
  buildSession,
  buildSessionWithIds,
  checkAnswer,
  EXAM,
  getAllQuestions,
  getMockDefinition,
  getMockQuestions,
  getQuestion,
  QUESTION_CONTENT_VERSION,
} from './content-data';
import {
  buildMockAttempt,
  getMockResult,
  getRemainingMs,
  submitMock,
} from './mock-core';
import { toggleFavorite } from './stats';
import { applyReviewResult } from './review';
import { migrateData, CURRENT_SCHEMA_VERSION } from './migrations';
import { listInstalledPackages } from './package-service';
import { getActiveQuestions, getActiveMocks, getDueQuestionIds } from './active-content';
import {
  createSyncEvent,
  enqueueSyncEvent,
  mergeFavorites,
  mergeReviewStates,
  mergeSettings,
  resolveExamAttemptConflict,
  buildUserExport,
} from './sync-core';
import * as storage from './storage';
import * as scratch from './scratchpad';

export { getActiveQuestions, getActiveMocks, getDueQuestionIds };

function createAttemptId() {
  return `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// ---------------- FAZ 6: SENKRONİZASYON KUYRUĞU (yerel değişiklik → olay) ----------------
// Yazma işlemlerinin ardından çağrılır; enqueue best-effort'tur ve çevrimdışı kullanımı
// bozmaz. Sunucuya yalnızca cloud-service (giriş yapılmışsa) gönderir.
async function getSyncQueue() {
  return storage.loadJson(storage.KEYS.syncQueue, []);
}

export async function replaceSyncQueue(queue) {
  await storage.saveJson(storage.KEYS.syncQueue, Array.isArray(queue) ? queue : []);
}

export async function enqueueSync({ entityType, entityId, operation = 'upsert', payload }) {
  try {
    const queue = await getSyncQueue();
    const event = createSyncEvent({ entityType, entityId, operation, payload });
    await replaceSyncQueue(enqueueSyncEvent(queue, event));
  } catch {
    // Kuyruğa yazılamaması çözüm akışını bozmamalı.
  }
}

// Ana ekran için veri: hesaplamalar çağıran tarafta saf fonksiyonlarla yapılır.
export async function loadAll() {
  const [attempts, favorites, settings, activeSession, mockAttempts, reviews, installedPackages, schema] = await Promise.all([
    storage.loadMany(await storage.keysWithPrefix(storage.KEYS.attempt)),
    storage.getFavorites(),
    storage.getSettings(),
    storage.loadJson(storage.KEYS.activeSession, null),
    storage.loadMany(await storage.keysWithPrefix(storage.KEYS.mockAttempt)),
    storage.loadMany(await storage.keysWithPrefix(storage.KEYS.review)),
    listInstalledPackages(),
    storage.loadJson(storage.KEYS.schema, { version: 1 }),
  ]);
  const migrated = migrateData({ schemaVersion: schema && schema.version ? schema.version : 1, settings });
  if (migrated.schemaVersion !== CURRENT_SCHEMA_VERSION || (schema && schema.version !== migrated.schemaVersion)) {
    await storage.saveJson(storage.KEYS.schema, { version: migrated.schemaVersion });
  }
  return { attempts, favorites, settings: migrated.settings, activeSession, mockAttempts, reviews, installedPackages };
}

export async function getSession(sessionId) {
  return storage.loadJson(`${storage.KEYS.session}${sessionId}`, null);
}

export async function getAttemptsForSession(sessionId) {
  const keys = await storage.keysWithPrefix(storage.KEYS.attempt);
  const sessionKeys = keys.filter((k) => k.startsWith(`${storage.KEYS.attempt}${sessionId}.`));
  return storage.loadMany(sessionKeys);
}

export async function startSession(input) {
  const session = buildSession(input);
  if (session.insufficient) return session;
  await storage.saveJson(`${storage.KEYS.session}${session.sessionId}`, session);
  await storage.saveJson(storage.KEYS.activeSession, session);
  return session;
}

export async function startSessionWithIds(questionIds, mode = 'retry') {
  const session = buildSessionWithIds(questionIds, mode);
  await storage.saveJson(`${storage.KEYS.session}${session.sessionId}`, session);
  await storage.saveJson(storage.KEYS.activeSession, session);
  return session;
}

// Cevap kaydı + oturum ilerletme. Tamamlanınca active oturum temizlenir.
export async function recordAnswer({ session, selectedOptionId, durationMs }) {
  const question = getQuestion(session.questionIds[session.currentIndex]);
  const result = checkAnswer(question, selectedOptionId);
  const answeredAt = new Date().toISOString();
  const attempt = {
    attemptId: createAttemptId(),
    sessionId: session.sessionId,
    questionId: question.id,
    selectedOptionId,
    isCorrect: result.isCorrect,
    answeredAt,
    durationMs,
    wasSkipped: false,
    contentVersion: QUESTION_CONTENT_VERSION,
  };
  await storage.saveJson(`${storage.KEYS.attempt}${session.sessionId}.${attempt.attemptId}`, attempt);
  await enqueueSync({ entityType: 'answerAttempt', entityId: attempt.attemptId, payload: attempt });
  await recordReviewResult(question.id, result.isCorrect);

  const isLast = session.currentIndex + 1 >= session.questionIds.length;
  const next = { ...session, currentIndex: session.currentIndex + 1 };
  if (isLast) {
    next.status = 'completed';
    await storage.removeKey(storage.KEYS.activeSession);
  } else {
    await storage.saveJson(storage.KEYS.activeSession, next);
  }
  await storage.saveJson(`${storage.KEYS.session}${session.sessionId}`, next);
  return { session: next, attempt, completed: isLast };
}

// Oturumu tamamlamadan çıktıysa (kullanıcı geri döndü) active kayıt zaten duruyor.
export async function cancelActiveSession() {
  await storage.removeKey(storage.KEYS.activeSession);
}

export async function addFavorite(questionId) {
  const current = await storage.getFavorites();
  const next = toggleFavorite(current, questionId);
  await storage.setFavorites(next);
  const tombstones = await storage.getTombstones();
  if (next.includes(questionId)) {
    delete tombstones[questionId];
    await storage.setTombstones(tombstones);
    await enqueueSync({ entityType: 'favorite', entityId: questionId, operation: 'upsert', payload: { questionId } });
  } else {
    await enqueueSync({ entityType: 'favorite', entityId: questionId, operation: 'delete', payload: { questionId } });
  }
  return next;
}

export async function removeFavorite(questionId) {
  const current = await storage.getFavorites();
  const next = current.filter((id) => id !== questionId);
  await storage.setFavorites(next);
  const tombstones = await storage.getTombstones();
  if (!current.includes(questionId)) tombstones[questionId] = new Date().toISOString();
  await storage.setTombstones(tombstones);
  await enqueueSync({ entityType: 'favorite', entityId: questionId, operation: 'delete', payload: { questionId } });
  return next;
}

export async function setDailyGoal(goal) {
  const settings = await storage.getSettings();
  const next = { ...settings, dailyGoal: goal, updatedAt: new Date().toISOString() };
  await storage.saveSettings(next);
  await enqueueSettings(next);
  return next;
}

export async function setDailyGoalMinutes(minutes) {
  const settings = await storage.getSettings();
  const next = { ...settings, dailyGoalMinutes: minutes, updatedAt: new Date().toISOString() };
  await storage.saveSettings(next);
  await enqueueSettings(next);
  return next;
}

async function enqueueSettings(settings) {
  await enqueueSync({ entityType: 'settings', entityId: 'app', operation: 'upsert', payload: settings });
}

// Yanlışlarım ve favorilerim için soru nesneleri.
export async function getFavoriteQuestions() {
  const favorites = await storage.getFavorites();
  return favorites.map((id) => getQuestion(id)).filter(Boolean);
}

export function getQuestionCounts() {
  const pool = buildQuestionPool();
  const bySubject = {};
  for (const q of pool) bySubject[q.subjectId] = (bySubject[q.subjectId] || 0) + 1;
  return { total: pool.length, bySubject };
}

export function getQuestionMap() {
  return new Map(getAllQuestions().map((q) => [q.id, q]));
}

// ---------------- FAZ 5: TEKRAR SİSTEMİ ----------------

export async function getReview(questionId) {
  return storage.loadJson(`${storage.KEYS.review}${questionId}`, null);
}

export async function saveReview(questionId, review) {
  const next = { ...review, questionId, updatedAt: new Date().toISOString() };
  await storage.saveJson(`${storage.KEYS.review}${questionId}`, next);
  await enqueueSync({ entityType: 'reviewState', entityId: questionId, operation: 'upsert', payload: next });
  return next;
}

// Her cevap kaydında review güncellenir (practice attempt'leri).
export async function recordReviewResult(questionId, isCorrect) {
  const existing = await getReview(questionId);
  const next = applyReviewResult(existing, isCorrect);
  await saveReview(questionId, next);
  return next;
}

// ---------------- FAZ 3: TAM DENEMELER ----------------

async function saveMockAttempt(attempt) {
  await storage.saveJson(`${storage.KEYS.mockAttempt}${attempt.attemptId}`, attempt);
}

export async function listMockAttempts() {
  return storage.loadMany(await storage.keysWithPrefix(storage.KEYS.mockAttempt));
}

export async function loadMockAttempt(attemptId) {
  return storage.loadJson(`${storage.KEYS.mockAttempt}${attemptId}`, null);
}

export async function getActiveMockAttempt() {
  const attemptId = await storage.loadJson(storage.KEYS.mockActive, null);
  if (!attemptId) return null;
  const attempt = await loadMockAttempt(attemptId);
  return attempt && attempt.status === 'in_progress' ? attempt : null;
}

// Deneme başlatma. Tanım yoksa { missing: true }, soru içeriği eksikse { missingContent: true }.
export async function startMock(mockId) {
  const mock = getMockDefinition(mockId);
  if (!mock) return { missing: true };
  const questions = getMockQuestions(mock);
  if (questions.length !== mock.questionIds.length) return { missingContent: true };
  const attempt = buildMockAttempt({ mock, exam: EXAM });
  await saveMockAttempt(attempt);
  await storage.saveJson(storage.KEYS.mockActive, attempt.attemptId);
  return { attempt };
}

// Cevap / işaretleme / mevcut soru değişiklikleri anlık kaydedilir.
export async function saveMockState(attempt) {
  await saveMockAttempt(attempt);
}

export async function submitMockAttempt(attemptId, { now = new Date() } = {}) {
  const attempt = await loadMockAttempt(attemptId);
  if (!attempt || attempt.status === 'completed') return attempt || null;
  const { attempt: completed } = submitMock({
    attempt,
    questions: getAllQuestions(),
    exam: EXAM,
    now,
    autoSubmitted: getRemainingMs(attempt, now) === 0,
  });
  await saveMockAttempt(completed);
  await storage.removeKey(storage.KEYS.mockActive);
  // Tamamlanmış deneme append-only: aynı attemptId bir kez sunucuya gider.
  await enqueueSync({ entityType: 'examAttempt', entityId: completed.attemptId, operation: 'upsert', payload: completed });
  return completed;
}

// Sonuç ekranı okuması: completed attempt'ın answers'ından yeniden hesaplanır.
export function computeMockResult(attempt) {
  return getMockResult(attempt, getAllQuestions(), EXAM);
}

// ---------------- FAZ 6: BULUT SERVİSİ İÇİN YARDIMCILAR ----------------

export async function loadSyncQueue() {
  return getSyncQueue();
}

export async function loadLocalData() {
  const [attempts, mockAttempts, favorites, tombstones, reviews, settings] = await Promise.all([
    storage.loadMany(await storage.keysWithPrefix(storage.KEYS.attempt)),
    storage.loadMany(await storage.keysWithPrefix(storage.KEYS.mockAttempt)),
    storage.getFavorites(),
    storage.getTombstones(),
    storage.loadMany(await storage.keysWithPrefix(storage.KEYS.review)),
    storage.getSettings(),
  ]);
  return { attempts, mockAttempts, favorites, tombstones, reviews, settings };
}

// Yerel kayıtların tamamını kuyruğa ekler (hesaba aktarım + sigorta).
// Aynı kayıt iki kez eklenmez: enqueueSyncEvent aynı entity'nin bekleyen kaydını ezer,
// sunucu tarafı da eventId ve doğal anahtarlarla dedupe eder.
export async function enqueueExistingData() {
  const data = await loadLocalData();
  let queue = await getSyncQueue();
  for (const attempt of data.attempts) {
    queue = enqueueSyncEvent(queue, createSyncEvent({ entityType: 'answerAttempt', entityId: attempt.attemptId, operation: 'upsert', payload: attempt }));
  }
  for (const mock of data.mockAttempts) {
    if (mock.status === 'completed') {
      queue = enqueueSyncEvent(queue, createSyncEvent({ entityType: 'examAttempt', entityId: mock.attemptId, operation: 'upsert', payload: mock }));
    }
  }
  for (const id of data.favorites) {
    queue = enqueueSyncEvent(queue, createSyncEvent({ entityType: 'favorite', entityId: id, operation: 'upsert', payload: { questionId: id } }));
  }
  for (const [id, deletedAt] of Object.entries(data.tombstones)) {
    queue = enqueueSyncEvent(queue, createSyncEvent({ entityType: 'favorite', entityId: id, operation: 'delete', payload: { questionId: id, deletedAt } }));
  }
  for (const review of data.reviews) {
    const payload = { ...review, updatedAt: review.updatedAt || review.lastAnsweredAt || null };
    queue = enqueueSyncEvent(queue, createSyncEvent({ entityType: 'reviewState', entityId: review.questionId, operation: 'upsert', payload }));
  }
  const settings = { ...data.settings, updatedAt: data.settings.updatedAt || null };
  queue = enqueueSyncEvent(queue, createSyncEvent({ entityType: 'settings', entityId: 'app', operation: 'upsert', payload: settings }));
  await replaceSyncQueue(queue);
  return queue.length;
}

// Soru metinleri dahil edilmeden kullanıcı verisini dışa aktarır (JSON string).
export async function exportUserData(now = new Date()) {
  const data = await loadLocalData();
  return JSON.stringify(buildUserExport({ ...data, now }), null, 2);
}

// Senkronizasyon sonrası yerel birleşim uygulamaları.
export async function applyMergedFavorites({ active, tombstones }) {
  await storage.setFavorites(active);
  await storage.setTombstones(tombstones || {});
}

export async function applyMergedReviews(mergedReviews) {
  for (const review of mergedReviews || []) {
    if (!review || !review.questionId) continue;
    await storage.saveJson(`${storage.KEYS.review}${review.questionId}`, { ...review, questionId: review.questionId });
  }
}

export async function applyMergedSettings(settings) {
  if (!settings) return;
  await storage.saveSettings(settings);
}

// Uzaktan gelen tamamlanmış deneme kayıtlarını yerel deposa yazar (append-only).
export async function applyMergedMockAttempts(mockAttempts) {
  for (const attempt of mockAttempts || []) {
    if (!attempt || !attempt.attemptId) continue;
    const existing = await loadMockAttempt(attempt.attemptId);
    if (existing) continue; // aynı attemptId bir kez; yerel korunur
    await saveMockAttempt(attempt);
  }
}

// ---------------- FAZ 9: KARALAMA DEFTERİ (SCRATCHPAD) ----------------
// Karalamalar soru bazında `cep2.sketch.{questionId}` içinde JSON olarak saklanır.
// Motor/serileştirme mantığı src/scratchpad.js'tedir; burada yalnızca depolama.

export async function getScratchpad(questionId) {
  const raw = await storage.loadJson(`${storage.KEYS.sketch}${questionId}`, null);
  return scratch.parseScratchpadJson(raw);
}

export async function saveScratchpad(questionId, pad) {
  const normalized = scratch.normalizeScratchpad(pad);
  await storage.saveJson(`${storage.KEYS.sketch}${questionId}`, normalized);
  await touchRecentSketches(questionId);
  return normalized;
}

export async function removeScratchpad(questionId) {
  await storage.removeKey(`${storage.KEYS.sketch}${questionId}`);
  const recent = await getRecentSketches();
  await storage.saveJson(storage.KEYS.recentSketches, recent.filter((id) => id !== questionId));
}

export async function getRecentSketches() {
  const list = await storage.loadJson(storage.KEYS.recentSketches, null);
  return Array.isArray(list) ? list : [];
}

async function touchRecentSketches(questionId) {
  const recent = await getRecentSketches();
  await storage.saveJson(storage.KEYS.recentSketches, scratch.pushRecentSketch(recent, questionId));
}

// Tüm karalamaları (ayar ekranındaki "hepsini sil") temizler.
export async function clearAllSketches() {
  const keys = await storage.keysWithPrefix(storage.KEYS.sketch);
  await Promise.all(keys.map((key) => storage.removeKey(key)));
  await storage.removeKey(storage.KEYS.recentSketches);
  return keys.length;
}

export async function setScratchpadEnabled(enabled) {
  const settings = await storage.getSettings();
  const next = { ...settings, scratchpadEnabled: !!enabled, updatedAt: new Date().toISOString() };
  await storage.saveSettings(next);
  await enqueueSettings(next);
  return next;
}

// Uzaktan gelen cevap kayıtlarını yerel attempts deposuna birleştirir (benzersiz id ile).
// Remote satırları, gerçek oturumlarla karışmasın diye 'remote.' alt anahtarına yazılır;
// istatistik/yanlışlar hesaplamaları bu kayıtları da görür.
export async function applyMergedAnswerAttempts(rows) {
  for (const row of rows || []) {
    const attemptId = row && (row.attemptId || row.id);
    if (!attemptId) continue;
    const key = `${storage.KEYS.attempt}remote.${attemptId}`;
    if (await storage.loadJson(key, null)) continue;
    await storage.saveJson(key, {
      attemptId,
      sessionId: `remote-${attemptId}`,
      questionId: row.questionId,
      selectedOptionId: row.selectedOptionId,
      isCorrect: !!row.isCorrect,
      answeredAt: row.answeredAt,
      durationMs: row.durationMs || 0,
      wasSkipped: false,
      contentVersion: row.questionVersion || null,
    });
  }
}
