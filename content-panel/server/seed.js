// Cep Ders — Panel seed komutu (npm run seed).
// Yerel mod deposunu doldurur: kullanıcılar, sınav tanımları, müfredat,
// onaylı soru bankası (pilot denemeler) ve deneme kayıtları.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LocalRepo } from './local-repo.js';
import { config } from './config.js';
import { buildSeedQuestions, buildSeedMocks } from './seed-data.js';
import { buildContext, validateCurriculum, validateExam, validateQuestion, validateMock } from './validation.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const CONTENT = path.join(REPO_ROOT, 'content');

function loadJsonFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { recursive: true })) {
    if (typeof entry !== 'string') continue;
    const file = path.join(dir, entry);
    try {
      if (!fs.statSync(file).isFile() || !file.toLowerCase().endsWith('.json')) continue;
      out.push(JSON.parse(fs.readFileSync(file, 'utf8')));
    } catch {
      // yok say
    }
  }
  return out;
}

export function seed(repoArg) {
  const repo = repoArg || new LocalRepo().load();

  // Sınav tanımları ve müfredatı repo content/ klasöründen içe aktar.
  const exams = [];
  for (const data of loadJsonFiles(path.join(CONTENT, 'exams'))) {
    for (const exam of Array.isArray(data) ? data : [data]) {
      if (exam && typeof exam === 'object') exams.push(exam);
    }
  }
  const curriculum = { examId: 'kpss-ortaogretim', sections: [], subjects: [] };
  for (const data of loadJsonFiles(path.join(CONTENT, 'curriculum'))) {
    if (data && Array.isArray(data.sections) && Array.isArray(data.subjects)) {
      curriculum.sections.push(...data.sections);
      curriculum.subjects.push(...data.subjects);
    }
  }
  if (exams.length) {
    for (const exam of exams) repo.upsertExam(exam);
  }
  if (curriculum.sections.length || curriculum.subjects.length) {
    repo.setCurriculum(curriculum);
  }

  // Kullanıcılar.
  if (!repo.findUserByEmail('admin@cepders.local')) {
    repo.createUser({ email: 'admin@cepders.local', name: 'Sistem Yöneticisi', role: 'admin', password: 'CepDers-Admin-2026' });
  }
  if (!repo.findUserByEmail('editor@cepders.local')) {
    repo.createUser({ email: 'editor@cepders.local', name: 'İçerik Editörü', role: 'editor', password: 'CepDers-Editor-2026' });
  }
  if (!repo.findUserByEmail('user@cepders.local')) {
    repo.createUser({ email: 'user@cepders.local', name: 'Test Kullanıcısı', role: 'user', password: 'CepDers-User-2026' });
  }

  // Onaylı soru bankası.
  const seeded = buildSeedQuestions();
  const created = [];
  for (const q of seeded) {
    if (!repo.getQuestion(q.id)) {
      repo.createQuestion(q);
      created.push(q);
    }
  }
  const questions = repo.getQuestions();

  // Deneme kayıtları.
  const mocks = buildSeedMocks(questions);
  for (const m of mocks) {
    if (!repo.getMock(m.id)) repo.createMock(m);
  }

  // Güncel bilgi kayıtları (current listesi).
  for (const q of questions) {
    if (q.subjectId === 'guncel-bilgiler' && !repo.getCurrentItem(q.id)) {
      repo.createCurrentInfo(q);
    }
  }

  // Doğrulama: seed edilen her şey kurallara uygun mu?
  const ctx = buildContext(repo);
  const problems = [];
  if (!validateCurriculum(repo.getCurriculum()).ok) problems.push(...validateCurriculum(repo.getCurriculum()).errors);
  for (const exam of repo.getExams()) {
    const v = validateExam(exam, ctx);
    if (!v.ok) problems.push(...v.errors);
  }
  for (const q of repo.getQuestions()) {
    const v = validateQuestion(q, ctx);
    if (!v.ok) problems.push(...v.errors);
  }
  for (const c of repo.getCurrentInfo()) {
    const v = validateQuestion(c, ctx);
    if (!v.ok) problems.push(...v.errors);
  }
  for (const m of repo.getMocks()) {
    const v = validateMock(m, ctx);
    if (!v.ok) problems.push(...v.errors);
  }

  repo.save();
  return {
    repo,
    problems,
    counts: {
      users: repo.getUsers().length,
      exams: repo.getExams().length,
      subjects: repo.getCurriculum().subjects.length,
      questions: repo.getQuestions().length,
      mocks: repo.getMocks().length,
      current: repo.getCurrentInfo().length,
    },
  };
}

// Doğrudan çalıştırma (node server/seed.js).
const directRun = fileURLToPath(import.meta.url) === process.argv[1];
if (directRun) {
  const result = seed();
  if (result.problems.length) {
    console.error(`SEED HATALARI (${result.problems.length}):`);
    for (const p of result.problems) console.error(`  ✗ ${p}`);
    process.exit(1);
  }
  console.log('Seed tamamlandı:');
  for (const [k, v] of Object.entries(result.counts)) console.log(`  ${k}: ${v}`);
  console.log('Kullanıcılar: admin@cepders.local / editor@cepders.local / user@cepders.local');
}
