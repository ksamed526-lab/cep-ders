// Depo fabrikası: yapılandırmaya göre yerel mod veya Supabase adaptörü döndürür.
// Her iki depo da aynı API imzasını sağlar; ctx (doğrulama bağlamı) eklenir.
import { config, isLocalMode } from './config.js';
import { LocalRepo } from './local-repo.js';
import { SupabaseRepo } from './supabase-repo.js';
import { buildContext } from './validation.js';

export function createRepo() {
  const repo = isLocalMode() ? new LocalRepo().load() : new SupabaseRepo();
  repo.ctx = buildContext(repo);
  return repo;
}

export { isLocalMode };
