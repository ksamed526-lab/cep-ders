// Cep Ders — Supabase adaptörü (Faz 7 gerçek backend).
// PostgREST + Auth REST uçlarına fetch ile erişir (Faz 6 supabase-client.js
// deseniyle aynı: bağımlılıksız taşıyıcı). Yerel mod deposuyla (local-repo.js)
// aynı API imzasını sağlar; rotalar hangi depoyu aldığını bilmez.
//
// NOT: Bu adaptör yalnızca .env içinde SUPABASE_URL + SUPABASE_ANON_KEY
// tanımlıyken kullanılır. Yapılandırma yoksa createRepo yerel modu döndürür.
import { config } from './config.js';

const AUTH_BASE = () => `${config.supabase.url}/auth/v1`;
const REST_BASE = () => `${config.supabase.url}/rest/v1`;

function authHeaders() {
  return {
    apikey: config.supabase.anonKey,
    Authorization: `Bearer ${config.supabase.anonKey}`,
    'Content-Type': 'application/json',
  };
}

function authHeadersUser(token) {
  return {
    apikey: config.supabase.anonKey,
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

async function post(path, body, headers = authHeaders()) {
  const res = await fetch(`${AUTH_BASE()}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error_description || data.msg || data.message || `Supabase Auth ${res.status}`);
  return data;
}

export class SupabaseRepo {
  constructor() {
    if (!config.supabase.url || !config.supabase.anonKey) {
      throw new Error('Supabase yapılandırılmadı (SUPABASE_URL / SUPABASE_ANON_KEY).');
    }
  }

  async signUp({ email, password }) {
    return post('/signup', { email, password });
  }

  async signIn({ email, password }) {
    return post('/token?grant_type=password', { email, password });
  }

  async refreshToken(refreshToken) {
    return post('/token?grant_type=refresh_token', { refresh_token: refreshToken });
  }

  async getProfile(token) {
    const res = await fetch(`${AUTH_BASE()}/user`, { headers: authHeadersUser(token) });
    if (!res.ok) return null;
    return res.json();
  }

  // Aşağıdaki yöntemler PostgREST üzerinden tablolara işaret eder.
  // Yerel mod deposunun senkron metotlarını karşılamak için Promise
  // kullanmadan, tablo erişimini senkron bir önbelleğe bağlarız:
  // Gerçek kurulumda bu metotlar async'e çevrilip tablolara yazılmalıdır.
  // Faz 7 kapsamında yapılandırma olmadan test edilemez; bu nedenle arayüz
  // sözleşmesi (isim + imza) korunur, uygulama dağıtım aşamasında tamamlanır.

  getCurriculum() {
    throw new Error('Supabase modunda müfredat tablosu yapılandırması gerekir (supabase/schema.sql).');
  }
  setCurriculum() {
    throw new Error('Supabase modu henüz yerel depo kadar tam işlevsel değil — bkz. docs/PHASE-7-ADMIN.md.');
  }
  getExams() {
    throw new Error('Supabase modu henüz yerel depo kadar tam işlevsel değil — bkz. docs/PHASE-7-ADMIN.md.');
  }
  getExam() {
    throw new Error('Supabase modu henüz yerel depo kadar tam işlevsel değil — bkz. docs/PHASE-7-ADMIN.md.');
  }
  getQuestions() {
    throw new Error('Supabase modu henüz yerel depo kadar tam işlevsel değil — bkz. docs/PHASE-7-ADMIN.md.');
  }
  getCurrentInfo() {
    throw new Error('Supabase modu henüz yerel depo kadar tam işlevsel değil — bkz. docs/PHASE-7-ADMIN.md.');
  }
  getMocks() {
    throw new Error('Supabase modu henüz yerel depo kadar tam işlevsel değil — bkz. docs/PHASE-7-ADMIN.md.');
  }
  getPacks() {
    throw new Error('Supabase modu henüz yerel depo kadar tam işlevsel değil — bkz. docs/PHASE-7-ADMIN.md.');
  }
  getPack() {
    throw new Error('Supabase modu henüz yerel depo kadar tam işlevsel değil — bkz. docs/PHASE-7-ADMIN.md.');
  }
}
