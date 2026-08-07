// Faz 5 — içerik paket sistemi (saf katman).
// Manifest doğrulama, checksum, sürüm uyumu ve paket durumu hesaplamaları.
// AsyncStorage ve ağ kullanmaz; test edilebilir.

export const PACKAGE_TYPES = ['core', 'mock-batch', 'current-pack', 'patch'];
export const PACKAGE_STATUSES = ['draft', 'published', 'superseded', 'withdrawn'];
export const PACKAGE_STATES = ['available', 'downloading', 'installed', 'update-available', 'error', 'incompatible', 'archived'];

// FNV-1a 32-bit (bağımlılıksız checksum). Gerçek bütünlük için yeterli; gizli anahtar değildir.
export function fnv1a(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16);
}

export function computeChecksum(text) {
  return `fnv1a:${fnv1a(text)}`;
}

export function isValidChecksum(checksum) {
  return typeof checksum === 'string' && /^fnv1a:[0-9a-f]{1,8}$/.test(checksum);
}

// Semver karşılaştırma: a > b → 1, a < b → -1, eşit → 0. Geçersiz → null.
export function compareVersions(a, b) {
  const parse = (v) => {
    if (typeof v !== 'string') return null;
    const parts = v.trim().split('.');
    if (parts.length < 1 || parts.length > 3) return null;
    const nums = parts.map((p) => {
      if (!/^\d+$/.test(p)) return null;
      return Number(p);
    });
    if (nums.some((n) => n === null)) return null;
    while (nums.length < 3) nums.push(0);
    return nums;
  };
  const pa = parse(a);
  const pb = parse(b);
  if (!pa || !pb) return null;
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] > pb[i]) return 1;
    if (pa[i] < pb[i]) return -1;
  }
  return 0;
}

// Paket manifesti (içerik manifesti) temel doğrulama.
export function validateManifest(manifest) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object') {
    return { ok: false, errors: ['Manifest nesne değil.'] };
  }
  if (manifest.schemaVersion !== 1) errors.push('schemaVersion 1 olmalı.');
  if (!Array.isArray(manifest.packages)) errors.push('packages dizisi yok.');
  else {
    const seen = new Set();
    for (const pkg of manifest.packages) {
      if (!pkg || typeof pkg !== 'object') {
        errors.push('Paket nesne değil.');
        continue;
      }
      for (const field of ['packageId', 'version', 'packageType', 'examIds', 'minimumAppVersion', 'questionCount', 'mockCount', 'currentInfoCount', 'packageUrl', 'checksum', 'createdAt', 'updatedAt', 'status']) {
        if (!(field in pkg)) errors.push(`Paket ${pkg.packageId || '?'}: '${field}' eksik.`);
      }
      if (pkg.packageId) {
        if (seen.has(pkg.packageId)) errors.push(`Tekrarlanan packageId: ${pkg.packageId}`);
        seen.add(pkg.packageId);
      }
      if (pkg.packageType && !PACKAGE_TYPES.includes(pkg.packageType)) errors.push(`Paket ${pkg.packageId || '?'}: geçersiz packageType '${pkg.packageType}'.`);
      if (pkg.status && !PACKAGE_STATUSES.includes(pkg.status)) errors.push(`Paket ${pkg.packageId || '?'}: geçersiz status '${pkg.status}'.`);
      if (pkg.minimumAppVersion && compareVersions(pkg.minimumAppVersion, '0.0.0') === null) errors.push(`Paket ${pkg.packageId || '?'}: geçersiz minimumAppVersion '${pkg.minimumAppVersion}'.`);
      if (pkg.checksum && !isValidChecksum(pkg.checksum)) errors.push(`Paket ${pkg.packageId || '?'}: geçersiz checksum '${pkg.checksum}'.`);
      if (pkg.packageUrl && !/^https?:\/\//.test(pkg.packageUrl)) errors.push(`Paket ${pkg.packageId || '?'}: packageUrl http(s) ile başlamalı.`);
      for (const n of ['questionCount', 'mockCount', 'currentInfoCount']) {
        if (pkg[n] !== undefined && (!Number.isInteger(pkg[n]) || pkg[n] < 0)) errors.push(`Paket ${pkg.packageId || '?'}: '${n}' negatif olamaz.`);
      }
    }
  }
  return { ok: errors.length === 0, errors };
}

// Uygulama sürümü paketin minimum sürümünü karşılıyor mu?
export function isPackageCompatible(pkg, appVersion) {
  const cmp = compareVersions(appVersion, pkg.minimumAppVersion);
  return cmp !== null && cmp >= 0;
}

// Paket içerik dosyası (packageUrl'den indirilen) doğrulama.
export function validatePackageContent(pkg, content) {
  const errors = [];
  if (!content || typeof content !== 'object') return { ok: false, errors: ['Paket içeriği nesne değil.'] };
  if (content.packageId !== pkg.packageId) errors.push(`packageId uyuşmuyor: ${content.packageId} != ${pkg.packageId}`);
  if (content.version !== pkg.version) errors.push(`version uyuşmuyor: ${content.version} != ${pkg.version}`);
  if (!Array.isArray(content.questions)) errors.push('questions dizisi yok.');
  if (!Array.isArray(content.mocks)) errors.push('mocks dizisi yok.');
  if (!Array.isArray(content.current)) errors.push('current dizisi yok.');

  const questions = content.questions || [];
  const ids = new Set();
  for (const q of questions) {
    if (!q || typeof q !== 'object' || !q.id) {
      errors.push('questions içinde geçersiz soru.');
      continue;
    }
    if (ids.has(q.id)) errors.push(`Paket içinde tekrarlanan soru: ${q.id}`);
    ids.add(q.id);
    if (!Array.isArray(q.options) || q.options.length !== 5) errors.push(`Soru ${q.id}: 5 seçenek gerekiyor.`);
    else if (!q.options.some((o) => o.id === q.correctOptionId)) errors.push(`Soru ${q.id}: correctOptionId seçenekler arasında değil.`);
  }
  if (pkg.questionCount !== undefined && pkg.questionCount !== questions.length) {
    errors.push(`questionCount eşleşmiyor: manifest ${pkg.questionCount}, içerik ${questions.length}`);
  }
  if (pkg.mockCount !== undefined && pkg.mockCount !== (content.mocks || []).length) {
    errors.push(`mockCount eşleşmiyor: manifest ${pkg.mockCount}, içerik ${(content.mocks || []).length}`);
  }
  if (pkg.currentInfoCount !== undefined && pkg.currentInfoCount !== (content.current || []).length) {
    errors.push(`currentInfoCount eşleşmiyor: manifest ${pkg.currentInfoCount}, içerik ${(content.current || []).length}`);
  }
  const mockIds = new Set();
  for (const mock of content.mocks || []) {
    if (!mock || !mock.id) {
      errors.push('mocks içinde geçersiz deneme.');
      continue;
    }
    if (mockIds.has(mock.id)) errors.push(`Paket içinde tekrarlanan deneme: ${mock.id}`);
    mockIds.add(mock.id);
    for (const qid of mock.questionIds || []) {
      if (!ids.has(qid)) errors.push(`Deneme ${mock.id}: soru '${qid}' pakette yok.`);
    }
  }
  const currentIds = new Set((content.current || []).map((c) => c.id));
  for (const c of content.current || []) {
    if (!c.id || !c.factDate || !c.validFrom) errors.push(`Güncel içerik '${c.id || '?'}': tarih alanları eksik.`);
    if (!c.subjectId || c.subjectId !== 'guncel-bilgiler') errors.push(`Güncel içerik '${c.id || '?'}': subjectId 'guncel-bilgiler' olmalı.`);
  }
  for (const q of questions) {
    if (q.subjectId === 'guncel-bilgiler' && !currentIds.has(q.id)) {
      errors.push(`Soru ${q.id}: güncel bilgi sorusu current listesinde değil.`);
    }
  }
  return { ok: errors.length === 0, errors };
}

// Paket içeriği hazırlama: ham metin → JSON + doğrulama + checksum.
// İndirme yarıda kalsa veya içerik bozuk olsa ok:false döner; aktivasyon asla doğrulanmamış içerikle yapılmaz.
export function preparePackage(pkg, rawText) {
  let content;
  try {
    content = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'invalid' };
  }
  const validation = validatePackageContent(pkg, content);
  if (!validation.ok) return { ok: false, error: 'invalid', errors: validation.errors };
  if (pkg.checksum && computeChecksum(rawText) !== pkg.checksum) {
    return { ok: false, error: 'checksum' };
  }
  return { ok: true, content };
}

// Paket kaydı durumu (katalog görünümü için).
export function packageState(pkg, installed, appVersion) {
  if (pkg.status === 'withdrawn' || pkg.status === 'superseded') return 'archived';
  if (!isPackageCompatible(pkg, appVersion)) return 'incompatible';
  if (!installed) return 'available';
  const cmp = compareVersions(pkg.version, installed.version);
  if (cmp === 1) return 'update-available';
  return 'installed';
}

export function packageStateLabel(state) {
  return {
    available: 'Kullanılabilir',
    downloading: 'İndiriliyor',
    installed: 'İndirildi',
    'update-available': 'Güncellenebilir',
    error: 'Hatalı',
    incompatible: 'Uyumsuz',
    archived: 'Arşivlendi',
  }[state] || state;
}

export function packageTypeLabel(type) {
  return {
    core: 'Çekirdek',
    'mock-batch': 'Deneme Paketi',
    'current-pack': 'Güncel Bilgi',
    patch: 'Yama',
  }[type] || type;
}
