// Faz 6 — Supabase taşıma katmanı (yalnızca fetch; ek bağımlılık yok).
// Gerçek bir Supabase projesi OLMADAN bağlantının çalıştığı İDDİA EDİLMEZ:
// EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY dolu değilse tüm çağrılar
// { ok: false, error: 'not-configured' } döner ve hiçbir ağ isteği yapılmaz.
//
// Not: Bu katman Node testlerinde DOĞRUDAN test edilmez; mantık testleri
// sync-core/account-core üzerinden mock/stub ile yapılır (gerçek sunucu testi değildir).

import { SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_ENABLED } from './config';

export function isSupabaseConfigured() {
  return SUPABASE_ENABLED;
}

function authHeaders(token) {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${token || SUPABASE_ANON_KEY}`,
    'Content-Type': 'application/json',
  };
}

async function request(path, { method = 'GET', token = null, body = null, headers = {} } = {}) {
  if (!SUPABASE_ENABLED) return { ok: false, error: 'not-configured' };
  try {
    const response = await fetch(`${SUPABASE_URL}${path}`, {
      method,
      headers: { ...authHeaders(token), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    if (!response.ok) {
      const code = response.status === 401 || response.status === 403 ? 'auth'
        : response.status === 422 ? 'validation'
        : response.status === 404 ? 'not-found'
        : 'http';
      const message = (data && (data.message || data.msg || data.error_description)) || `HTTP ${response.status}`;
      return { ok: false, error: code, message, status: response.status };
    }
    return { ok: true, data, status: response.status };
  } catch {
    return { ok: false, error: 'network' };
  }
}

// ---------------- AUTH (Supabase GoTrue) ----------------

export async function signUp(email, password) {
  const res = await request('/auth/v1/signup', {
    method: 'POST',
    body: { email, password },
  });
  if (!res.ok) return { ok: false, error: res.error === 'validation' ? 'user-exists' : res.error };
  return { ok: true, data: res.data };
}

export async function signIn(email, password) {
  const res = await request('/auth/v1/token', {
    method: 'POST',
    body: { grant_type: 'password', email, password },
  });
  if (!res.ok) return { ok: false, error: 'invalid-credentials' };
  return { ok: true, data: res.data };
}

export async function signOut(accessToken) {
  const res = await request('/auth/v1/logout', { method: 'POST', token: accessToken });
  return res.ok ? { ok: true } : { ok: false, error: res.error };
}

export async function refreshToken(refreshToken) {
  const res = await request('/auth/v1/token', {
    method: 'POST',
    body: { grant_type: 'refresh_token', refresh_token: refreshToken },
  });
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, data: res.data };
}

// ---------------- VERİ (PostgREST /rest/v1) ----------------

// Idempotent senkronizasyon RPC'si: sunucu, eventId daha önce işlendiyse payload'ı
// uygulamaz (bkz. supabase/schema.sql → apply_sync_event).
export async function applySyncEvent(accessToken, event) {
  return request('/rest/v1/rpc/apply_sync_event', {
    method: 'POST',
    token: accessToken,
    body: { p_event: event },
  });
}

// Kullanıcının kendi satırlarını çeker (RLS yalnızca kendi userId'sine izin verir).
export async function fetchUserRows(accessToken, table, { userId, order = 'createdAt.asc' } = {}) {
  const query = [`userId=eq.${encodeURIComponent(userId)}`];
  if (order) query.push(`order=${order}`);
  const path = `/rest/v1/${table}?${query.join('&')}`;
  return request(path, { token: accessToken });
}

// Cihaz kaydı upsert (RLS: kendi cihazlarını yönetir). Prefer: merge-duplicates ile
// aynı id güncellenir, ikinci kayıt oluşmaz.
export async function upsertDevice(accessToken, device) {
  return request('/rest/v1/devices', {
    method: 'POST',
    token: accessToken,
    body: device,
    headers: { Prefer: 'resolution=merge-duplicates' },
  });
}

// Hesap silme RPC'si (schema.sql → delete_my_account): ilişkili tüm veriyi temizler.
export async function deleteAccount(accessToken) {
  return request('/rest/v1/rpc/delete_my_account', {
    method: 'POST',
    token: accessToken,
    body: {},
  });
}
