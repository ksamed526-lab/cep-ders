// Faz 2 — AsyncStorage sarmalayıcı. Uygulamada AsyncStorage'a yalnızca bu modül dokunur.
import AsyncStorage from '@react-native-async-storage/async-storage';

export const KEYS = {
  activeSession: 'cep2.activeSession',
  session: 'cep2.session.',
  attempt: 'cep2.attempt.',
  mockAttempt: 'cep2.mockAttempt.',
  mockActive: 'cep2.mockActive',
  favorites: 'cep2.favorites',
  settings: 'cep2.settings',
  schema: 'cep2.schema',
  packageInstalled: 'cep2.pkg.installed.',
  packageTmp: 'cep2.pkg.tmp.',
  review: 'cep2.review.',
  // Faz 6 — hesap, senkronizasyon kuyruğu ve cihaz
  accountSession: 'cep2.account.session',
  accountLastSyncAt: 'cep2.account.lastSyncAt',
  accountSyncError: 'cep2.account.syncError',
  accountTransferred: 'cep2.account.transferred',
  syncQueue: 'cep2.sync.queue',
  syncLock: 'cep2.sync.lock',
  deviceId: 'cep2.device.id',
  favoritesTombstones: 'cep2.favorites.tombstones',
  // Faz 9 — karalama defteri (scratchpad)
  sketch: 'cep2.sketch.',
  recentSketches: 'cep2.recentSketches',
};

export const DEFAULT_SETTINGS = { dailyGoal: 20, dailyGoalMinutes: 0, updatedAt: null, scratchpadEnabled: true };

export async function loadJson(key, fallback = null) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export async function saveJson(key, value) {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export async function removeKey(key) {
  await AsyncStorage.removeItem(key);
}

export async function keysWithPrefix(prefix) {
  const keys = await AsyncStorage.getAllKeys();
  return keys.filter((k) => k.startsWith(prefix)).sort();
}

export async function loadMany(keys) {
  if (keys.length === 0) return [];
  const pairs = await AsyncStorage.multiGet(keys);
  const out = [];
  for (const [key, raw] of pairs) {
    if (raw === null) continue;
    try {
      out.push(JSON.parse(raw));
    } catch {
      // bozuk kayıt: sessizce atla
    }
  }
  return out;
}

export async function getSettings() {
  const settings = await loadJson(KEYS.settings, null);
  return { ...DEFAULT_SETTINGS, ...(settings || {}) };
}

export async function saveSettings(settings) {
  await saveJson(KEYS.settings, settings);
}

export async function getFavorites() {
  const list = await loadJson(KEYS.favorites, null);
  return Array.isArray(list) ? list : [];
}

export async function setFavorites(list) {
  await saveJson(KEYS.favorites, list);
}

export async function getTombstones() {
  const data = await loadJson(KEYS.favoritesTombstones, null);
  return data && typeof data === 'object' ? data : {};
}

export async function setTombstones(tombstones) {
  await saveJson(KEYS.favoritesTombstones, tombstones);
}
