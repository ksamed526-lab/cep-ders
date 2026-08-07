// Faz 6 — hesap katmanı (saf).
// Auth istekleri service/transport katmanında yapılır; burada yalnızca doğrulama,
// durum ve ekran görünümü hesaplamaları bulunur. AsyncStorage/ağ kullanmaz; Node'da test edilebilir.

// Durumlar: misafir/yerel kullanım, hesapsız, giriş yapılıyor, girişli, senkronize ediliyor, senkronizasyon hatası.
export const ACCOUNT_STATUSES = ['guest', 'signed-out', 'signing-up', 'signing-in', 'signed-in', 'syncing', 'sync-error'];

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function validateEmail(email) {
  const value = normalizeEmail(email);
  if (!value) return 'E-posta gerekli.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Geçerli bir e-posta girin.';
  return null;
}

export function validatePassword(password) {
  if (password === undefined || password === null || password === '') return 'Şifre gerekli.';
  if (String(password).length < 6) return 'Şifre en az 6 karakter olmalı.';
  return null;
}

// Kayıt/giriş formu doğrulaması. Dönüş: { ok, errors: { email?, password? }, email }
export function validateCredentials({ email, password } = {}) {
  const errors = {};
  const emailError = validateEmail(email);
  if (emailError) errors.email = emailError;
  const passwordError = validatePassword(password);
  if (passwordError) errors.password = passwordError;
  return { ok: Object.keys(errors).length === 0, errors, email: normalizeEmail(email) };
}

// Servis hatasını ekran için Türkçe mesaja çevirir.
export function mapAuthError(error, fallback = 'Beklenmeyen bir hata oluştu.') {
  const map = {
    'not-configured': 'Bulut yedekleme yapılandırılmamış. Ayarlar için .env.example içindeki EXPO_PUBLIC_SUPABASE_* değişkenlerini kullanın.',
    'network': 'İnternet bağlantısı yok. Bağlantın olduğunda tekrar dene.',
    'auth': 'E-posta veya şifre hatalı. Giriş bilgilerini kontrol et.',
    'user-exists': 'Bu e-posta ile bir hesap zaten var.',
    'invalid-credentials': 'E-posta veya şifre hatalı.',
    'http': 'Sunucu yanıt vermedi. Kısa bir süre sonra tekrar dene.',
    'not-found': 'İstenen kayıt bulunamadı.',
    'busy': 'Senkronizasyon zaten çalışıyor.',
    'unknown': fallback,
  };
  return map[error] || fallback;
}

export function accountStatusLabel(status) {
  return {
    guest: 'Misafir',
    'signed-out': 'Hesapsız',
    'signing-up': 'Hesap oluşturuluyor',
    'signing-in': 'Giriş yapılıyor',
    'signed-in': 'Hesap bağlı',
    syncing: 'Senkronize ediliyor',
    'sync-error': 'Senkronizasyon hatası',
  }[status] || status;
}

// Ayarlar ekranı/hesap ekranı için özet görünüm.
export function buildAccountView({ status = 'guest', email = null, lastSyncAt = null, queue = [], syncError = null, transferred = false } = {}) {
  const pending = (queue || []).filter((e) => e.status === 'pending').length;
  const retry = (queue || []).filter((e) => e.status === 'retry').length;
  const failed = (queue || []).filter((e) => e.status === 'failed').length;
  return {
    status,
    email,
    lastSyncAt,
    pending,
    retry,
    failed,
    queueCount: (queue || []).length,
    syncError,
    transferred,
  };
}
