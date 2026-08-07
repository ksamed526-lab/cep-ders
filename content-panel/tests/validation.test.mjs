import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateCurriculum,
  validateExam,
  validateQuestion,
  validateMock,
  checkMockBlueprint,
  validateManifest,
  validatePackageContent,
  computeChecksum,
  isValidChecksum,
  compareVersions,
} from '../server/validation.js';
import { nextVersion } from '../server/publish.js';

const curriculum = {
  examId: 'kpss-ortaogretim',
  sections: [{ id: 'general-ability', subjectIds: ['turkce'] }],
  subjects: [{ id: 'turkce', sectionId: 'general-ability', name: 'Türkçe', topics: [{ id: 'paragraf', name: 'Paragraf' }] }],
};
const subjectMap = new Map(curriculum.subjects.map((s) => [s.id, s]));
const exam = {
  id: 'kpss-ortaogretim',
  title: 'KPSS Ortaöğretim',
  examType: 'multiple-choice',
  cycle: 'annual',
  structureVersion: 'baseline-2024',
  baselineSource: { institution: 'ÖSYM' },
  durationMinutes: 130,
  totalQuestionCount: 1,
  sections: [{ id: 'general-ability', name: 'Genel Yetenek', questionCount: 1, subjectIds: ['turkce'] }],
  subjects: [{ id: 'turkce', sectionId: 'general-ability', name: 'Türkçe', questionCount: 1 }],
  scoring: { netFormula: 'net = dogru - (yanlis/4)' },
  verifyOnNewGuide: { required: true },
};
const examMap = new Map([[exam.id, exam]]);
const ctx = { curriculum, subjectMap, examMap, questionMap: new Map() };

function validQuestion(over = {}) {
  return {
    id: 'q-test-0001',
    version: 1,
    examId: 'kpss-ortaogretim',
    sectionId: 'general-ability',
    subjectId: 'turkce',
    topicId: 'paragraf',
    type: 'single-choice',
    prompt: 'Test sorusu kökü?',
    options: ['A', 'B', 'C', 'D', 'E'].map((id, i) => ({ id, text: `Seçenek ${i + 1}` })),
    correctOptionId: 'A',
    explanation: 'Açıklama metni.',
    difficulty: 'easy',
    status: 'draft',
    createdAt: '2026-08-06',
    updatedAt: '2026-08-06',
    ...over,
  };
}

test('checksum: deterministik ve doğru biçimde', () => {
  const a = computeChecksum('abc');
  const b = computeChecksum('abc');
  assert.equal(a, b);
  assert.ok(isValidChecksum(a));
  assert.match(a, /^fnv1a:[0-9a-f]{1,8}$/);
});

test('compareVersions: semver sıralaması', () => {
  assert.equal(compareVersions('0.2.0', '0.1.0'), 1);
  assert.equal(compareVersions('1.0.0', '1.0.0'), 0);
  assert.equal(compareVersions('0.1.0', '0.2.0'), -1);
  assert.equal(compareVersions('abc', '0.1.0'), null);
});

test('validateCurriculum: geçersiz sectionId yakalanır', () => {
  const bad = {
    examId: 'x',
    sections: [{ id: 's1', subjectIds: ['yok'] }],
    subjects: [{ id: 'yok', sectionId: 's2', name: 'Yok', topics: [] }],
  };
  const r = validateCurriculum(bad);
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.includes('geçersiz sectionId')));
});

test('validateExam: bölüm toplamı totalQuestionCount ile eşleşmeli', () => {
  const bad = { ...exam, sections: [{ ...exam.sections[0], questionCount: 2 }] };
  const r = validateExam(bad, ctx);
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.includes('eşleşmiyor')));
});

test('validateQuestion: geçerli soru ok', () => {
  const r = validateQuestion(validQuestion(), ctx);
  assert.equal(r.ok, true);
});

test('validateQuestion: 5 seçenek zorunlu', () => {
  const q = validQuestion({ options: [1, 2, 3].map((i) => ({ id: String(i), text: `s${i}` })) });
  const r = validateQuestion(q, ctx);
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.includes('5 olmalı')));
});

test('validateQuestion: correctOptionId seçenekler arasında olmalı', () => {
  const r = validateQuestion(validQuestion({ correctOptionId: 'Z' }), ctx);
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.includes('seçenekler arasında değil')));
});

test('validateQuestion: geçersiz status ve difficulty', () => {
  let r = validateQuestion(validQuestion({ status: 'nope' }), ctx);
  assert.ok(r.errors.some((e) => e.includes('geçersiz status')));
  r = validateQuestion(validQuestion({ difficulty: 'insane' }), ctx);
  assert.ok(r.errors.some((e) => e.includes('geçersiz difficulty')));
});

test('validateQuestion: yayınlanmış soruda source.institution zorunlu', () => {
  const q = validQuestion({ status: 'published', source: { institution: '', accessedAt: '2026-08-06' } });
  const r = validateQuestion(q, ctx);
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.includes('source.institution')));
});

test('validateQuestion: güncel bilgi sorusunda tarih alanları zorunlu', () => {
  const q = validQuestion({
    subjectId: 'guncel-bilgiler',
    sectionId: 'general-culture',
    factDate: '2026-08-06',
    validFrom: '2026-08-06',
    validUntil: null,
    reviewBy: '2026-09-01',
    currentStatus: 'active',
  });
  delete q.factDate;
  const r = validateQuestion(q, { ...ctx, subjectMap: new Map([...subjectMap, ['guncel-bilgiler', { id: 'guncel-bilgiler', sectionId: 'general-culture', topics: [] }]]) });
  assert.ok(r.errors.some((e) => e.includes("zorunlu alan 'factDate'")));
});

test('validateMock: difficultyProfile 1e toplanmalı', () => {
  const q = validQuestion({ status: 'published' });
  ctx.questionMap.set(q.id, q);
  const m = {
    id: 'mock-1', examId: 'kpss-ortaogretim', type: 'full', title: 'Deneme', sequence: 1,
    questionIds: [q.id], durationMinutes: 130, blueprintVersion: 'baseline-2024', contentVersion: '0.1.0',
    difficultyProfile: { easy: 0.5, medium: 0.5, hard: 0.5 }, status: 'draft', publishedAt: null, updatedAt: '2026-08-06',
  };
  const r = validateMock(m, ctx);
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.includes("1'e toplanmıyor")));
});

test('validateMock: bilinmeyen soru referansı', () => {
  const m = {
    id: 'mock-2', examId: 'kpss-ortaogretim', type: 'full', title: 'Deneme', sequence: 1,
    questionIds: ['q-yok-0001'], durationMinutes: 130, blueprintVersion: 'baseline-2024', contentVersion: '0.1.0',
    difficultyProfile: { easy: 0.3, medium: 0.5, hard: 0.2 }, status: 'draft', publishedAt: null, updatedAt: '2026-08-06',
  };
  const r = validateMock(m, ctx);
  assert.ok(r.errors.some((e) => e.includes('bilinmeyen soru referansı')));
});

test('checkMockBlueprint: eksik deneme bütünlük hatası verir', () => {
  const m = {
    id: 'mock-3', examId: 'kpss-ortaogretim', type: 'full', title: 'Deneme', sequence: 1,
    questionIds: [], durationMinutes: 130, blueprintVersion: 'baseline-2024', contentVersion: '0.1.0',
    difficultyProfile: { easy: 0.3, medium: 0.5, hard: 0.2 }, status: 'draft', publishedAt: null, updatedAt: '2026-08-06',
  };
  const r = checkMockBlueprint(m, ctx);
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.includes("blueprint 1 bekliyor")));
});

test('validateManifest: geçerli manifest ok', () => {
  const manifest = {
    schemaVersion: 1,
    packages: [{
      packageId: 'core-test', version: '0.1.0', packageType: 'core', examIds: ['kpss-ortaogretim'],
      minimumAppVersion: '0.2.0', questionCount: 0, mockCount: 0, currentInfoCount: 0,
      packageUrl: 'https://example.com/pkg.json', checksum: 'fnv1a:deadbeef',
      createdAt: '2026-08-06', updatedAt: '2026-08-06', status: 'published',
    }],
  };
  const r = validateManifest(manifest);
  assert.equal(r.ok, true);
});

test('validateManifest: geçersiz packageUrl yakalanır', () => {
  const manifest = {
    schemaVersion: 1,
    packages: [{
      packageId: 'core-test', version: '0.1.0', packageType: 'core', examIds: ['kpss-ortaogretim'],
      minimumAppVersion: '0.2.0', questionCount: 0, mockCount: 0, currentInfoCount: 0,
      packageUrl: 'ftp://example.com/x', checksum: 'fnv1a:deadbeef',
      createdAt: '2026-08-06', updatedAt: '2026-08-06', status: 'published',
    }],
  };
  const r = validateManifest(manifest);
  assert.ok(r.errors.some((e) => e.includes('packageUrl')));
});

test('validatePackageContent: count eşleşmeli ve güncel ref zorunlu', () => {
  const q = validQuestion({ id: 'q-gu-0001', subjectId: 'guncel-bilgiler', sectionId: 'general-culture', status: 'published', factDate: '2026-08-06', validFrom: '2026-08-06' });
  const pkg = {
    packageId: 'core-test', version: '0.1.0', packageType: 'core', examIds: ['kpss-ortaogretim'],
    minimumAppVersion: '0.2.0', questionCount: 1, mockCount: 0, currentInfoCount: 0,
    packageUrl: 'https://example.com/p.json', checksum: 'fnv1a:deadbeef',
    createdAt: '2026-08-06', updatedAt: '2026-08-06', status: 'published',
  };
  const content = { packageId: 'core-test', version: '0.1.0', questions: [q], mocks: [], current: [] };
  const r = validatePackageContent(pkg, content);
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.includes('current listesinde değil')));
});

test('nextVersion: minor artırır', () => {
  assert.equal(nextVersion([{ packageId: 'core-x', version: '0.1.0' }], 'core-x'), '0.2.0');
  assert.equal(nextVersion([{ packageId: 'core-x', version: '1.2.0' }], 'core-x'), '1.3.0');
  assert.equal(nextVersion([], 'core-x'), '0.1.0');
});
