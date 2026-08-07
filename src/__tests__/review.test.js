// Faz 5 — Leitner tekrar sistemi testleri (node:test).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  REVIEW_ALGORITHM_VERSION, REVIEW_BOX_DAYS, createInitialReview,
  applyReviewResult, isReviewDue, buildReviewFromAttempts,
} from '../review.js';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-08-06T12:00:00.000Z');

test('yeni soru başlangıç seviyesi 0 ve due olarak başlar', () => {
  const r = createInitialReview(NOW);
  assert.equal(r.reviewLevel, 0);
  assert.equal(r.correctStreak, 0);
  assert.equal(r.wrongCount, 0);
  assert.equal(r.lastResult, null);
  assert.equal(r.algorithmVersion, REVIEW_ALGORITHM_VERSION);
  assert.equal(isReviewDue(r, NOW), true);
});

test('yanlış cevap: erken tekrar (seviye düşer, streak sıfırlanır)', () => {
  let r = createInitialReview(NOW);
  r = applyReviewResult(r, true, NOW); // seviye 1 (3 gün)
  assert.equal(r.reviewLevel, 1);
  r = applyReviewResult(r, false, new Date(NOW.getTime() + 1000));
  assert.equal(r.reviewLevel, 0);
  assert.equal(r.correctStreak, 0);
  assert.equal(r.wrongCount, 1);
  assert.equal(r.lastResult, 'wrong');
  assert.equal(r.nextReviewAt, new Date(NOW.getTime() + 1000 + REVIEW_BOX_DAYS[0] * DAY).toISOString());
});

test('doğru cevap: daha ileri tekrar; art arda doğru → uzun aralık', () => {
  let r = createInitialReview(NOW);
  const dates = [];
  for (let i = 0; i < 5; i += 1) {
    r = applyReviewResult(r, true, new Date(NOW.getTime() + i * 1000));
    dates.push(r.reviewLevel);
  }
  assert.deepEqual(dates, [1, 2, 3, 4, 4]);
  assert.equal(r.correctStreak, 5);
  assert.equal(r.nextReviewAt, new Date(NOW.getTime() + 4 * 1000 + REVIEW_BOX_DAYS[4] * DAY).toISOString());
  assert.equal(isReviewDue(r, new Date(NOW.getTime() + 4 * 1000 + REVIEW_BOX_DAYS[4] * DAY - 1)), false);
  assert.equal(isReviewDue(r, new Date(NOW.getTime() + 4 * 1000 + REVIEW_BOX_DAYS[4] * DAY)), true);
});

test("seviye 4'te doğru cevap seviyeyi aşmaz", () => {
  let r = createInitialReview(NOW);
  for (let i = 0; i < 10; i += 1) r = applyReviewResult(r, true, NOW);
  assert.equal(r.reviewLevel, 4);
  assert.equal(r.correctStreak, 10);
});

test("seviye 0'da yanlış cevap negatife inmez", () => {
  let r = createInitialReview(NOW);
  r = applyReviewResult(r, false, NOW);
  assert.equal(r.reviewLevel, 0);
  assert.equal(r.wrongCount, 1);
});

test('null review yeni başlangıç gibi işlenir', () => {
  const r = applyReviewResult(null, true, NOW);
  assert.equal(r.reviewLevel, 1);
  assert.equal(r.lastResult, 'correct');
});

test('attempt geçmişinden review türetilir (yanlış sonra doğru)', () => {
  const attempts = [
    { questionId: 'q1', selectedOptionId: 'B', isCorrect: false, answeredAt: '2026-08-01T10:00:00.000Z', wasSkipped: false },
    { questionId: 'q1', selectedOptionId: 'A', isCorrect: true, answeredAt: '2026-08-02T10:00:00.000Z', wasSkipped: false },
    { questionId: 'q1', selectedOptionId: null, isCorrect: false, answeredAt: '2026-08-03T10:00:00.000Z', wasSkipped: true },
  ];
  const r = buildReviewFromAttempts('q1', attempts, NOW);
  assert.equal(r.reviewLevel, 1); // yanlış (0) sonra doğru (+1 → 1)
  assert.equal(r.correctStreak, 1);
  assert.equal(r.wrongCount, 1);
  assert.equal(r.questionId, 'q1');
});

test('algoritma sürümü kayıtta saklanır', () => {
  const r = applyReviewResult(null, true, NOW);
  assert.equal(r.algorithmVersion, REVIEW_ALGORITHM_VERSION);
});
