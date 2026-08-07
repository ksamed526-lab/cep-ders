// Faz 3 — tam deneme motoru testleri (node:test).
// Zaman hesabı saf fonksiyonlarla ve now parametresiyle test edilir; gerçek zamanlı bekleme yok.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findMockDefinition, buildMockAttempt, getRemainingMs, isMockExpired,
  setMockAnswer, toggleMockFlag, getMockAnswer, mockQuestionState,
  countMockBlanks, scoreMock, submitMock, getMockResult, getDurationUsedMs,
  createMockAttemptId, difficultyLabel,
} from '../mock-core.js';
import { computeMockProgress, sumMockSubjectStats } from '../stats.js';

const EXAM = {
  id: 'kpss-ortaogretim',
  structureVersion: 'baseline-2024',
  durationMinutes: 130,
  sections: [
    { id: 'general-ability', name: 'Genel Yetenek' },
    { id: 'general-culture', name: 'Genel Kültür' },
  ],
  subjects: [
    { id: 'turkce', name: 'Türkçe', sectionId: 'general-ability' },
    { id: 'matematik', name: 'Matematik', sectionId: 'general-ability' },
    { id: 'tarih', name: 'Tarih', sectionId: 'general-culture' },
  ],
  scoring: { wrongPenalty: 0.25 },
};

function makeQuestion(id, subjectId, topicId, sectionId, correct = 'A') {
  return {
    id, version: 1, examId: 'kpss-ortaogretim', sectionId,
    subjectId, topicId, type: 'single-choice', prompt: `Soru ${id}`,
    options: ['A', 'B', 'C', 'D', 'E'].map((o) => ({ id: o, text: `Seçenek ${o}` })),
    correctOptionId: correct, explanation: 'x', difficulty: 'easy', status: 'draft',
  };
}

const QUESTIONS = [
  makeQuestion('q1', 'turkce', 'paragraf', 'general-ability', 'A'),
  makeQuestion('q2', 'matematik', 'problemler', 'general-ability', 'B'),
  makeQuestion('q3', 'tarih', 'milli-mucadele', 'general-culture', 'C'),
];

const MOCK = {
  id: 'mock-1',
  examId: 'kpss-ortaogretim',
  type: 'full',
  title: 'Test Denemesi 1',
  sequence: 1,
  questionIds: ['q1', 'q2', 'q3'],
  durationMinutes: 130,
  blueprintVersion: 'baseline-2024',
  contentVersion: '0.1.0',
  difficultyProfile: { easy: 0.2, medium: 0.6, hard: 0.2 },
  status: 'draft',
};

const NOW = new Date('2026-08-06T10:00:00.000Z');

test('deneme tanımı doğru yüklenir', () => {
  assert.equal(findMockDefinition([MOCK], 'mock-1').id, 'mock-1');
  assert.equal(findMockDefinition([MOCK], 'yok'), null);
  assert.equal(findMockDefinition([], 'mock-1'), null);
});

test('deneme soru sayısı doğru', () => {
  const attempt = buildMockAttempt({ mock: MOCK, exam: EXAM, now: NOW });
  assert.equal(attempt.questionIds.length, 3);
  assert.deepEqual(attempt.questionIds, ['q1', 'q2', 'q3']);
});

test('deneme başlatılabilir; süre ve alanlar doğru', () => {
  const attempt = buildMockAttempt({ mock: MOCK, exam: EXAM, now: NOW });
  assert.equal(attempt.mockId, 'mock-1');
  assert.equal(attempt.examId, 'kpss-ortaogretim');
  assert.equal(attempt.startedAt, NOW.toISOString());
  assert.equal(attempt.deadlineAt, new Date(NOW.getTime() + 130 * 60 * 1000).toISOString());
  assert.equal(attempt.status, 'in_progress');
  assert.equal(attempt.currentIndex, 0);
  assert.deepEqual(attempt.answers, {});
  assert.deepEqual(attempt.flaggedQuestionIds, []);
  assert.equal(attempt.contentVersion, '0.1.0');
  assert.equal(attempt.scoringVersion, 'baseline-2024');
});

test('yeni attempt eski attempt’i ezmez', () => {
  const a1 = buildMockAttempt({ mock: MOCK, exam: EXAM, now: NOW });
  const a2 = buildMockAttempt({ mock: MOCK, exam: EXAM, now: NOW });
  assert.notEqual(a1.attemptId, a2.attemptId);
  assert.ok(a1.attemptId.startsWith('ma-'));
  assert.equal(createMockAttemptId() !== createMockAttemptId(), true);
});

test('kalan süre deadlineAt üzerinden hesaplanır', () => {
  const attempt = buildMockAttempt({ mock: MOCK, exam: EXAM, now: NOW });
  const half = new Date(NOW.getTime() + 65 * 60 * 1000);
  assert.equal(getRemainingMs(attempt, half), 65 * 60 * 1000);
  const after = new Date(NOW.getTime() + 200 * 60 * 1000);
  assert.equal(getRemainingMs(attempt, after), 0);
  assert.equal(getRemainingMs(null, NOW), 0);
});

test('süre dolunca otomatik teslim olur', () => {
  let attempt = buildMockAttempt({ mock: MOCK, exam: EXAM, now: NOW });
  attempt = setMockAnswer(attempt, 'q1', 'A');
  const after = new Date(NOW.getTime() + 131 * 60 * 1000);
  assert.equal(isMockExpired(attempt, after), true);
  const { attempt: completed } = submitMock({ attempt, questions: QUESTIONS, exam: EXAM, now: after, autoSubmitted: true });
  assert.equal(completed.status, 'completed');
  assert.equal(completed.autoSubmitted, true);
  assert.ok(completed.completedAt);
  assert.equal(completed.correctCount, 1);
  assert.equal(completed.blankCount, 2);
});

test('cevap değişikliği kaydedilir; son seçim geçerli olur', () => {
  let attempt = buildMockAttempt({ mock: MOCK, exam: EXAM, now: NOW });
  attempt = setMockAnswer(attempt, 'q1', 'A');
  assert.equal(getMockAnswer(attempt, 'q1'), 'A');
  attempt = setMockAnswer(attempt, 'q1', 'B');
  assert.equal(getMockAnswer(attempt, 'q1'), 'B');
  attempt = setMockAnswer(attempt, 'q1', null);
  assert.equal(getMockAnswer(attempt, 'q1'), null);
  assert.equal(countMockBlanks(attempt), 3);
});

test('işaretleme aç/kapat çalışır', () => {
  let attempt = buildMockAttempt({ mock: MOCK, exam: EXAM, now: NOW });
  attempt = toggleMockFlag(attempt, 'q1');
  assert.deepEqual(attempt.flaggedQuestionIds, ['q1']);
  assert.equal(mockQuestionState(attempt, 'q1').flagged, true);
  attempt = toggleMockFlag(attempt, 'q1');
  assert.deepEqual(attempt.flaggedQuestionIds, []);
});

test('boş sorular doğru sayılır', () => {
  let attempt = buildMockAttempt({ mock: MOCK, exam: EXAM, now: NOW });
  attempt = setMockAnswer(attempt, 'q1', 'A');
  attempt = setMockAnswer(attempt, 'q2', 'B');
  assert.equal(countMockBlanks(attempt), 1);
  const result = scoreMock({ attempt, questions: QUESTIONS, exam: EXAM });
  assert.equal(result.blankCount, 1);
});

test('doğru/yanlış/boş hesabı doğru', () => {
  let attempt = buildMockAttempt({ mock: MOCK, exam: EXAM, now: NOW });
  attempt = setMockAnswer(attempt, 'q1', 'A'); // doğru
  attempt = setMockAnswer(attempt, 'q2', 'A'); // yanlış (doğru B)
  const result = scoreMock({ attempt, questions: QUESTIONS, exam: EXAM });
  assert.equal(result.correctCount, 1);
  assert.equal(result.wrongCount, 1);
  assert.equal(result.blankCount, 1);
});

test('net hesabı scoring ayarından okunur (0.25 penaltı)', () => {
  let attempt = buildMockAttempt({ mock: MOCK, exam: EXAM, now: NOW });
  attempt = setMockAnswer(attempt, 'q1', 'A');
  attempt = setMockAnswer(attempt, 'q2', 'A'); // yanlış
  attempt = setMockAnswer(attempt, 'q3', 'C');
  const result = scoreMock({ attempt, questions: QUESTIONS, exam: EXAM });
  assert.equal(result.net, 2 - 0.25);
  assert.equal(result.percentage, 67); // 2/3
  // Penaltı tanımdan okunmalı: 0.5 olsaydı net farklı olurdu
  const otherExam = { ...EXAM, scoring: { wrongPenalty: 0.5 } };
  const result2 = scoreMock({ attempt, questions: QUESTIONS, exam: otherExam });
  assert.equal(result2.net, 2 - 0.5);
});

test('ders ve bölüm bazlı sonuçlar doğru', () => {
  let attempt = buildMockAttempt({ mock: MOCK, exam: EXAM, now: NOW });
  attempt = setMockAnswer(attempt, 'q1', 'A'); // turkce / GY doğru
  attempt = setMockAnswer(attempt, 'q2', 'A'); // matematik / GY yanlış
  attempt = setMockAnswer(attempt, 'q3', 'C'); // tarih / GK doğru
  const result = scoreMock({ attempt, questions: QUESTIONS, exam: EXAM });
  const gy = result.bySection.find((g) => g.id === 'general-ability');
  const gk = result.bySection.find((g) => g.id === 'general-culture');
  assert.equal(gy.correct, 1);
  assert.equal(gy.wrong, 1);
  assert.equal(gk.correct, 1);
  assert.equal(gk.wrong, 0);
  const turkce = result.bySubject.find((g) => g.id === 'turkce');
  const matematik = result.bySubject.find((g) => g.id === 'matematik');
  assert.equal(turkce.correct, 1);
  assert.equal(matematik.wrong, 1);
  assert.equal(turkce.percent, 100);
  assert.equal(matematik.percent, 0);
});

test('konu bazlı analiz zayıf alanları öne çıkarır', () => {
  let attempt = buildMockAttempt({ mock: MOCK, exam: EXAM, now: NOW });
  attempt = setMockAnswer(attempt, 'q1', 'B'); // paragraf yanlış
  attempt = setMockAnswer(attempt, 'q2', 'B'); // problemler doğru
  attempt = setMockAnswer(attempt, 'q3', 'C'); // milli-mucadele doğru
  const result = scoreMock({ attempt, questions: QUESTIONS, exam: EXAM });
  assert.equal(result.byTopic[0].id, 'paragraf');
  assert.equal(result.byTopic[0].percent, 0);
});

test('uygulama kapanınca oturum geri yüklenir (serialize + süre doğru)', () => {
  let attempt = buildMockAttempt({ mock: MOCK, exam: EXAM, now: NOW });
  attempt = setMockAnswer(attempt, 'q1', 'A');
  attempt = { ...attempt, currentIndex: 1 };
  // Kapanma simülasyonu
  const restored = JSON.parse(JSON.stringify(attempt));
  const later = new Date(NOW.getTime() + 60 * 60 * 1000);
  assert.equal(restored.currentIndex, 1);
  assert.equal(getMockAnswer(restored, 'q1'), 'A');
  assert.equal(getRemainingMs(restored, later), 70 * 60 * 1000);
  assert.equal(isMockExpired(restored, later), false);
});

test('sonuç ekranı completed attempt’i doğru okur; teslim sonrası skor değişmez', () => {
  let attempt = buildMockAttempt({ mock: MOCK, exam: EXAM, now: NOW });
  attempt = setMockAnswer(attempt, 'q1', 'A');
  attempt = setMockAnswer(attempt, 'q2', 'A');
  attempt = setMockAnswer(attempt, 'q3', 'C');
  const { attempt: completed, result } = submitMock({ attempt, questions: QUESTIONS, exam: EXAM, now: NOW });
  assert.equal(completed.status, 'completed');
  assert.equal(completed.correctCount, 2);
  assert.equal(completed.net, 1.75);
  const reread = getMockResult(completed, QUESTIONS, EXAM);
  assert.equal(reread.correctCount, result.correctCount);
  assert.equal(reread.net, completed.net);
  assert.equal(reread.percentage, completed.percentage);
  // Teslim sonrası cevap değiştirilemez: submitMock idempotent değildir ama completed kayıt sabittir
  const changed = setMockAnswer(completed, 'q1', 'B');
  const afterChange = getMockResult({ ...changed, status: 'completed' }, QUESTIONS, EXAM);
  assert.equal(afterChange.correctCount, 1);
  assert.equal(completed.correctCount, 2);
});

test('süre kullanımı doğru hesaplanır', () => {
  const attempt = buildMockAttempt({ mock: MOCK, exam: EXAM, now: NOW });
  const end = new Date(NOW.getTime() + 50 * 60 * 1000);
  const { attempt: completed } = submitMock({ attempt, questions: QUESTIONS, exam: EXAM, now: end });
  assert.equal(getDurationUsedMs(completed), 50 * 60 * 1000);
});

test('çevrimdışı deneme uçtan uca çalışır (ağ ve storage yok)', () => {
  let attempt = buildMockAttempt({ mock: MOCK, exam: EXAM, now: NOW });
  assert.equal(attempt.questionIds.length, 3);
  attempt = setMockAnswer(attempt, 'q1', 'A');
  attempt = setMockAnswer(attempt, 'q2', 'A');
  attempt = { ...attempt, currentIndex: 2 };
  const { attempt: completed } = submitMock({ attempt, questions: QUESTIONS, exam: EXAM, now: new Date(NOW.getTime() + 10 * 60 * 1000), autoSubmitted: false });
  const result = getMockResult(completed, QUESTIONS, EXAM);
  assert.equal(completed.status, 'completed');
  assert.equal(result.correctCount, 1);
  assert.equal(result.wrongCount, 1);
  assert.equal(result.blankCount, 1);
  assert.equal(result.net, 0.75);
});

test('deneme ilerlemesi: ortalama, en iyi net, son deneme, gelişim', () => {
  const mk = (net, pct, completedAt, correctCount, wrongCount) => ({
    attemptId: `ma-${completedAt}`, mockId: 'mock-1', status: 'completed', completedAt,
    net, percentage: pct, correctCount, wrongCount, answers: {},
  });
  const attempts = [
    { ...mk(10, 50, '2026-08-01T08:00:00.000Z', 5, 5), ...{ questionIds: [], scoringVersion: 'x' } },
    { ...mk(20, 80, '2026-08-02T08:00:00.000Z', 8, 2), ...{ questionIds: [], scoringVersion: 'x' } },
    { attemptId: 'ma-active', mockId: 'mock-1', status: 'in_progress', questionIds: [], answers: {} },
  ];
  const progress = computeMockProgress(attempts);
  assert.equal(progress.completedCount, 2);
  assert.equal(progress.inProgressCount, 1);
  assert.equal(progress.bestNet, 20);
  assert.equal(progress.last.net, 20);
  assert.equal(progress.averagePercentage, 65);
  assert.deepEqual(progress.trend, [50, 80]);
});

test('deneme ders bazlı toplam başarı istatistiği (mock kaynağı ayrı)', () => {
  let a1 = buildMockAttempt({ mock: MOCK, exam: EXAM, now: NOW });
  a1 = setMockAnswer(a1, 'q1', 'A');
  a1 = setMockAnswer(a1, 'q3', 'C');
  const { attempt: c1 } = submitMock({ attempt: a1, questions: QUESTIONS, exam: EXAM, now: NOW });
  const totals = sumMockSubjectStats([c1], QUESTIONS, EXAM);
  const turkce = totals.find((g) => g.id === 'turkce');
  const tarih = totals.find((g) => g.id === 'tarih');
  assert.equal(turkce.correct, 1);
  assert.equal(turkce.wrong, 0);
  assert.equal(turkce.percent, 100);
  assert.equal(tarih.correct, 1);
});

test('zorluk etiketi difficultyProfile’dan okunur', () => {
  assert.equal(difficultyLabel(MOCK), 'Orta');
  assert.equal(difficultyLabel({ ...MOCK, difficultyProfile: { easy: 0.8, medium: 0.1, hard: 0.1 } }), 'Kolay');
  assert.equal(difficultyLabel({ ...MOCK, difficultyProfile: { easy: 0.1, medium: 0.1, hard: 0.8 } }), 'Zor');
  assert.equal(difficultyLabel({ ...MOCK, difficultyProfile: undefined }), 'Orta');
});
