// Faz 6 — yapılandırma.
// Backend bilgileri kod içine yazılmaz; Expo ortam değişkenlerinden okunur.
// Gerçek değerler .env dosyasına konur, .env.example sadece iskelet içerir.
// Backend bilgisi yoksa bu değişkenler boş kalır ve tüm bulut çağrıları "not-configured" döner.

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

// İkisi de doluysa bulut yedekleme aktif sayılır.
export const SUPABASE_ENABLED = !!(SUPABASE_URL && SUPABASE_ANON_KEY);
