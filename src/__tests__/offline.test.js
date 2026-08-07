// Faz 2 — çevrimdışı uçtan uca senaryo testi.
// Hiçbir ağ/storage çağrısı yok: havuz → oturum → cevaplar (bellek) → sonuç → istatistik.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSession, checkAnswer, canResume } from '../content.js';
import { computeSessionStats, computeOverallStats, getWrongQuestionIds, getTodayCount } from '../stats.js';

function makeQuestion(id, subjectId, topicId) {
  return {
    id, version: 1, examId: 'kpss-ortaogretim', sectionId: 'general-ability',
    subjectId, topicId, type: 'single-choice',
    prompt: `Soru ${id}`,
    options: [
      { id: 'A', text: 'A' }, { id: 'B', text: 'B' }, { id: 'C', text: 'C' },
      { id: 'D', text: 'D' }, { id: 'E', text: 'E' },
    ],
    correctOptionId: 'C', explanation: 'x', difficulty: 'easy', status: 'draft',
  };
}

test('internet olmadan test tamamlanabilir ve sonuç/ilerleme üretilir', () => {
  const pool = [];
  for (let i = 1; i <= 20; i += 1) pool.push(makeQuestion(`o-${i}`, i % 2 ? 'turkce' : 'matematik', `t${i % 5}`));

  // 1) Oturum oluştur (ağ yok)
  const session = buildSession({ mode: 'mixed', count: 10, pool });
  assert.equal(session.questionIds.length, 10);

  // 2) Kapanıp açılma simülasyonu: storage yerine bellekte serialize edip geri yükle
  let current = JSON.parse(JSON.stringify(session));
  assert.equal(canResume(current), true);

  // 3) Bellek tabanlı attempt deposu (AsyncStorage yerine geçer)
  const attempts = [];
  const answeredAtBase = '2026-08-06T08:00:00.000Z';

  for (let i = 0; i < current.questionIds.length; i += 1) {
    const question = pool.find((x) => x.id === current.questionIds[i]);
    assert.ok(question);
    // İlk soru yanlış, gerisi doğru cevaplanır
    const isCorrect = i !== 0;
    const selected = isCorrect ? question.correctOptionId : question.options[0].id;
    attempts.push({
      attemptId: `a-${i}`,
      sessionId: current.sessionId,
      questionId: question.id,
      selectedOptionId: selected,
      isCorrect: checkAnswer(question, selected).isCorrect,
      answeredAt: answeredAtBase,
      durationMs: 5000,
      wasSkipped: false,
      contentVersion: '0.1.0',
    });
    current = { ...current, currentIndex: current.currentIndex + 1 };
  }
  current = { ...current, status: 'completed' };
  assert.equal(canResume(current), false);

  // 4) Sonuç hesaplama (ağ yok)
  const stats = computeSessionStats(attempts, 10);
  assert.equal(stats.correct, 9);
  assert.equal(stats.wrong, 1);
  assert.equal(stats.blank, 0);
  assert.equal(stats.percent, 90);

  // 5) Genel ilerleme (ağ yok)
  const overall = computeOverallStats({ attempts, questions: pool, favoriteIds: ['o-1'] });
  assert.equal(overall.totalSolved, 10);
  assert.equal(overall.percent, 90);
  assert.equal(overall.favoritesCount, 1);
  assert.equal(getTodayCount(attempts, new Date('2026-08-06T12:00:00.000Z')), 10);

  // 6) Yanlışlarım (ağ yok)
  assert.deepEqual(getWrongQuestionIds(attempts), [attempts[0].questionId]);
});
