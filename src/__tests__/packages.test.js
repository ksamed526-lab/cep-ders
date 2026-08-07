// Faz 5 — içerik paket sistemi testleri (node:test).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeChecksum, fnv1a, isValidChecksum, compareVersions,
  validateManifest, validatePackageContent, isPackageCompatible, packageState,
  preparePackage, packageStateLabel, packageTypeLabel,
} from '../packages.js';
import { getActiveQuestions, getActiveMocks, getDueQuestionIds } from '../active-content.js';

function makeQuestion(id, subjectId = 'turkce', topicId = 'paragraf', extra = {}) {
  return {
    id, version: 1, examId: 'kpss-ortaogretim', sectionId: 'general-ability',
    subjectId, topicId, type: 'single-choice', prompt: `Soru ${id}`,
    options: ['A', 'B', 'C', 'D', 'E'].map((o) => ({ id: o, text: `S ${o}` })),
    correctOptionId: 'A', explanation: 'x', difficulty: 'easy', status: 'draft',
    ...extra,
  };
}

function makePkg(overrides = {}) {
  return {
    packageId: 'core-test', version: '1.0.0', packageType: 'core',
    examIds: ['kpss-ortaogretim'], minimumAppVersion: '0.2.0',
    questionCount: 1, mockCount: 0, currentInfoCount: 0,
    packageUrl: 'https://example.com/p.json', checksum: 'fnv1a:1234abcd',
    createdAt: '2026-08-06', updatedAt: '2026-08-06', status: 'published',
    ...overrides,
  };
}

test('fnv1a checksum kararlı ve doğrulanabilir', () => {
  assert.equal(typeof fnv1a('abc'), 'string');
  assert.equal(fnv1a('abc'), fnv1a('abc'));
  assert.notEqual(fnv1a('abc'), fnv1a('abd'));
  const sum = computeChecksum('merhaba');
  assert.equal(isValidChecksum(sum), true);
  assert.equal(isValidChecksum('sha256:xx'), false);
  assert.equal(isValidChecksum('fnv1a:zzz'), false);
});

test('semver karşılaştırma doğru', () => {
  assert.equal(compareVersions('0.2.0', '0.2.0'), 0);
  assert.equal(compareVersions('0.3.0', '0.2.0'), 1);
  assert.equal(compareVersions('0.1.9', '0.2.0'), -1);
  assert.equal(compareVersions('0.2', '0.2.0'), 0);
  assert.equal(compareVersions('abc', '0.1.0'), null);
});

test('geçerli paket manifesti kabul edilir', () => {
  const res = validateManifest({ schemaVersion: 1, packages: [makePkg()] });
  assert.equal(res.ok, true);
  assert.deepEqual(res.errors, []);
});

test('bozuk manifest reddedilir', () => {
  const res = validateManifest({ packages: [{ packageId: 'x' }] });
  assert.equal(res.ok, false);
  assert.ok(res.errors.length >= 3);
  assert.equal(validateManifest(null).ok, false);
  const dup = validateManifest({ schemaVersion: 1, packages: [makePkg(), makePkg()] });
  assert.equal(dup.ok, false);
  assert.ok(dup.errors.some((e) => e.includes('Tekrarlanan')));
});

test('uyumsuz paket reddedilir (minimumAppVersion)', () => {
  const pkg = makePkg({ minimumAppVersion: '2.0.0' });
  assert.equal(isPackageCompatible(pkg, '0.2.0'), false);
  assert.equal(isPackageCompatible(makePkg(), '0.2.0'), true);
  assert.equal(packageState(pkg, null, '0.2.0'), 'incompatible');
  assert.equal(packageStateLabel('incompatible'), 'Uyumsuz');
});

test('paket durumları: available / installed / update-available / archived', () => {
  const app = '0.2.0';
  assert.equal(packageState(makePkg(), null, app), 'available');
  assert.equal(packageState(makePkg(), { version: '1.0.0' }, app), 'installed');
  assert.equal(packageState(makePkg({ version: '1.1.0' }), { version: '1.0.0' }, app), 'update-available');
  assert.equal(packageState(makePkg({ status: 'withdrawn' }), null, app), 'archived');
  assert.equal(packageState(makePkg({ status: 'superseded' }), null, app), 'archived');
  assert.equal(packageTypeLabel('current-pack'), 'Güncel Bilgi');
});

test('paket içeriği doğrulanır; sayılar eşleşmeli', () => {
  const q = makeQuestion('q1');
  const content = { packageId: 'core-test', version: '1.0.0', questions: [q], mocks: [], current: [] };
  const pkg = makePkg();
  const ok = validatePackageContent(pkg, content);
  assert.equal(ok.ok, true);
  // Sayı eşleşmezse reddedilir
  const bad = validatePackageContent(makePkg({ questionCount: 5 }), content);
  assert.equal(bad.ok, false);
  // Deneme soruları pakette yoksa reddedilir
  const badMock = validatePackageContent(pkg, { ...content, mocks: [{ id: 'm1', questionIds: ['yok'] }] });
  assert.equal(badMock.ok, false);
  // 5 seçenek şartı
  const badQ = validatePackageContent(pkg, { ...content, questions: [{ ...q, options: [{ id: 'A', text: 'x' }] }] });
  assert.equal(badQ.ok, false);
});

test('preparePackage: checksum uyuşmazlığı reddedilir (indirme yarıda/bozuk güvenliği)', () => {
  const pkg = makePkg();
  const content = { packageId: 'core-test', version: '1.0.0', questions: [makeQuestion('q1')], mocks: [], current: [] };
  const rawOk = JSON.stringify(content);
  const prepared = preparePackage({ ...pkg, checksum: computeChecksum(rawOk) }, rawOk);
  assert.equal(prepared.ok, true);
  // Bozuk JSON
  assert.equal(preparePackage(pkg, '{bozuk').ok, false);
  // Yanlış checksum
  const tampered = JSON.stringify({ ...content, questions: [makeQuestion('q1', 'turkce', 'paragraf', { prompt: 'değiştirildi' })] });
  assert.equal(preparePackage({ ...pkg, checksum: computeChecksum(rawOk) }, tampered).ok, false);
});

test('aktif içerik: bundle + paket birleşimi (paket öncelikli)', () => {
  const base = [makeQuestion('b1'), makeQuestion('b2')];
  const pkgContent = { questions: [makeQuestion('p1'), { ...makeQuestion('b2'), prompt: 'paket sürümü' }], mocks: [], current: [] };
  const installed = [{ packageId: 'p1', version: '1.0.0', content: pkgContent }];
  const active = getActiveQuestions(base, installed);
  assert.equal(active.length, 3);
  assert.ok(active.some((q) => q.id === 'p1'));
  assert.equal(active.find((q) => q.id === 'b2').prompt, 'paket sürümü');
});

test('paket denemeleri listelenir; arşiv hariç; packageId eklenir', () => {
  const installed = [{
    packageId: 'mock-pack',
    content: {
      mocks: [
        { id: 'm1', questionIds: ['q1'], status: 'published' },
        { id: 'm2', questionIds: ['q1'], status: 'archived' },
      ],
    },
  }];
  const mocks = getActiveMocks(installed);
  assert.equal(mocks.length, 1);
  assert.equal(mocks[0].id, 'm1');
  assert.equal(mocks[0].packageId, 'mock-pack');
});

test('50+ deneme kataloğu desteklenir (paket doğrulama + listeleme)', () => {
  const questions = [];
  for (let i = 1; i <= 30; i += 1) questions.push(makeQuestion(`q${i}`));
  const mocks = [];
  for (let i = 1; i <= 60; i += 1) {
    mocks.push({ id: `m${i}`, questionIds: questions.slice(0, 5).map((q) => q.id), status: 'published' });
  }
  const content = { packageId: 'mock-batch-50', version: '1.0.0', questions, mocks, current: [] };
  const pkg = makePkg({ packageId: 'mock-batch-50', packageType: 'mock-batch', questionCount: 30, mockCount: 60 });
  const validation = validatePackageContent(pkg, content);
  assert.equal(validation.ok, true);
  const active = getActiveMocks([{ packageId: 'mock-batch-50', content }]);
  assert.equal(active.length, 60);
});

test('tekrar zamanı gelen sorular attempt geçmişinden türetilir', () => {
  const now = new Date('2026-08-06T12:00:00.000Z');
  const questions = [makeQuestion('q1'), makeQuestion('q2')];
  const attempts = [
    { attemptId: 'a1', questionId: 'q1', selectedOptionId: 'A', isCorrect: true, answeredAt: '2026-08-05T10:00:00.000Z', wasSkipped: false },
  ];
  const due = getDueQuestionIds({ questions, attempts, reviews: [], now });
  // q1: doğru cevap → seviye 1 → 3 gün → 2026-08-08'de due değil
  // q2: hiç çözülmedi → yeni → due
  assert.deepEqual(due, ['q2']);
});

test('kayıtlı review saygı duyulur', () => {
  const now = new Date('2026-08-06T12:00:00.000Z');
  const reviews = [{ questionId: 'q1', nextReviewAt: '2020-01-01T00:00:00.000Z' }];
  const due = getDueQuestionIds({ questions: [makeQuestion('q1')], attempts: [], reviews, now });
  assert.deepEqual(due, ['q1']);
});
