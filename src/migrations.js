// Faz 5 — veritabanı şema migration (saf + idempotent).
// Çalıştırılan migration'lar cep2.schema içinde saklanır; tekrar çalıştırıldığında hata vermez.

export const CURRENT_SCHEMA_VERSION = 3;

// Migration'lar: [version, (data) => data]
const MIGRATIONS = [
  // v1 → v2: ayarlara günlük dakika hedefi alanı eklenir (varsayılan kapalı).
  (settings) => {
    const next = { ...(settings || {}), dailyGoalMinutes: settings && settings.dailyGoalMinutes !== undefined ? settings.dailyGoalMinutes : 0 };
    delete next._migrated;
    return next;
  },
  // v2 → v3 (Faz 6): ayarlara updatedAt alanı eklenir. Değer yoksa null (en eski) sayılır;
  // çakışmada "en son güncelleme kazanır" kuralı için kullanılır. Mevcut değerler korunur.
  (settings) => {
    if (!settings) return settings;
    return { ...settings, updatedAt: settings.updatedAt !== undefined ? settings.updatedAt : null };
  },
];

// Kullanıcı verisini mevcut şemaya taşır. Hangi sürümden başlarsa başlasın tek çalıştırmada tamamlanır.
export function migrateData({ schemaVersion = 1, settings = null }) {
  let current = schemaVersion || 1;
  let nextSettings = settings;
  while (current < CURRENT_SCHEMA_VERSION) {
    const migration = MIGRATIONS[current - 1];
    if (migration) nextSettings = migration(nextSettings);
    current += 1;
  }
  return { schemaVersion: CURRENT_SCHEMA_VERSION, settings: nextSettings };
}
