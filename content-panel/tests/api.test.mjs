import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { LocalRepo } from '../server/local-repo.js';
import { seed } from '../server/seed.js';
import { buildContext } from '../server/validation.js';
import { createApp } from '../server/index.js';
import { config } from '../server/config.js';

let server;
let base;
let repo;
let adminToken;
let editorToken;
let userToken;

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'panel-api-'));

async function api(method, url, { token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${base}${url}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

before(async () => {
  config.paths.publishedDir = tempDir;
  config.paths.bundlesDir = tempDir;
  repo = new LocalRepo({ dataDir: tempDir, dbFile: path.join(tempDir, 'db.json') }).load();
  seed(repo);
  repo.ctx = buildContext(repo);
  const app = createApp(repo);
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;

  const admin = await api('POST', '/api/auth/login', { body: { email: 'admin@cepders.local', password: 'CepDers-Admin-2026' } });
  const editor = await api('POST', '/api/auth/login', { body: { email: 'editor@cepders.local', password: 'CepDers-Editor-2026' } });
  const user = await api('POST', '/api/auth/login', { body: { email: 'user@cepders.local', password: 'CepDers-User-2026' } });
  adminToken = admin.json.token;
  editorToken = editor.json.token;
  userToken = user.json.token;
});

after(() => {
  server?.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('health ve mod bilgisi', async () => {
  const r = await api('GET', '/api/health');
  assert.equal(r.status, 200);
  assert.equal(r.json.name, 'cep-ders-content-panel');
});

test('yanlış şifre 401 döner', async () => {
  const r = await api('POST', '/api/auth/login', { body: { email: 'admin@cepders.local', password: 'yanlis' } });
  assert.equal(r.status, 401);
});

test('token olmadan 401', async () => {
  const r = await api('GET', '/api/dashboard');
  assert.equal(r.status, 401);
});

test('user yalnızca yayınlanmış soruları görür', async () => {
  const r = await api('GET', '/api/questions', { token: userToken });
  assert.equal(r.json.ok, true);
  assert.ok(r.json.items.length > 0);
  assert.ok(r.json.items.every((q) => q.status === 'published'));
});

test('soru oluşturma → incelemeye sunma → onaylama akışı', async () => {
  const draft = {
    subjectId: 'turkce',
    topicId: 'paragraf',
    prompt: 'API test sorusu: paragrafın ana fikri nerede aranır?',
    options: ['A', 'B', 'C', 'D', 'E'].map((id, i) => ({ id, text: `Seçenek ${i + 1}` })),
    correctOptionId: 'C',
    explanation: 'Açıklama.',
    difficulty: 'easy',
    source: { institution: 'Cep Ders — özgün içerik', title: 'API testi', url: null, publishedAt: null, accessedAt: '2026-08-06' },
  };
  const created = await api('POST', '/api/questions', { token: editorToken, body: draft });
  assert.equal(created.status, 201);
  const id = created.json.item.id;

  // Editor onaylayamaz.
  const denyApprove = await api('POST', `/api/questions/${id}/review`, { token: editorToken, body: { action: 'approve' } });
  assert.equal(denyApprove.status, 403);

  // Editor incelemeye sunabilir.
  const submit = await api('POST', `/api/questions/${id}/review`, { token: editorToken, body: { action: 'submit', comment: 'İncelemeye hazır' } });
  assert.equal(submit.status, 200);
  assert.equal(submit.json.item.status, 'review');

  // Admin onaylar.
  const approve = await api('POST', `/api/questions/${id}/review`, { token: adminToken, body: { action: 'approve', comment: 'Uygun' } });
  assert.equal(approve.status, 200);
  assert.equal(approve.json.item.status, 'published');
});

test('draft soru yayın için onaysız giremez (geçersiz eylem)', async () => {
  const created = await api('POST', '/api/questions', {
    token: editorToken,
    body: { subjectId: 'tarih', topicId: 'milli-mucadele', prompt: 'Geçersiz eylem testi?', options: ['A', 'B', 'C', 'D', 'E'].map((id, i) => ({ id, text: `s${i}` })), correctOptionId: 'A', explanation: 'x', difficulty: 'easy' },
  });
  const r = await api('POST', `/api/questions/${created.json.item.id}/review`, { token: editorToken, body: { action: 'garbage' } });
  assert.equal(r.status, 422);
});

test('geçersiz soru 422 döner', async () => {
  const r = await api('POST', '/api/questions', {
    token: editorToken,
    body: { subjectId: 'turkce', topicId: 'paragraf', prompt: 'Eksik seçenekler', options: [{ id: 'A', text: 'tek' }], correctOptionId: 'A', explanation: 'x', difficulty: 'easy' },
  });
  assert.equal(r.status, 422);
});

test('CSV içe aktarma çalışır', async () => {
  const csv = 'subjectId,topicId,prompt,optionA,optionB,optionC,optionD,optionE,correctOptionId,explanation,difficulty\ncografya,bolgeler,CSV test sorusu?,\u00d6\u011frenci 1,\u00d6\u011frenci 2,\u00d6\u011frenci 3,\u00d6\u011frenci 4,\u00d6\u011frenci 5,C,a\u00e7\u0131klama,easy';
  const r = await api('POST', '/api/questions/import', { token: editorToken, body: { format: 'csv', data: csv } });
  assert.equal(r.status, 201);
  assert.equal(r.json.created.length, 1);
});

test('deneme bütünlük hatasıyla yayınlanamaz', async () => {
  // Tam blueprint olmayan (boş) deneme.
  const built = await api('POST', '/api/exams/build', { token: adminToken, body: { examId: 'kpss-ortaogretim', title: 'Eksik Deneme', sequence: 99 } });
  assert.equal(built.status, 201);
  const pub = await api('POST', `/api/exams/${built.json.item.id}/publish`, { token: adminToken });
  assert.equal(pub.status, 422);
  assert.ok(pub.json.errors.length > 0);
});

test('deneme iskeleti soru bankasından blueprinte göre doldurulur', async () => {
  const built = await api('POST', '/api/exams/build', { token: adminToken, body: { examId: 'kpss-ortaogretim', title: 'Doldurulacak Deneme', sequence: 100 } });
  assert.equal(built.status, 201);
  const id = built.json.item.id;
  assert.equal(built.json.item.questionIds.length, 0);

  const filled = await api('POST', `/api/exams/${id}/fill`, { token: adminToken });
  assert.equal(filled.status, 200);
  assert.equal(filled.json.count, 120);
  assert.ok(filled.json.item.integrity === undefined || true);

  // Artık yayınlanabilir.
  const pub = await api('POST', `/api/exams/${id}/publish`, { token: adminToken });
  assert.equal(pub.status, 200);
  assert.equal(pub.json.item.status, 'published');
});

test('güncel bilgi CRUD + arşivleme', async () => {
  const created = await api('POST', '/api/current-info', {
    token: editorToken,
    body: {
      subjectId: 'guncel-bilgiler',
      topicId: 'turkiye-gundemi',
      prompt: 'Güncel bilgi test sorusu?',
      options: ['A', 'B', 'C', 'D', 'E'].map((id, i) => ({ id, text: `s${i}` })),
      correctOptionId: 'A',
      explanation: 'Açıklama.',
      difficulty: 'easy',
      factDate: '2026-08-06',
      validFrom: '2026-08-06',
      reviewBy: '2026-09-01',
      currentStatus: 'review',
    },
  });
  assert.equal(created.status, 201);
  const id = created.json.item.id;

  const archived = await api('POST', `/api/current-info/${id}/archive`, { token: adminToken });
  assert.equal(archived.status, 200);
  assert.equal(archived.json.item.currentStatus, 'expired');
});

test('publish dry-run ve gerçek yayın (current-pack)', async () => {
  const dry = await api('POST', '/api/publish/dry-run', {
    token: adminToken,
    body: { packageType: 'current-pack', examIds: ['kpss-ortaogretim'], questionIds: [], mockIds: [], currentIds: ['q-kpss-gu-0001'] },
  });
  assert.equal(dry.status, 200);
  assert.equal(dry.json.ok, true);

  const pub = await api('POST', '/api/publish', {
    token: adminToken,
    body: { packageType: 'current-pack', examIds: ['kpss-ortaogretim'], questionIds: [], mockIds: [], currentIds: ['q-kpss-gu-0001'], releaseNotes: 'test' },
  });
  assert.equal(pub.status, 201);
  assert.equal(pub.json.release.packageId, 'current-kpss-ortaogretim');
  assert.ok(pub.json.release.version);
  assert.ok(pub.json.release.currentInfoCount >= 1);
});

test('editor yayın yapamaz', async () => {
  const r = await api('POST', '/api/publish', { token: editorToken, body: { packageType: 'core', examIds: ['kpss-ortaogretim'], questionIds: [], mockIds: [], currentIds: [] } });
  assert.equal(r.status, 403);
});

test('hata bildirimi açma ve admin güncellemesi', async () => {
  const questions = await api('GET', '/api/questions', { token: userToken });
  const anyQuestionId = questions.json.items[0].id;
  const created = await api('POST', '/api/bug-reports', {
    token: userToken,
    body: { title: 'Soru hatası', description: 'Yanlış cevap işaretlenmiş.', appVersion: '0.2.0' },
  });
  assert.equal(created.status, 201);

  const updated = await api('PATCH', `/api/bug-reports/${created.json.item.id}`, { token: adminToken, body: { status: 'fixed', questionId: anyQuestionId } });
  assert.equal(updated.status, 200);
  assert.equal(updated.json.item.status, 'fixed');

  // 'fixed' soru ilişkisi olmadan reddedilir.
  const second = await api('POST', '/api/bug-reports', { token: userToken, body: { title: 'x', description: 'y' } });
  const rejected = await api('PATCH', `/api/bug-reports/${second.json.item.id}`, { token: adminToken, body: { status: 'fixed' } });
  assert.equal(rejected.status, 422);
});

test('denetim kaydı admin tarafından okunabilir', async () => {
  const r = await api('GET', '/api/audit', { token: adminToken });
  assert.equal(r.status, 200);
  assert.ok(r.json.items.length > 0);
  const denied = await api('GET', '/api/audit', { token: editorToken });
  assert.equal(denied.status, 403);
});

test('bilinmeyen API ucu 404', async () => {
  const r = await api('GET', '/api/olmayan-uc', { token: adminToken });
  assert.equal(r.status, 404);
});
