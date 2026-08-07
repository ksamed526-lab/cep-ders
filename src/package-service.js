// Faz 5 — içerik paket servisi (repository katmanının paket bölümü).
// Ekranlarda doğrudan AsyncStorage kullanılmaz; tüm paket işlemleri buradan geçer.
import {
  isPackageCompatible,
  preparePackage,
  validateManifest,
} from './packages';
import * as storage from './storage';

// İçerik manifesti URL'si: App.js'e hardcode edilmez; burada yapılandırılır.
export const CONTENT_MANIFEST_URL = 'https://raw.githubusercontent.com/ksamed526-lab/cep-ders/main/content/manifest.json';

const LARGE_PACKAGE_BYTES = 20 * 1024 * 1024;

// Manifest'i uzaktan getirir. İnternet yoksa null döner (çökme olmaz).
export async function fetchManifest(url = CONTENT_MANIFEST_URL) {
  try {
    const response = await fetch(`${url}?t=${Date.now()}`);
    if (!response.ok) return { ok: false, error: 'manifest-http' };
    const manifest = await response.json();
    const validation = validateManifest(manifest);
    if (!validation.ok) return { ok: false, error: 'manifest-invalid', errors: validation.errors };
    return { ok: true, manifest };
  } catch {
    return { ok: false, error: 'network' };
  }
}

export async function listInstalledPackages() {
  const keys = await storage.keysWithPrefix(storage.KEYS.packageInstalled);
  return storage.loadMany(keys);
}

export async function getInstalledPackage(packageId) {
  return storage.loadJson(`${storage.KEYS.packageInstalled}${packageId}`, null);
}

// Paket içeriğini indirir (yarıda kalırsa aktif kayıt etkilenmez: önce tmp'ye yazılır).
// Dönüş: { ok: true, content } | { ok: false, error }
export async function downloadPackage(pkg, { onDownloading } = {}) {
  try {
    if (onDownloading) onDownloading(true);
    if (!pkg.packageUrl) return { ok: false, error: 'no-url' };
    const response = await fetch(pkg.packageUrl);
    if (!response.ok) return { ok: false, error: 'http' };
    const raw = await response.text();
    const prepared = preparePackage(pkg, raw);
    if (!prepared.ok) return { ok: false, error: prepared.error, errors: prepared.errors };
    await storage.saveJson(`${storage.KEYS.packageTmp}${pkg.packageId}`, { content: prepared.content, downloadedAt: new Date().toISOString() });
    return { ok: true, content: prepared.content };
  } catch (error) {
    return { ok: false, error: error && error.message === 'checksum' ? 'checksum' : 'network' };
  } finally {
    if (onDownloading) onDownloading(false);
  }
}

// Paketi aktifleştirir: tmp kaydı kalıcı kayda taşınır, tmp temizlenir.
export async function activatePackage(pkg, content) {
  const installed = {
    packageId: pkg.packageId,
    version: pkg.version,
    packageType: pkg.packageType,
    installedAt: new Date().toISOString(),
    content,
  };
  await storage.saveJson(`${storage.KEYS.packageInstalled}${pkg.packageId}`, installed);
  await storage.removeKey(`${storage.KEYS.packageTmp}${pkg.packageId}`);
  return installed;
}

// Kullanıcı onayı gerektiren büyük paket mi?
export function requiresUserConfirmation(pkg) {
  return (pkg.sizeBytes || 0) > LARGE_PACKAGE_BYTES;
}

// Uyumluluk (dışa dönük yardımcı).
export function isCompatible(pkg, appVersion) {
  return isPackageCompatible(pkg, appVersion);
}
