// Faz 6 — hesap ve senkronizasyon servisi (orchestration).
// Ekranlar AsyncStorage kullanmaz; tüm hesap/senkronizasyon akışları buradan geçer.
// Gerçek Supabase projesi olmadan bağlantı testi YAPILMAZ: yapılandırma yoksa tüm
// çağrılar 'not-configured' döner ve uygulama yalnızca yerel (misafir) çalışmaya devam eder.
//
// Not: Bu modül Node testlerinde DOĞRUDAN test edilmez; mantık testleri sync-core /
// account-core üzerinden mock/stub ile yapılır (gerçek sunucu testi değildir).

import * as storage from './storage';
import * as tokenStore from './token-store';
import * as client from './supabase-client';
import { isSupabaseConfigured } from './supabase-client';
import {
  prepareSyncBatch, applySyncSuccess, applySyncFailure, pruneQueue, queueSummary,
  reconcileQueueAfterMerge, mergeFavorites, mergeReviewStates, mergeSettings,
  resolveExamAttemptConflict, computeDailyProgress, createSyncEvent, localDayKey,
} from './sync-core';
import { buildAccountView, validateCredentials, mapAuthError } from './account-core';
import * as repo from './repository';

const LOCK_MS = 2 * 60 * 1000;
const DEVICE_NAME = 'Cep Ders (Android)';

// ---------------- CİHAZ ----------------

export async function getDeviceId() {
  let id = await storage.loadJson(storage.KEYS.deviceId, null);
  if (!id) {
    id = `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    await storage.saveJson(storage.KEYS.deviceId, id);
  }
  return id;
}

// ---------------- KİLİT (eşzamanlı sync koruması) ----------------

async function acquireSyncLock() {
  const raw = await storage.loadJson(storage.KEYS.syncLock, null);
  if (raw && Date.now() - new Date(raw).getTime() < LOCK_MS) return false;
  await storage.saveJson(storage.KEYS.syncLock, new Date().toISOString());
  return true;
}

async function releaseSyncLock() {
  await storage.removeKey(storage.KEYS.syncLock);
}

// ---------------- OTURUM ----------------

async function saveAuthSession(data) {
  const session = {
    accessToken: data.access_token || (data.session && data.session.access_token) || null,
    refreshToken: data.refresh_token || (data.session && data.session.refresh_token) || null,
    expiresAt: data.expires_at || (data.session && data.session.expires_at) || null,
    userId: data.user && data.user.id || (data.session && data.session.user && data.session.user.id) || null,
    email: data.user && data.user.email || (data.session && data.session.user && data.session.user.email) || null,
  };
  if (!session.accessToken) return null;
  await tokenStore.saveSession(session);
  return session;
}

async function currentSession() {
  return tokenStore.loadSession();
}

// Token süresi yaklaştıysa yeniler; yenileyemezse mevcut tokenı döndürür (sunucu 401 verirse kuyruk retry yapar).
async function ensureFreshToken(session) {
  if (!session) return null;
  const expiresAt = session.expiresAt ? new Date(session.expiresAt * 1000).getTime() : 0;
  if (!expiresAt || expiresAt - Date.now() > 30 * 1000) return session;
  const res = await client.refreshToken(session.refreshToken);
  if (res.ok) {
    const fresh = await saveAuthSession(res.data);
    if (fresh) return fresh;
  }
  return session;
}

// ---------------- DURUM GÖRÜNÜMÜ ----------------

export async function getAccountSnapshot() {
  const session = await currentSession();
  const queue = await repo.loadSyncQueue();
  const lastSyncAt = await storage.loadJson(storage.KEYS.accountLastSyncAt, null);
  const syncError = await storage.loadJson(storage.KEYS.accountSyncError, null);
  const transferred = !!(await storage.loadJson(storage.KEYS.accountTransferred, false));
  let status = 'guest';
  if (session) {
    status = syncError ? 'sync-error' : 'signed-in';
    const lock = await storage.loadJson(storage.KEYS.syncLock, null);
    if (lock && Date.now() - new Date(lock).getTime() < LOCK_MS) status = 'syncing';
  }
  return buildAccountView({
    status,
    email: session ? session.email : null,
    lastSyncAt,
    queue,
    syncError: syncError ? mapAuthError(syncError) : null,
    transferred,
  });
}

export async function isConfigured() {
  return isSupabaseConfigured();
}

// ---------------- HESAP İŞLEMLERİ ----------------

export async function signUp({ email, password }) {
  const validation = validateCredentials({ email, password });
  if (!validation.ok) return { ok: false, errors: validation.errors };
  if (!isSupabaseConfigured()) return { ok: false, error: 'not-configured', message: mapAuthError('not-configured') };
  const res = await client.signUp(validation.email, password);
  if (!res.ok) return { ok: false, error: res.error, message: mapAuthError(res.error) };
  await saveAuthSession(res.data);
  return { ok: true, account: await getAccountSnapshot() };
}

export async function signIn({ email, password }) {
  const validation = validateCredentials({ email, password });
  if (!validation.ok) return { ok: false, errors: validation.errors };
  if (!isSupabaseConfigured()) return { ok: false, error: 'not-configured', message: mapAuthError('not-configured') };
  const res = await client.signIn(validation.email, password);
  if (!res.ok) return { ok: false, error: res.error, message: mapAuthError(res.error) };
  await saveAuthSession(res.data);
  return { ok: true, account: await getAccountSnapshot() };
}

export async function signOut() {
  const session = await currentSession();
  if (session && session.accessToken) {
    try {
      await client.signOut(session.accessToken);
    } catch {
      // yerel çıkış ağ hatasından bağımsız tamamlanır
    }
  }
  await tokenStore.clearSession();
  await storage.removeKey(storage.KEYS.accountSyncError);
  return { ok: true, account: await getAccountSnapshot() };
}

// Hesabı siler: sunucudaki kullanıcı verisi RPC ile temizlenir, yerel senkronizasyon
// meta verileri sıfırlanır. Yerel çalışma verileri KORUNUR (misafir kullanım bozulmaz).
export async function deleteAccount() {
  const session = await currentSession();
  if (!session) return { ok: false, error: 'not-signed-in', message: 'Önce giriş yapmalısın.' };
  if (!isSupabaseConfigured()) return { ok: false, error: 'not-configured', message: mapAuthError('not-configured') };
  const res = await client.deleteAccount(session.accessToken);
  if (!res.ok) return { ok: false, error: res.error, message: mapAuthError(res.error) };
  await tokenStore.clearSession();
  await repo.replaceSyncQueue([]);
  await storage.removeKey(storage.KEYS.accountLastSyncAt);
  await storage.removeKey(storage.KEYS.accountSyncError);
  await storage.removeKey(storage.KEYS.accountTransferred);
  return { ok: true };
}

// ---------------- SENKRONİZASYON ----------------

export async function syncNow({ now = new Date(), onState = () => {} } = {}) {
  const session = await currentSession();
  if (!session) return { ok: false, error: 'not-signed-in', message: 'Senkronizasyon için giriş yapmalısın.' };
  if (!isSupabaseConfigured()) return { ok: false, error: 'not-configured', message: mapAuthError('not-configured') };
  if (!(await acquireSyncLock())) return { ok: false, error: 'busy', message: 'Senkronizasyon zaten çalışıyor.' };

  onState({ syncing: true, syncError: null });
  try {
    const fresh = await ensureFreshToken(session);
    const userId = fresh.userId || session.userId;
    if (!userId) return { ok: false, error: 'auth', message: mapAuthError('auth') };

    // Cihaz kaydı (best-effort; başarısızlık senkronizasyonu durdurmaz)
    const deviceId = await getDeviceId();
    try {
      await client.upsertDevice(fresh.accessToken, {
        id: deviceId,
        userId,
        deviceName: DEVICE_NAME,
        platform: 'android',
        lastSeenAt: now.toISOString(),
      });
    } catch {
      // yok say
    }

    // 1) Yerel kuyruğu yükle (pending → uploading → synced|retry|failed)
    let queue = await repo.loadSyncQueue();
    for (;;) {
      const { batch, events } = prepareSyncBatch(queue, { now });
      queue = events;
      await repo.replaceSyncQueue(queue);
      if (batch.length === 0) break;
      for (const event of batch) {
        const res = await client.applySyncEvent(fresh.accessToken, {
          eventId: event.eventId,
          deviceId,
          userId,
          entityType: event.entityType,
          entityId: event.entityId,
          operation: event.operation,
          payload: event.payload,
          createdAt: event.createdAt,
        });
        queue = res.ok
          ? applySyncSuccess(queue, [event.eventId], { now })
          : applySyncFailure(queue, [event.eventId], { now, error: res.error });
      }
      await repo.replaceSyncQueue(queue);
    }
    queue = pruneQueue(queue);
    await repo.replaceSyncQueue(queue);

    // 2) Uzak veriyi çek + birleştir
    const pull = await pullAndMerge(fresh.accessToken, userId, { now });
    if (!pull.ok) {
      await storage.saveJson(storage.KEYS.accountSyncError, pull.error);
      return { ok: false, error: pull.error, message: mapAuthError(pull.error) };
    }

    // 3) Günlük ilerleme (cevap kayıtlarından türetilir) sunucuya upsert
    await uploadDailyProgress(fresh.accessToken, userId, { deviceId });

    await storage.saveJson(storage.KEYS.accountLastSyncAt, now.toISOString());
    await storage.removeKey(storage.KEYS.accountSyncError);
    return { ok: true };
  } catch {
    await storage.saveJson(storage.KEYS.accountSyncError, 'unknown');
    return { ok: false, error: 'unknown', message: mapAuthError('unknown') };
  } finally {
    await releaseSyncLock();
    onState({ syncing: false });
  }
}

async function pullAndMerge(token, userId, { now = new Date() } = {}) {
  const data = {};
  for (const table of ['examAttempts', 'answerAttempts', 'favorites', 'reviewStates', 'settings']) {
    const res = await client.fetchUserRows(token, table, { userId });
    if (!res.ok) return { ok: false, error: res.error };
    data[table] = res.data || [];
  }

  const local = await repo.loadLocalData();

  // Favoriler: iki cihaz birleşimi (soft-delete deletedAt)
  const fav = mergeFavorites({
    localActive: local.favorites,
    tombstones: local.tombstones,
    remoteItems: data.favorites,
    now,
  });
  await repo.applyMergedFavorites(fav);

  // Tekrar durumları: soru başına en son güncelleme kazanır
  const localReviewMap = {};
  for (const r of local.reviews) localReviewMap[r.questionId] = r;
  const mergedReviews = mergeReviewStates(localReviewMap, data.reviewStates, now);
  await repo.applyMergedReviews(mergedReviews);

  // Ayarlar: en son updatedAt kazanır
  const mergedSettings = mergeSettings(local.settings, data.settings[0] || null);
  await repo.applyMergedSettings(mergedSettings);

  // Tamamlanmış denemeler append-only: aynı attemptId bir kez
  const localCompleted = local.mockAttempts.filter((m) => m.status === 'completed');
  const mergedExam = resolveExamAttemptConflict(localCompleted, data.examAttempts);
  await repo.applyMergedMockAttempts(mergedExam);

  // Cevap kayıtları: benzersiz id ile birleştir
  await repo.applyMergedAnswerAttempts(data.answerAttempts);

  // Kuyruk uzlaştırması: birleşim sonrası bayat olayları temizle
  let queue = await repo.loadSyncQueue();
  queue = reconcileQueueAfterMerge(queue, {
    favorites: fav.active,
    tombstones: fav.tombstones,
    reviews: mergedReviews,
    settings: mergedSettings,
  });
  await repo.replaceSyncQueue(queue);

  return { ok: true };
}

async function uploadDailyProgress(token, userId, { deviceId = null } = {}) {
  const local = await repo.loadLocalData();
  const rows = computeDailyProgress(local.attempts, { localDayKey, goal: (local.settings && local.settings.dailyGoal) || null });
  for (const row of rows) {
    const event = createSyncEvent({ entityType: 'dailyProgress', entityId: row.date, operation: 'upsert', payload: row });
    await client.applySyncEvent(token, {
      eventId: event.eventId,
      deviceId,
      userId,
      entityType: event.entityType,
      entityId: event.entityId,
      operation: event.operation,
      payload: event.payload,
      createdAt: event.createdAt,
    });
  }
}

// ---------------- YEREL VERİYİ HESABA AKTAR ----------------

// Adımlar: kullanıcı onayı → tüm yerel kayıtlar kuyruğa → kuyruk yüklenir →
// favoriler/tekrar/ayarlar uzakla birleştirilir → kuyruk uzlaştırılır → işaretlenir.
// Aynı kayıt iki kez oluşmaz (eventId + doğal anahtar dedupe). Aktarım sırasında hata
// olursa yerel veri ASLA silinmez; kullanıcı tekrar deneyebilir.
export async function transferLocalData({ now = new Date(), onState = () => {} } = {}) {
  const session = await currentSession();
  if (!session) return { ok: false, error: 'not-signed-in', message: 'Aktarım için giriş yapmalısın.' };
  if (!isSupabaseConfigured()) return { ok: false, error: 'not-configured', message: mapAuthError('not-configured') };
  if (await storage.loadJson(storage.KEYS.accountTransferred, false)) return { ok: true, already: true };

  await repo.enqueueExistingData();
  const result = await syncNow({ now, onState });
  if (result.ok) await storage.saveJson(storage.KEYS.accountTransferred, true);
  return result;
}

// ---------------- VERİ DIŞA AKTARMA ----------------
// Soru metinleri ve içerik paketleri dahil edilmez; yalnızca kullanıcı verisi (JSON string).
export async function exportUserData(now = new Date()) {
  return repo.exportUserData(now);
}

// Kuyruk durumu (ekran özeti için).
export async function getQueueSummary() {
  return queueSummary(await repo.loadSyncQueue());
}
