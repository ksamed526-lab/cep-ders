// Faz 2 — istatistik hesaplamaları testleri (node:test).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSessionStats, getWrongQuestionIds, getTodayCount,
  computeOverallStats, computeGroupedStats, getLastAttempt,
} from '../stats.js';

function attempt(questionId, { isCorrect, selectedOptionId = 'A', answeredAt = '2026-08-06T10:00:00.000Z', wasSkipped = false }) {
  return { attemptId: `a-${questionId}-${Math.random()}`, sessionId: 's-1', questionId, selectedOptionId, isCorrect, answeredAt, durationMs: 1000, wasSkipped, contentVersion: '0.1.0' };
}

function q(id, subjectId, topicId) {
  return { id, subjectId, topicId };
}

test('doğru/yanlış/boş ve yüzde doğru hesaplanır', () => {
  const attempts = [
    attempt('q1', { isCorrect: true }),
    attempt('q2', { isCorrect: false }),
  ];
  const stats = computeSessionStats(attempts, 4);
  assert.equal(stats.total, 4);
  assert.equal(stats.correct, 1);
  assert.equal(stats.wrong, 1);
  assert.equal(stats.blank, 2);
  assert.equal(stats.percent, 25);
});

test('atlanan (wasSkipped) cevaplar boş sayılır', () => {
  const attempts = [
    attempt('q1', { isCorrect: true }),
    attempt('q2', { isCorrect: false, wasSkipped: true, selectedOptionId: null }),
  ];
  const stats = computeSessionStats(attempts, 3);
  assert.equal(stats.correct, 1);
  assert.equal(stats.wrong, 0);
  assert.equal(stats.blank, 2);
});

test('yanlışlarım: son denemesi yanlış olanlar listelenir', () => {
  const attempts = [
    attempt('q1', { isCorrect: false }),
    attempt('q1', { isCorrect: true }), // son deneme doğru → listede yok
    attempt('q2', { isCorrect: false }),
  ];
  assert.deepEqual(getWrongQuestionIds(attempts), ['q2']);
});

test('yanlışlarım boş listede boş döner', () => {
  assert.deepEqual(getWrongQuestionIds([]), []);
});

test('günlük çözüm sayısı tarihe göre hesaplanır', () => {
  const now = new Date('2026-08-06T20:00:00.000Z');
  const attempts = [
    attempt('q1', { isCorrect: true, answeredAt: '2026-08-06T09:00:00.000Z' }),
    attempt('q2', { isCorrect: true, answeredAt: '2026-08-05T09:00:00.000Z' }),
  ];
  assert.equal(getTodayCount(attempts, now), 1);
});

test('genel istatistik: toplam, doğru, yüzde, favori sayısı', () => {
  const attempts = [
    attempt('q1', { isCorrect: true }),
    attempt('q2', { isCorrect: false }),
    attempt('q3', { isCorrect: true }),
    attempt('q4', { isCorrect: false, wasSkipped: true, selectedOptionId: null }),
  ];
  const questions = [q('q1', 'turkce', 't1'), q('q2', 'matematik', 'm1'), q('q3', 'turkce', 't2'), q('q4', 'tarih', 'h1')];
  const stats = computeOverallStats({ attempts, questions, favoriteIds: ['q1', 'q9'] });
  assert.equal(stats.totalSolved, 4);
  assert.equal(stats.correct, 2);
  assert.equal(stats.wrong, 1);
  assert.equal(stats.percent, 67); // 2/3
  assert.equal(stats.favoritesCount, 2);
});

test('ders bazlı dağılım doğru hesaplanır', () => {
  const attempts = [
    attempt('q1', { isCorrect: true }),
    attempt('q2', { isCorrect: false }),
    attempt('q3', { isCorrect: true }),
  ];
  const questions = [q('q1', 'turkce', 't1'), q('q2', 'turkce', 't1'), q('q3', 'matematik', 'm1')];
  const bySubject = computeGroupedStats(attempts, new Map(questions.map((x) => [x.id, x])), 'subjectId');
  const turkce = bySubject.find((g) => g.id === 'turkce');
  const matematik = bySubject.find((g) => g.id === 'matematik');
  assert.equal(turkce.solved, 2);
  assert.equal(turkce.correct, 1);
  assert.equal(turkce.wrong, 1);
  assert.equal(turkce.percent, 50);
  assert.equal(matematik.solved, 1);
  assert.equal(matematik.correct, 1);
  assert.equal(matematik.percent, 100);
});

test('konu bazlı dağılım doğru hesaplanır', () => {
  const attempts = [attempt('q1', { isCorrect: true }), attempt('q2', { isCorrect: false })];
  const questions = [q('q1', 'turkce', 'paragraf'), q('q2', 'turkce', 'paragraf')];
  const byTopic = computeGroupedStats(attempts, new Map(questions.map((x) => [x.id, x])), 'topicId');
  assert.equal(byTopic.length, 1);
  assert.equal(byTopic[0].id, 'paragraf');
  assert.equal(byTopic[0].percent, 50);
});

test('bilinmeyen soru kimliği istatistiği bozmaz', () => {
  const attempts = [attempt('nope', { isCorrect: true })];
  const stats = computeOverallStats({ attempts, questions: [], favoriteIds: [] });
  assert.equal(stats.correct, 1);
  assert.equal(stats.bySubject[0].id, 'unknown');
});

test('son deneme bilgisi doğru döner', () => {
  const attempts = [attempt('q1', { isCorrect: false }), attempt('q1', { isCorrect: true })];
  const last = getLastAttempt(attempts, 'q1');
  assert.equal(last.isCorrect, true);
  assert.equal(getLastAttempt(attempts, 'yok'), null);
});
