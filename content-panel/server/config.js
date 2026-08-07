// Cep Ders — İçerik Yönetim Paneli sunucu yapılandırması.
// Supabase ayarları (.env) yoksa panel yerel modda çalışır (JSON dosya deposu).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const PANEL_ROOT = path.resolve(__dirname, '..');

function loadEnvFile() {
  const envFile = path.join(PANEL_ROOT, '.env');
  if (!fs.existsSync(envFile)) return {};
  const out = {};
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return out;
}

const env = { ...process.env, ...loadEnvFile() };

const supabaseUrl = (env.SUPABASE_URL || '').trim();
const anonKey = (env.SUPABASE_ANON_KEY || '').trim();

export const config = {
  mode: supabaseUrl && anonKey ? 'supabase' : 'local',
  port: Number(env.PORT || 5174),
  sessionTtlHours: Number(env.SESSION_TTL_HOURS || 24),
  supabase: {
    url: supabaseUrl,
    anonKey,
    serviceRoleKey: (env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
  },
  paths: {
    dataDir: path.join(PANEL_ROOT, 'data'),
    dbFile: path.join(PANEL_ROOT, 'data', 'db.json'),
    publishedDir: path.join(PANEL_ROOT, 'data', 'published'),
    bundlesDir: path.join(PANEL_ROOT, 'data', 'bundles'),
  },
};

export const isLocalMode = () => config.mode === 'local';
