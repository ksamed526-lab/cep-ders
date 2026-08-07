// Cep Ders — Yayın hattı: sürüm artırma, paket içeriği oluşturma, checksum,
// manifest güncelleme ve paket yazma. Yerel modda data/published/ altına yazar;
// Supabase modunda Storage yüklemesi supabase-repo tarafından yapılır.
import fs from 'node:fs';
import path from 'node:path';
import AdmZip from 'adm-zip';
import { config } from './config.js';
import {
  computeChecksum,
  compareVersions,
  validateManifest,
  validatePackageContent,
  validateQuestion,
  validateMock,
} from './validation.js';

const DEFAULT_BASE_URL = 'https://raw.githubusercontent.com/ksamed526-lab/cep-ders/main/content/packages';

export function basePackageUrl() {
  return (process.env.CONTENT_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, '');
}

// Aynı packageId için mevcut paketlerden bir sonraki sürümü üretir (minor + 1).
export function nextVersion(packs, packageId) {
  const versions = packs
    .filter((p) => p.packageId === packageId)
    .map((p) => p.version)
    .filter(Boolean);
  let highest = [0, 0, 0];
  for (const v of versions) {
    const parsed = compareVersions(v, '0.0.0');
    if (parsed === null) continue;
    const parts = v.split('.').map(Number);
    while (parts.length < 3) parts.push(0);
    let greater = false;
    for (let i = 0; i < 3; i += 1) {
      if (parts[i] > highest[i]) {
        greater = true;
        break;
      }
      if (parts[i] < highest[i]) break;
    }
    if (greater) highest = parts;
  }
  return `${highest[0]}.${highest[1] + 1}.0`;
}

function currentRef(c) {
  return {
    id: c.id,
    subjectId: c.subjectId,
    factDate: c.factDate,
    validFrom: c.validFrom,
    validUntil: c.validUntil ?? null,
    reviewBy: c.reviewBy ?? null,
    currentStatus: c.currentStatus,
    period: c.period ?? null,
  };
}

function buildPackageContent({ packageId, version, examIds, questions, mocks, current }) {
  return {
    packageId,
    version,
    examIds,
    questions,
    mocks,
    current: (current || []).map(currentRef),
  };
}

function buildManifestEntry({ pack, packageUrl, bundleJson, sizeBytes }) {
  const qCount = (pack.questions || []).length;
  const mCount = (pack.mocks || []).length;
  const cCount = (pack.current || []).length;
  const today = new Date().toISOString().slice(0, 10);
  return {
    packageId: pack.packageId,
    version: pack.version,
    packageType: pack.packageType,
    examIds: pack.examIds,
    minimumAppVersion: pack.minimumAppVersion,
    questionCount: qCount,
    mockCount: mCount,
    currentInfoCount: cCount,
    packageUrl,
    checksum: computeChecksum(bundleJson),
    sizeBytes: sizeBytes ?? 0,
    period: pack.period ?? null,
    releaseNotes: pack.releaseNotes ?? null,
    createdAt: pack.createdAt ?? today,
    updatedAt: today,
    status: 'published',
  };
}

// Yayın adayı içeriği toplar ve doğrular. Hata listesi boş değilse yayın durur.
export function collectAndValidateRelease(repo, options) {
  const errors = [];
  const context = repo.ctx;
  const { questionIds = [], mockIds = [], currentIds = [], packageType } = options;

  const questions = [];
  for (const id of questionIds) {
    const q = repo.getQuestion(id);
    if (!q) {
      errors.push(`Soru bulunamadı: '${id}'.`);
      continue;
    }
    if (q.status !== 'published') errors.push(`Yayınlanabilir pakette '${q.status}' durumunda soru olamaz: '${id}'.`);
    const vq = validateQuestion(q, context);
    if (!vq.ok) errors.push(...vq.errors);
    else questions.push(q);
  }

  const mocks = [];
  for (const id of mockIds) {
    const m = repo.getMock(id);
    if (!m) {
      errors.push(`Deneme bulunamadı: '${id}'.`);
      continue;
    }
    const vm = validateMock(m, context);
    if (!vm.ok) errors.push(...vm.errors);
    else mocks.push(m);
  }

  // Seçilen denemelerin referans verdiği sorular pakete otomatik eklenir.
  const questionById = new Map(questions.map((q) => [q.id, q]));
  const referencedIds = new Set();
  for (const m of mocks) {
    for (const qid of m.questionIds || []) referencedIds.add(qid);
  }
  for (const qid of referencedIds) {
    if (questionById.has(qid)) continue;
    const q = repo.getQuestion(qid);
    if (!q) {
      errors.push(`Deneme '${qid}' referansı soru bulunamadı.`);
      continue;
    }
    if (q.status !== 'published') errors.push(`Yayınlanabilir pakette '${q.status}' durumunda soru olamaz: '${qid}'.`);
    const vq = validateQuestion(q, context);
    if (!vq.ok) errors.push(...vq.errors);
    else {
      questions.push(q);
      questionById.set(qid, q);
    }
  }

  const current = [];
  for (const id of currentIds) {
    const c = repo.getCurrentItem(id);
    if (!c) {
      errors.push(`Güncel bilgi bulunamadı: '${id}'.`);
      continue;
    }
    const vc = validateQuestion(c, context);
    if (!vc.ok) errors.push(...vc.errors);
    else current.push(c);
  }

  // Pakete giren güncel bilgi soruları için current referanslarını otomatik ekle.
  const currentIdSet = new Set(current.map((c) => c.id));
  for (const q of questions) {
    if (q.subjectId !== 'guncel-bilgiler' || currentIdSet.has(q.id)) continue;
    const c = repo.getCurrentItem(q.id);
    if (!c) {
      errors.push(`Güncel bilgi sorusu '${q.id}' için current kaydı bulunamadı.`);
      continue;
    }
    const vc = validateQuestion(c, context);
    if (!vc.ok) errors.push(...vc.errors);
    else current.push(c);
  }

  if (packageType && !['core', 'mock-batch', 'current-pack', 'patch'].includes(packageType)) {
    errors.push(`Geçersiz packageType '${packageType}'.`);
  }
  return { ok: errors.length === 0, errors, questions, mocks, current };
}

// Yayını gerçekleştirir: doğrula → paketle → checksum → manifest → dosyaya yaz.
export function performPublish(repo, options, user) {
  const collected = collectAndValidateRelease(repo, options);
  if (!collected.ok) {
    return { ok: false, status: 422, errors: collected.errors };
  }
  if (!options.examIds || options.examIds.length === 0) {
    return { ok: false, status: 422, errors: ['examIds zorunlu.'] };
  }
  const { questions, mocks, current } = collected;
  if (questions.length === 0 && mocks.length === 0 && current.length === 0) {
    return { ok: false, status: 422, errors: ['Yayınlanacak içerik yok.'] };
  }

  const packageId = options.packageId || (options.packageType === 'current-pack' ? 'current-kpss-ortaogretim' : `core-kpss-ortaogretim`);
  const version = options.version || nextVersion(repo.getPacks(), packageId);
  const minimumAppVersion = options.minimumAppVersion || '0.2.0';
  const examIds = options.examIds;
  const packageType = options.packageType || (mocks.length ? 'mock-batch' : 'core');

  const content = buildPackageContent({ packageId, version, examIds, questions, mocks, current });
  const bundleJson = JSON.stringify(content, null, 2);

  const manifestEntry = buildManifestEntry({
    pack: {
      packageId,
      version,
      packageType,
      examIds,
      minimumAppVersion,
      period: options.period ?? null,
      releaseNotes: options.releaseNotes ?? null,
      createdAt: new Date().toISOString().slice(0, 10),
      questions,
      mocks,
      current,
    },
    packageUrl: `${basePackageUrl()}/${packageId}.v${version}.json`,
    bundleJson,
    sizeBytes: Buffer.byteLength(bundleJson, 'utf8'),
  });

  const pkgValidation = validateManifest({ schemaVersion: 1, appVersion: '0.2.0', packages: [manifestEntry] });
  if (!pkgValidation.ok) {
    return { ok: false, status: 422, errors: pkgValidation.errors.map((e) => `Manifest: ${e}`) };
  }
  const contentValidation = validatePackageContent(manifestEntry, content);
  if (!contentValidation.ok) {
    return { ok: false, status: 422, errors: contentValidation.errors.map((e) => `Paket içeriği: ${e}`) };
  }

  const existing = repo.getPack(packageId);
  if (existing) {
    const cmp = compareVersions(version, existing.version);
    if (cmp !== null && cmp <= 0) {
      return { ok: false, status: 409, errors: [`'${packageId}' için sürüm '${version}' zaten yayınlanmış veya daha yüksek ('${existing.version}').`] };
    }
    repo.updatePack(packageId, { status: 'superseded', updatedAt: new Date().toISOString().slice(0, 10) });
  }
  repo.addPack(manifestEntry);

  // Dosya yazımı (yerel mod).
  const bundleFile = path.join(config.paths.publishedDir, `${packageId}.v${version}.json`);
  fs.writeFileSync(bundleFile, bundleJson, 'utf8');
  const manifestFile = path.join(config.paths.publishedDir, 'content-manifest.json');
  const updated = {
    schemaVersion: 1,
    appVersion: '0.2.0',
    note: 'İçerik Yönetim Paneli tarafından üretilen manifest — Faz 5 formatıyla uyumludur.',
    packages: repo.getPacks().filter((p) => p.status !== 'superseded').map((p) => ({ ...p })),
  };
  fs.writeFileSync(manifestFile, JSON.stringify(updated, null, 2), 'utf8');

  const zip = new AdmZip();
  zip.addFile(`${packageId}.v${version}.json`, Buffer.from(bundleJson, 'utf8'));
  zip.addFile('content-manifest.json', Buffer.from(JSON.stringify(updated, null, 2), 'utf8'));
  const zipFile = path.join(config.paths.bundlesDir, `content_v${version}.zip`);
  fs.writeFileSync(zipFile, zip.toBuffer());

  repo.addAuditEntry({
    action: 'publish',
    actorId: user?.id ?? null,
    actorEmail: user?.email ?? null,
    detail: `${packageId} v${version} yayınlandı (${questions.length} soru, ${mocks.length} deneme, ${current.length} güncel bilgi).`,
  });

  return {
    ok: true,
    release: { packageId, version, questionCount: questions.length, mockCount: mocks.length, currentInfoCount: current.length },
    bundleFile,
    manifestFile,
    zipFile,
  };
}

export function loadPublishedManifest() {
  const file = path.join(config.paths.publishedDir, 'content-manifest.json');
  if (fs.existsSync(file)) {
    try {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      // yok say
    }
  }
  return null;
}
