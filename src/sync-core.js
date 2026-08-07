// Faz 6 — senkronizasyon kuyruğu, çakışma kuralları ve dışa aktarma (saf katman).
// AsyncStorage/ağ kullanmaz; Node'da test edilebilir. Gerçek sunucuyla ilgili hiçbir iddia içermez:
// taşıma katmanı (supabase-client) ayrıdır ve bu dosya yalnızca mantık taşır.

// Kuyruk durumları: pending → uploading → synced | retry → failed
export const SYNC_STATUSES = ['pending', 'uploading', 'synced', 'retry', 'failed'];
export const MAX_ATTEMPTS = 3;
export const SYNC_BATCH_SIZE = 20;
export const QUEUE_KEEP_SYNCED = 200;

export const ENTITY_TYPES = ['examAttempt', 'answerAttempt', 'favorite', 'reviewState', 'settings', 'dailyProgress'];
export const OPERATIONS = ['upsert', 'delete'];

// Gönderim sırası: deneme sonuçları önce, ayarlar en son (bağımlılık/öncelik sırası).
export const ENTITY_ORDER = { examAttempt: 1, answerAttempt: 2, favorite: 3, reviewState: 4, dailyProgress: 5, settings: 6 };

// Append-only (değişmez) kayıtlar: aynı kimlik tekrar eklenmez, güncellenmez.
export const APPEND_ONLY_TYPES = new Set(['examAttempt', 'answerAttempt']);

function randomId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function validateSyncEvent(event) {
  const errors = [];
  if (!event || !isPlainObject(event)) return { ok: false, errors: ['Olay nesne değil.'] };
  if (!event.eventId) errors.push('eventId eksik.');
  if (!ENTITY_TYPES.includes(event.entityType)) errors.push(`Geçersiz entityType: ${event.entityType}`);
  if (!event.entityId) errors.push('entityId eksik.');
  if (!OPERATIONS.includes(event.operation)) errors.push(`Geçersiz operation: ${event.operation}`);
  if (event.operation === 'delete' && event.entityType === 'settings') errors.push('Ayarlar silinemez (yalnızca upsert).');
  if (!SYNC_STATUSES.includes(event.status)) errors.push(`Geçersiz status: ${event.status}`);
  if (!event.payload || !isPlainObject(event.payload)) errors.push('payload eksik.');
  if (event.operation === 'delete' && !isPlainObject(event.payload)) errors.push('delete payload nesne olmalı.');
  return { ok: errors.length === 0, errors };
}

// Yeni kuyruk olayı. eventId idempotence için kullanılır: aynı eventId iki kez işlenmez.
export function createSyncEvent({ entityType, entityId, operation = 'upsert', payload, now = new Date(), eventId }) {
  const event = {
    eventId: eventId || randomId('ev'),
    entityType,
    entityId: String(entityId),
    operation,
    payload: payload || {},
    createdAt: now.toISOString(),
    status: 'pending',
    attempts: 0,
    lastAttemptAt: null,
    error: null,
  };
  const validation = validateSyncEvent(event);
  if (!validation.ok) throw new Error(`Geçersiz sync olayı: ${validation.errors.join('; ')}`);
  return event;
}

// Kuyruğa ekler. Aynı entity için bekleyen/tekrar/failed kayıt varsa en güncel durumu kazansın:
// - favorite: ters işlem çiftlerini iptal et (add sonra delete → net delete).
// - diğer türler: aynı entity'nin en yeni durumu öncekini ezer (latest-wins öncesi).
// synced kayıtlara dokunulmaz (sunucu dedupe'i ayrıca korur).
export function enqueueSyncEvent(events, newEvent) {
  const list = Array.isArray(events) ? events : [];
  const collapsed = list.filter((e) => {
    if (e.entityType !== newEvent.entityType || e.entityId !== newEvent.entityId) return true;
    if (e.status === 'synced') return true;
    if (newEvent.entityType === 'favorite') {
      // aynı entity'nin pending/retry/failed işlemi varsa yeni işlem onu ezer
      return false;
    }
    return false;
  });
  return [...collapsed, newEvent];
}

// Sıradaki gönderim partisi. Sıra: append-only türler (eski→yeni), sonra diğerleri;
// pending önce, sonra bekleme süresi dolmuş retry kayıtları. partideki olaylar 'uploading' yapılır.
export function prepareSyncBatch(events, { limit = SYNC_BATCH_SIZE, now = new Date() } = {}) {
  const pending = (events || [])
    .filter((e) => e.status === 'pending')
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0));
  const retry = (events || [])
    .filter((e) => e.status === 'retry' && isRetryDue(e, now))
    .sort((a, b) => (a.lastAttemptAt || a.createdAt) < (b.lastAttemptAt || b.createdAt) ? -1 : 1);
  const candidates = [...pending, ...retry].sort(
    (a, b) => (ENTITY_ORDER[a.entityType] || 9) - (ENTITY_ORDER[b.entityType] || 9),
  );
  const batch = candidates.slice(0, limit).map((e) => ({ ...e, status: 'uploading' }));
  const batchIds = new Set(batch.map((e) => e.eventId));
  const eventsAfter = (events || []).map((e) =>
    batchIds.has(e.eventId) ? { ...e, status: 'uploading' } : e,
  );
  return { batch, events: eventsAfter };
}

// Geri çekilme: deneme 1 → 30 sn, deneme 2 → 2 dk, sonra sabit 5 dk.
export function retryDelayMs(event, now = new Date()) {
  const attempts = event.attempts || 0;
  const base = [0, 30_000, 120_000, 300_000];
  return base[Math.min(attempts, base.length - 1)];
}

export function isRetryDue(event, now = new Date()) {
  if (!event.lastAttemptAt) return true;
  const delay = retryDelayMs(event, now);
  return new Date(event.lastAttemptAt).getTime() + delay <= now.getTime();
}

// Başarılı gönderim → synced.
export function applySyncSuccess(events, eventIds, { now = new Date() } = {}) {
  const ids = new Set(eventIds || []);
  return (events || []).map((e) =>
    ids.has(e.eventId) ? { ...e, status: 'synced', lastAttemptAt: now.toISOString(), error: null } : e,
  );
}

// Başarısız gönderim → deneme hakkı kaldıysa retry, aksi halde failed (kullanıcıya gösterilir).
export function applySyncFailure(events, eventIds, { now = new Date(), error = 'network' } = {}) {
  const ids = new Set(eventIds || []);
  return (events || []).map((e) => {
    if (!ids.has(e.eventId)) return e;
    const attempts = (e.attempts || 0) + 1;
    return {
      ...e,
      attempts,
      status: attempts >= MAX_ATTEMPTS ? 'failed' : 'retry',
      lastAttemptAt: now.toISOString(),
      error,
    };
  });
}

// Kuyruğu sınırlı tut: eski synced kayıtları at, failed/kalanları koru.
export function pruneQueue(events, { keepSynced = QUEUE_KEEP_SYNCED } = {}) {
  const synced = (events || []).filter((e) => e.status === 'synced').sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  const other = (events || []).filter((e) => e.status !== 'synced');
  const keep = synced.slice(-keepSynced);
  return [...keep, ...other];
}

// Birleşim sonrası bayat kuyruk olaylarını temizler (çakışmada sessiz veri silinmez):
// - favorite delete: birleşimde soru aktifse iptal (uzak kazandı).
// - favorite upsert: birleşimde soru tombstone ile silinmişse iptal.
// - reviewState/settings (latest-wins): birleşim değeri event değerinden eski değilse
//   eski event'i iptal et (uzak/yerel kazanımlar sunucuyu geriye götürmez).
// synced olaylara dokunulmaz.
export function reconcileQueueAfterMerge(events, { favorites = [], tombstones = {}, reviews = [], settings = null } = {}) {
  const activeFavorites = new Set(favorites || []);
  const reviewMap = new Map((reviews || []).map((r) => [r.questionId, r]));
  const settingsAt = settings && (settings.updatedAt || settings.lastAnsweredAt) ? new Date(settings.updatedAt || settings.lastAnsweredAt).getTime() : 0;
  return (events || []).filter((e) => {
    if (e.status === 'synced') return true;
    if (e.entityType === 'favorite') {
      if (e.operation === 'delete') return !activeFavorites.has(e.entityId);
      return !(tombstones[e.entityId] && !activeFavorites.has(e.entityId));
    }
    if (e.entityType === 'reviewState') {
      const merged = reviewMap.get(e.entityId);
      const mergedAt = merged ? new Date(merged.updatedAt || merged.lastAnsweredAt || 0).getTime() : 0;
      const eventAt = new Date(e.payload.updatedAt || e.payload.lastAnsweredAt || 0).getTime();
      return eventAt > mergedAt; // yalnızca yerel intent daha yeni ise gönder
    }
    if (e.entityType === 'settings') {
      const eventAt = new Date(e.payload.updatedAt || 0).getTime();
      return eventAt > settingsAt;
    }
    return true;
  });
}

export function queueSummary(events) {
  const summary = { pending: 0, uploading: 0, synced: 0, retry: 0, failed: 0 };
  for (const e of events || []) summary[e.status] = (summary[e.status] || 0) + 1;
  return summary;
}

// ---------------- ÇAKIŞMA KURALLARI ----------------

// Aynı kimlikle tekilleştirme (append-only için ilk kayıt korunur).
export function dedupeById(items, key = 'id') {
  const seen = new Set();
  const out = [];
  for (const item of items || []) {
    if (!item || item[key] === undefined || item[key] === null) continue;
    if (seen.has(item[key])) continue;
    seen.add(item[key]);
    out.push(item);
  }
  return out;
}

// Favoriler: iki cihaz birleşimi (soft-delete deletedAt ile).
// localActive: [questionId...] (uygulamanın favori dizisi), tombstones: { [id]: deletedAt },
// remoteItems: [{ questionId, createdAt, deletedAt }]. Dönüş: { active, tombstones }.
// Kural: uzakta silinmişse (deletedAt) ve yeniden eklenmemişse (remote createdAt silme sonrası değilse) yerelde de silinir.
export function mergeFavorites({ localActive = [], tombstones = {}, remoteItems = [], now = new Date() } = {}) {
  const active = new Set(localActive || []);
  const newTombstones = { ...(tombstones || {}) };
  const remoteMap = new Map((remoteItems || []).map((r) => [r.questionId, r]));

  for (const item of remoteItems || []) {
    if (item.deletedAt) {
      // Uzakta silinmiş. Yerelde aktifse ve bu silme daha yeniyse, yerelden de çıkar.
      const remoteDeletedAt = new Date(item.deletedAt).getTime();
      const tomb = newTombstones[item.questionId];
      const localTomb = tomb ? new Date(tomb).getTime() : 0;
      if (active.has(item.questionId) && remoteDeletedAt >= localTomb) {
        active.delete(item.questionId);
        if (!newTombstones[item.questionId]) newTombstones[item.questionId] = item.deletedAt;
      }
      // Yerel tombstone zaten daha yeniyse korunur (yerelde de silinmiş).
    } else {
      // Uzakta aktif. Yerelde tombstone varsa ve uzak yeniden ekleme tombstone'dan sonraysa aktifleştir.
      const tomb = newTombstones[item.questionId];
      const reAddedAfterLocalDelete = tomb && item.createdAt && new Date(item.createdAt).getTime() > new Date(tomb).getTime();
      if (reAddedAfterLocalDelete) {
        active.add(item.questionId);
        delete newTombstones[item.questionId];
      } else if (!tomb) {
        active.add(item.questionId);
      }
    }
  }

  // Yerel tombstone'ları uzakla eşitle: uzakta silinmemiş ve uzak yeniden eklememişse yerel tombstone durur.
  for (const [id, deletedAt] of Object.entries(newTombstones)) {
    const remote = remoteMap.get(id);
    if (remote && !remote.deletedAt && remote.createdAt && new Date(remote.createdAt).getTime() > new Date(deletedAt).getTime()) {
      delete newTombstones[id];
      active.add(id);
    }
  }

  return { active: [...active], tombstones: newTombstones };
}

// Review durumları: soru başına en son updatedAt kazanır; yerelde olup uzakta olmayanlar korunur.
// local: Map/object [questionId] -> review, remoteItems: [review...] (questionId, updatedAt ile)
export function mergeReviewStates(localMap = {}, remoteItems = [], now = new Date()) {
  const merged = new Map();
  for (const [id, review] of Object.entries(localMap || {})) {
    merged.set(id, { ...review, questionId: id });
  }
  for (const item of remoteItems || []) {
    if (!item || !item.questionId) continue;
    const local = merged.get(item.questionId);
    const itemUpdatedAt = item.updatedAt || item.lastAnsweredAt || now.toISOString();
    if (!local || new Date(itemUpdatedAt).getTime() >= new Date(local.updatedAt || local.lastAnsweredAt || 0).getTime()) {
      merged.set(item.questionId, { ...item, questionId: item.questionId });
    }
  }
  return [...merged.values()];
}

// Ayarlar: en son updatedAt kazanır. updatedAt yoksa 0 (en eski) sayılır.
export function mergeSettings(local = null, remote = null) {
  if (!local) return remote;
  if (!remote) return local;
  const localAt = new Date(local.updatedAt || 0).getTime();
  const remoteAt = new Date(remote.updatedAt || 0).getTime();
  return remoteAt > localAt ? { ...local, ...remote } : local;
}

// Tamamlanmış deneme sonucu append-only: aynı attemptId bir kez eklenir, güncellenmez.
// Yerel ile uzak aynı attemptId içeriyorsa yereldeki (kullanıcı cihazındaki) korunur.
export function resolveExamAttemptConflict(localAttempts = [], remoteItems = []) {
  const byId = new Map();
  for (const a of localAttempts || []) byId.set(a.attemptId, a);
  for (const r of remoteItems || []) {
    if (!r || !r.attemptId) continue;
    if (!byId.has(r.attemptId)) byId.set(r.attemptId, r);
  }
  return [...byId.values()];
}

// Günlük ilerleme, cevap kayıtlarından türetilir (yerel gün anahtarı). durationMs cinsinden toplar.
export function computeDailyProgress(attempts, { localDayKey = (d) => d, goal = null } = {}) {
  const byDay = new Map();
  for (const a of attempts || []) {
    if (!a || !a.answeredAt) continue;
    const day = localDayKey(a.answeredAt);
    if (!byDay.has(day)) byDay.set(day, { date: day, questionCount: 0, correctCount: 0, durationSeconds: 0 });
    const d = byDay.get(day);
    d.questionCount += 1;
    if (a.isCorrect) d.correctCount += 1;
    d.durationSeconds += Math.round((a.durationMs || 0) / 1000);
  }
  const rows = [...byDay.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
  if (goal) return rows.map((r) => ({ ...r, goal }));
  return rows;
}

// ---------------- VERİ DIŞA AKTARMA ----------------
// Soru metinleri ve içerik paketleri ASLA dahil edilmez; yalnızca kimlik ve kullanıcı verisi.

export function buildUserExport({
  attempts = [],
  mockAttempts = [],
  favorites = [],
  tombstones = {},
  reviews = [],
  settings = null,
  now = new Date(),
} = {}) {
  const completedMocks = (mockAttempts || []).filter((m) => m && m.status === 'completed');
  const answerAttempts = (attempts || []).map((a) => ({
    id: a.attemptId,
    attemptId: a.attemptId,
    questionId: a.questionId,
    questionVersion: a.contentVersion || null,
    selectedOptionId: a.selectedOptionId,
    isCorrect: !!a.isCorrect,
    durationMs: a.durationMs || 0,
    answeredAt: a.answeredAt,
  }));
  const examAttempts = completedMocks.map((m) => ({
    attemptId: m.attemptId,
    mockId: m.mockId,
    examId: m.examId,
    contentVersion: m.contentVersion,
    startedAt: m.startedAt,
    completedAt: m.completedAt,
    status: m.status,
    autoSubmitted: !!m.autoSubmitted,
    correctCount: m.correctCount,
    wrongCount: m.wrongCount,
    blankCount: m.blankCount,
    net: m.net,
    percentage: m.percentage,
    scoringVersion: m.scoringVersion,
  }));
  const favoriteRows = [];
  for (const questionId of favorites || []) {
    favoriteRows.push({ questionId, createdAt: null, deletedAt: tombstones && tombstones[questionId] ? tombstones[questionId] : null });
  }
  // Silinmiş (tombstone) favoriler de dışa aktarılır; deletedAt ile temsil edilir.
  for (const [questionId, deletedAt] of Object.entries(tombstones || {})) {
    if (!(favorites || []).includes(questionId)) favoriteRows.push({ questionId, createdAt: null, deletedAt });
  }
  return {
    schemaVersion: 1,
    kind: 'user-data-export',
    exportedAt: now.toISOString(),
    profile: { email: null },
    examAttempts,
    answerAttempts,
    favorites: favoriteRows,
    reviewStates: (reviews || []).map((r) => ({
      questionId: r.questionId,
      reviewLevel: r.reviewLevel,
      nextReviewAt: r.nextReviewAt,
      correctStreak: r.correctStreak,
      wrongCount: r.wrongCount,
      lastResult: r.lastResult,
      algorithmVersion: r.algorithmVersion,
      updatedAt: r.updatedAt || r.lastAnsweredAt || null,
    })),
    dailyProgress: computeDailyProgress(attempts, { localDayKey }),
    settings: settings ? { dailyGoal: settings.dailyGoal, dailyGoalMinutes: settings.dailyGoalMinutes || 0 } : null,
  };
}

// Yerel uygulama tarih anahtarı (stats.localDayKey ile aynı mantık; bağımlılık olmasın diye burada).
export function localDayKey(date) {
  const d = date instanceof Date ? date : new Date(date);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}
