#!/usr/bin/env node
// Cep Ders — Faz 1 içerik doğrulayıcı
// Saf Node.js (ESM, .mjs); harici bağımlılık yok.
// Kullanım: node scripts/validate-content.mjs  (veya: npm run validate:content)
// Hatalı içerikte çıkış kodu 1, başarılı içerikte 0.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONTENT = path.join(ROOT, 'content');

const errors = [];
const warnings = [];

const EXAM_DIR = path.join(CONTENT, 'exams');
const CURRICULUM_DIR = path.join(CONTENT, 'curriculum');
const QUESTION_DIRS = [path.join(CONTENT, 'questions'), path.join(CONTENT, 'current')];
const MOCK_DIR = path.join(CONTENT, 'mocks');
const PACKAGE_DIR = path.join(CONTENT, 'packages');
const ARCHIVE_DIR = path.join(CONTENT, 'archive');

const QUESTION_STATUSES = new Set(['draft', 'review', 'published', 'archived', 'corrected']);
const MOCK_STATUSES = new Set(['draft', 'review', 'published', 'archived']);
const DIFFICULTIES = new Set(['easy', 'medium', 'hard']);
const CURRENT_STATUSES = new Set(['active', 'expired', 'review', 'fixture']);
const PACKAGE_TYPES = new Set(['core', 'mock-batch', 'current-pack', 'patch']);

const rel = (p) => path.relative(ROOT, p).replace(/\\/g, '/');

function fail(msg) {
  errors.push(msg);
}
function warn(msg) {
  warnings.push(msg);
}

function listJsonFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const entry of fs.readdirSync(dir, { recursive: true })) {
    if (typeof entry !== 'string') continue;
    const file = path.join(dir, entry);
    try {
      if (fs.statSync(file).isFile() && file.toLowerCase().endsWith('.json')) files.push(file);
    } catch {
      // yok say
    }
  }
  return files.sort();
}

// Bir JSON dosyasını okuyup ayrıştırır; başarısızlıkta hata kaydedip null döner.
function loadJson(file) {
  try {
    const raw = fs.readFileSync(file, 'utf8');
    return JSON.parse(raw);
  } catch (e) {
    fail(`JSON okunamıyor: ${rel(file)} — ${e.message}`);
    return null;
  }
}

// Dosya içeriği tek nesne ise diziye çevirir.
function toArray(value) {
  return Array.isArray(value) ? value : value ? [value] : [];
}

const nonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

// Normalizasyon: küçük harf, türkçe i→ı olmadan basit; fazla boşlukları tek boşluğa indirir.
function normalizeText(s) {
  return String(s)
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// ---------------- YÜKLEME ----------------

const exams = [];
const examFiles = listJsonFiles(EXAM_DIR);
for (const file of examFiles) {
  const data = loadJson(file);
  if (data === null) continue;
  for (const exam of toArray(data)) {
    if (isObject(exam)) exams.push({ exam, file });
  }
}

const curriculumFiles = listJsonFiles(CURRICULUM_DIR);
const curriculum = { examId: null, sections: [], subjects: [] };
for (const file of curriculumFiles) {
  const data = loadJson(file);
  if (data === null) continue;
  if (isObject(data) && Array.isArray(data.sections) && Array.isArray(data.subjects)) {
    curriculum.examId = curriculum.examId ?? data.examId ?? null;
    curriculum.sections.push(...data.sections);
    curriculum.subjects.push(...data.subjects);
  }
}

const questions = [];
for (const dir of QUESTION_DIRS) {
  for (const file of listJsonFiles(dir)) {
    const data = loadJson(file);
    if (data === null) continue;
    for (const q of toArray(data)) {
      if (isObject(q) && ('prompt' in q)) questions.push({ q, file });
    }
  }
}

const mocks = [];
for (const file of listJsonFiles(MOCK_DIR)) {
  const data = loadJson(file);
  if (data === null) continue;
  for (const m of toArray(data)) {
    if (isObject(m) && Array.isArray(m.questionIds)) mocks.push({ m, file });
  }
}

const packages = [];
for (const file of listJsonFiles(PACKAGE_DIR)) {
  // Yalnızca şema örneği manifest olarak işlenir; gerçek paketler content/manifest.json üzerinden denetlenir.
  if (!file.endsWith('.example.json')) continue;
  const data = loadJson(file);
  if (data === null) continue;
  for (const p of toArray(data)) {
    if (isObject(p)) packages.push({ p, file });
  }
}

// Arşiv: yalnızca JSON okunabilirlik kontrolü
let archivedFiles = 0;
for (const file of listJsonFiles(ARCHIVE_DIR)) {
  archivedFiles += 1;
  loadJson(file);
}

// ---------------- GENEL: TÜM JSON OKUNABİLİR Mİ ----------------

console.log('Cep Ders içerik doğrulaması');
console.log('============================');
console.log(`  JSON dosyaları: ${examFiles.length + curriculumFiles.length + listJsonFiles(QUESTION_DIRS[0]).length + listJsonFiles(QUESTION_DIRS[1]).length + listJsonFiles(MOCK_DIR).length + listJsonFiles(PACKAGE_DIR).length + archivedFiles} (${examFiles.length} sınav, ${curriculumFiles.length} müfredat, ${listJsonFiles(QUESTION_DIRS[0]).length + listJsonFiles(QUESTION_DIRS[1]).length} soru, ${listJsonFiles(MOCK_DIR).length} deneme, ${listJsonFiles(PACKAGE_DIR).length} paket, ${archivedFiles} arşiv)`);

// ---------------- SORU KİMLİKLERİ ----------------

const questionIds = new Map();
for (const { q, file } of questions) {
  if (!nonEmptyString(q.id)) {
    fail(`${rel(file)}: soruda 'id' boş.`);
    continue;
  }
  if (questionIds.has(q.id)) fail(`Tekrarlanan soru kimliği: ${q.id} (${rel(file)} ile ${rel(questionIds.get(q.id))}).`);
  else questionIds.set(q.id, file);
}

// ---------------- MÜFREDAT ----------------

const sectionMap = new Map();
const sectionIds = new Set();
for (const section of curriculum.sections) {
  if (!nonEmptyString(section.id)) {
    fail(`Müfredat: 'id' içermeyen bölüm.`);
    continue;
  }
  if (sectionIds.has(section.id)) fail(`Tekrarlanan bölüm kimliği: ${section.id}`);
  sectionIds.add(section.id);
  sectionMap.set(section.id, section);
}

const subjectMap = new Map();
const subjectIds = new Set();
const topicIds = new Set();
for (const subject of curriculum.subjects) {
  if (!nonEmptyString(subject.id)) {
    fail(`Müfredat: 'id' içermeyen ders.`);
    continue;
  }
  if (subjectIds.has(subject.id)) fail(`Tekrarlanan ders kimliği: ${subject.id}`);
  subjectIds.add(subject.id);
  subjectMap.set(subject.id, subject);
  if (!nonEmptyString(subject.name)) fail(`Ders '${subject.id}': 'name' boş.`);
  if (!sectionIds.has(subject.sectionId)) fail(`Ders '${subject.id}': geçersiz sectionId '${subject.sectionId}'.`);
  if (!Array.isArray(subject.topics)) fail(`Ders '${subject.id}': 'topics' dizisi yok.`);
  const seenInSubject = new Set();
  for (const topic of subject.topics ?? []) {
    if (!isObject(topic) || !nonEmptyString(topic.id)) {
      fail(`Ders '${subject.id}': 'id' içermeyen konu.`);
      continue;
    }
    if (seenInSubject.has(topic.id)) fail(`Ders '${subject.id}' içinde tekrarlanan konu kimliği: ${topic.id}`);
    seenInSubject.add(topic.id);
    if (topicIds.has(topic.id)) fail(`Tekrarlanan konu kimliği: ${topic.id}`);
    topicIds.add(topic.id);
    if (!nonEmptyString(topic.name)) fail(`Konu '${topic.id}': 'name' boş.`);
  }
}

// Bölüm ↔ ders çapraz kontrolü
for (const section of curriculum.sections) {
  for (const sid of section.subjectIds ?? []) {
    if (!subjectIds.has(sid)) fail(`Bölüm '${section.id}': bilinmeyen ders referansı '${sid}'.`);
    else if (subjectMap.get(sid).sectionId !== section.id) {
      fail(`Ders '${sid}' bölümü (${subjectMap.get(sid).sectionId}) kendi bölümüyle eşleşmiyor.`);
    }
  }
  for (const subject of curriculum.subjects) {
    if (subject.sectionId === section.id && !(section.subjectIds ?? []).includes(subject.id)) {
      fail(`Ders '${subject.id}' bölümü '${section.id}' olarak işaretli ama bölümün subjectIds listesinde yok.`);
    }
  }
}

// ---------------- SINAV TANIMLARI ----------------

const examMap = new Map();
for (const { exam, file } of exams) {
  const required = ['id', 'title', 'examType', 'cycle', 'structureVersion', 'baselineSource', 'durationMinutes', 'totalQuestionCount', 'sections', 'subjects', 'scoring', 'verifyOnNewGuide'];
  for (const field of required) {
    if (!(field in exam)) fail(`Sınav ${rel(file)}: zorunlu alan '${field}' eksik.`);
  }
  if (!nonEmptyString(exam.id)) continue;
  if (examMap.has(exam.id)) fail(`Tekrarlanan sınav kimliği: ${exam.id}`);
  examMap.set(exam.id, exam);

  const total = exam.totalQuestionCount;
  if (!Number.isInteger(total)) fail(`Sınav '${exam.id}': totalQuestionCount tam sayı değil.`);
  const sectionSum = (exam.sections ?? []).reduce((sum, s) => sum + (s.questionCount ?? 0), 0);
  const subjectSum = (exam.subjects ?? []).reduce((sum, s) => sum + (s.questionCount ?? 0), 0);
  if (exam.sections && sectionSum !== total) {
    fail(`Sınav '${exam.id}': bölüm soru toplamı (${sectionSum}) totalQuestionCount (${total}) ile eşleşmiyor.`);
  }
  if (exam.subjects && subjectSum !== total) {
    fail(`Sınav '${exam.id}': ders soru toplamı (${subjectSum}) totalQuestionCount (${total}) ile eşleşmiyor.`);
  }
  const examSubjectIds = new Set();
  for (const s of exam.subjects ?? []) {
    if (!nonEmptyString(s.id)) continue;
    examSubjectIds.add(s.id);
    const section = (exam.sections ?? []).find((x) => x.id === s.sectionId);
    if (section) {
      const members = (section.subjectIds ?? []);
      const memberSum = members.reduce((sum, id) => sum + ((exam.subjects ?? []).find((x) => x.id === id)?.questionCount ?? 0), 0);
      if (members.length && memberSum !== section.questionCount) {
        fail(`Sınav '${exam.id}': '${section.id}' bölümünün ders toplamı (${memberSum}) bölüm soru sayısıyla (${section.questionCount}) eşleşmiyor.`);
      }
    }
  }
  for (const section of exam.sections ?? []) {
    for (const sid of section.subjectIds ?? []) {
      if (!examSubjectIds.has(sid)) fail(`Sınav '${exam.id}': bölüm '${section.id}' bilinmeyen ders referansı '${sid}'.`);
    }
  }
  if (curriculum.subjects.length) {
    for (const s of exam.subjects ?? []) {
      if (!subjectIds.has(s.id)) fail(`Sınav '${exam.id}': ders '${s.id}' müfredat ağacında yok.`);
    }
  }
}

// ---------------- SORULAR ----------------

for (const { q, file } of questions) {
  const where = `Soru '${q.id}' (${rel(file)})`;

  const required = ['id', 'version', 'examId', 'sectionId', 'subjectId', 'topicId', 'type', 'prompt', 'options', 'correctOptionId', 'explanation', 'difficulty', 'status', 'createdAt', 'updatedAt'];
  for (const field of required) {
    if (!(field in q)) fail(`${where}: zorunlu alan '${field}' eksik.`);
  }

  if (!nonEmptyString(q.prompt)) fail(`${where}: 'prompt' boş.`);
  if (!nonEmptyString(q.explanation)) fail(`${where}: 'explanation' boş.`);

  if (!Array.isArray(q.options)) {
    fail(`${where}: 'options' dizisi değil.`);
  } else {
    if (q.options.length !== 5) fail(`${where}: ${q.options.length} seçenek var, 5 olmalı.`);
    const seenIds = new Set();
    const seenTexts = new Set();
    for (const opt of q.options) {
      if (!isObject(opt)) {
        fail(`${where}: seçenek nesne değil.`);
        continue;
      }
      if (!nonEmptyString(opt.id)) fail(`${where}: 'id' içermeyen seçenek.`);
      else if (seenIds.has(opt.id)) fail(`${where}: tekrarlanan seçenek kimliği '${opt.id}'.`);
      else seenIds.add(opt.id);
      if (!nonEmptyString(opt.text)) fail(`${where}: boş seçenek metni.`);
      else {
        const n = normalizeText(opt.text);
        if (seenTexts.has(n)) fail(`${where}: tekrarlanan seçenek metni.`);
        seenTexts.add(n);
      }
    }
    if (!seenIds.has(q.correctOptionId)) fail(`${where}: correctOptionId '${q.correctOptionId}' seçenekler arasında değil.`);
  }

  if (q.difficulty && !DIFFICULTIES.has(q.difficulty)) fail(`${where}: geçersiz difficulty '${q.difficulty}'.`);
  if (q.status && !QUESTION_STATUSES.has(q.status)) fail(`${where}: geçersiz status '${q.status}'.`);

  const subject = subjectMap.get(q.subjectId);
  if (!subject) {
    fail(`${where}: bilinmeyen subjectId '${q.subjectId}'.`);
  } else {
    if (!(q.topicId in (subject.topics ?? []).reduce((m, t) => (m[t.id] = 1, m), {}))) {
      fail(`${where}: topicId '${q.topicId}' ders '${q.subjectId}' içinde yok.`);
    }
    if (q.sectionId !== subject.sectionId) fail(`${where}: sectionId '${q.sectionId}' dersin bölümü '${subject.sectionId}' ile eşleşmiyor.`);
  }
  if (q.examId && !examMap.has(q.examId)) fail(`${where}: bilinmeyen examId '${q.examId}'.`);

  if (q.status === 'published') {
    const src = q.source;
    if (!isObject(src) || !nonEmptyString(src.institution)) fail(`${where}: yayınlanmış soruda 'source.institution' zorunlu.`);
    else if (!nonEmptyString(src.accessedAt) && !nonEmptyString(src.publishedAt)) fail(`${where}: yayınlanmış soruda 'source' tarih alanı (accessedAt/publishedAt) eksik.`);
  }

  if (q.subjectId === 'guncel-bilgiler') {
    for (const field of ['factDate', 'validFrom', 'validUntil', 'reviewBy', 'currentStatus']) {
      if (!(field in q)) fail(`${where}: güncel bilgi sorusunda zorunlu alan '${field}' eksik.`);
    }
    if (!nonEmptyString(q.factDate)) fail(`${where}: 'factDate' boş.`);
    if (!nonEmptyString(q.validFrom)) fail(`${where}: 'validFrom' boş.`);
    if (q.currentStatus && !CURRENT_STATUSES.has(q.currentStatus)) fail(`${where}: geçersiz currentStatus '${q.currentStatus}'.`);
  }
}

// Tekrarlanan soru metinleri
const promptSeen = new Map();
for (const { q, file } of questions) {
  const n = normalizeText(q.prompt ?? '');
  if (!n) continue;
  if (promptSeen.has(n)) fail(`Aynı soru metni tekrarlanıyor: '${q.prompt}' (${rel(file)} ile ${rel(promptSeen.get(n))}).`);
  else promptSeen.set(n, file);
}

// ---------------- DENEMELER ----------------

for (const { m, file } of mocks) {
  const where = `Deneme '${m.id}' (${rel(file)})`;
  const required = ['id', 'examId', 'type', 'title', 'sequence', 'questionIds', 'durationMinutes', 'blueprintVersion', 'contentVersion', 'difficultyProfile', 'status', 'publishedAt', 'updatedAt'];
  for (const field of required) {
    if (!(field in m)) fail(`${where}: zorunlu alan '${field}' eksik.`);
  }
  if (!nonEmptyString(m.id)) continue;
  if (m.examId && !examMap.has(m.examId)) fail(`${where}: bilinmeyen examId '${m.examId}'.`);
  if (m.status && !MOCK_STATUSES.has(m.status)) fail(`${where}: geçersiz status '${m.status}'.`);
  if (m.blueprintVersion && examMap.has(m.examId) && m.blueprintVersion !== examMap.get(m.examId).structureVersion) {
    warn(`${where}: blueprintVersion '${m.blueprintVersion}' sınavın structureVersion değeri '${examMap.get(m.examId).structureVersion}' ile uyuşmuyor.`);
  }
  if (Array.isArray(m.questionIds)) {
    const seen = new Set();
    for (const qid of m.questionIds) {
      if (!questionIds.has(qid)) fail(`${where}: bilinmeyen soru referansı '${qid}'.`);
      else if (seen.has(qid)) fail(`${where}: tekrarlanan soru referansı '${qid}'.`);
      seen.add(qid);
    }
  }
  if (isObject(m.difficultyProfile)) {
    const values = ['easy', 'medium', 'hard'].map((k) => m.difficultyProfile[k]);
    if (values.some((v) => typeof v !== 'number')) fail(`${where}: difficultyProfile easy/medium/hard sayı olmalı.`);
    else if (Math.abs(values.reduce((a, b) => a + b, 0) - 1) > 0.001) fail(`${where}: difficultyProfile oranları 1'e toplanmıyor.`);
  }
}

// ---------------- PAKETLER ----------------

for (const { p, file } of packages) {
  const required = ['packageId', 'packageType', 'version', 'examIds', 'minimumAppVersion', 'questionCount', 'mockCount', 'currentInfoCount', 'createdAt', 'updatedAt', 'status', 'checksum'];
  for (const field of required) {
    if (!(field in p)) fail(`Paket ${rel(file)}: zorunlu alan '${field}' eksik.`);
  }
  if (p.packageType && !PACKAGE_TYPES.has(p.packageType)) fail(`Paket ${rel(file)}: geçersiz packageType '${p.packageType}'.`);
  for (const eid of p.examIds ?? []) {
    if (!examMap.has(eid)) fail(`Paket ${rel(file)}: bilinmeyen examId '${eid}'.`);
  }
}

// ---------------- PAKETLER (Faz 5: içerik manifesti + paket içerik dosyaları) ----------------

import { validateManifest as validateManifestCore, validatePackageContent as validatePackageContentCore, isPackageCompatible } from '../src/packages.js';

const CONTENT_MANIFEST_FILE = path.join(CONTENT, 'manifest.json');
let contentManifest = null;
if (fs.existsSync(CONTENT_MANIFEST_FILE)) {
  contentManifest = loadJson(CONTENT_MANIFEST_FILE);
  if (contentManifest !== null) {
    const res = validateManifestCore(contentManifest);
    for (const e of res.errors) fail(`İçerik manifesti (${rel(CONTENT_MANIFEST_FILE)}): ${e}`);
    const seenQuestions = new Map();
    for (const p of contentManifest.packages || []) {
      const pkgFile = path.join(PACKAGE_DIR, `${p.packageId}.v${p.version}.json`);
      if (!fs.existsSync(pkgFile)) {
        fail(`İçerik manifesti: paket içerik dosyası yok: ${rel(pkgFile)}`);
        continue;
      }
      const content = loadJson(pkgFile);
      if (content === null) continue;
      const res2 = validatePackageContentCore(p, content);
      for (const e of res2.errors) fail(`Paket ${p.packageId} (${rel(pkgFile)}): ${e}`);
      for (const q of content.questions || []) {
        if (seenQuestions.has(q.id)) fail(`Aynı soru birden fazla pakette: '${q.id}' (${seenQuestions.get(q.id)} ve ${rel(pkgFile)}).`);
        seenQuestions.set(q.id, rel(pkgFile));
        if (q.status === 'archived') fail(`Paket ${p.packageId}: arşivlenmiş soru aktif pakette görünüyor: '${q.id}'.`);
        if (q.status === 'published' && (!q.source || !nonEmptyString(q.source.institution))) fail(`Paket ${p.packageId}: yayınlanmış soruda kaynak yok: '${q.id}'.`);
        if (q.subjectId === 'guncel-bilgiler' && !(q.factDate && q.validFrom)) fail(`Paket ${p.packageId}: güncel soruda tarih alanları eksik: '${q.id}'.`);
        if (!subjectIds.has(q.subjectId)) fail(`Paket ${p.packageId}: bilinmeyen subjectId '${q.subjectId}' ('${q.id}').`);
      }
      for (const m of content.mocks || []) {
        for (const qid of m.questionIds || []) {
          if (!seenQuestions.has(qid)) fail(`Paket ${p.packageId}: deneme '${m.id}' soru '${qid}' pakette yok.`);
        }
      }
      // Uygulama sürümü uyumu (package.json'dan)
      const appVersion = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version || '0.0.0';
      if (!isPackageCompatible(p, appVersion)) {
        fail(`Paket ${p.packageId}: minimumAppVersion '${p.minimumAppVersion}' uygulama sürümü '${appVersion}' ile uyumsuz.`);
      }
    }
  }
} else {
  warn(`İçerik manifesti bulunamadı: ${rel(CONTENT_MANIFEST_FILE)} (yalnızca uyarı).`);
}

// ---------------- SONUÇ ----------------

const topicCount = topicIds.size;
const subjectCount = subjectIds.size;

console.log(`\nÖzet: ${examMap.size} sınav, ${subjectCount} ders, ${topicCount} konu, ${questionIds.size} soru, ${mocks.length} deneme, ${packages.length} paket manifest, ${contentManifest ? (contentManifest.packages || []).length : 0} içerik paketi, ${archivedFiles} arşiv dosyası.`);

if (warnings.length) {
  console.log(`\nUyarılar (${warnings.length}):`);
  for (const w of warnings) console.log(`  ⚠ ${w}`);
}

if (errors.length) {
  console.log(`\nHatalar (${errors.length}):`);
  for (const e of errors) console.log(`  ✗ ${e}`);
  console.log('\nİçerik GEÇERSİZ. Doğrulama başarısız.');
  process.exit(1);
}

console.log(`\nHata: 0  Uyarı: ${warnings.length}`);
console.log('İçerik GEÇERLİ.');
process.exit(0);
