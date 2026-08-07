// Faz 3 — tam deneme motoru (saf katman).
// AsyncStorage, ağ veya JSON import yok; tüm zaman hesabı deadlineAt üzerinden yapılır ve
// now parametresiyle test edilebilir. Sınav yapısı ve puanlama tanımlardan okunur.

const MINUTE_MS = 60 * 1000;

export function createMockAttemptId() {
  return `ma-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// Deneme tanımını listede bul (saf; content-data sahte/gerçek listeyi verir).
export function findMockDefinition(mocks, mockId) {
  return (mocks || []).find((m) => m.id === mockId) || null;
}

// Yeni deneme attempt'i oluşturur. Aynı deneme tekrar çözülürse her çağrı yeni attempt üretir.
export function buildMockAttempt({ mock, exam, now = new Date() }) {
  const startedAt = now.toISOString();
  const durationMs = (mock.durationMinutes || exam.durationMinutes || 0) * MINUTE_MS;
  return {
    attemptId: createMockAttemptId(),
    mockId: mock.id,
    examId: exam.id,
    questionIds: [...mock.questionIds],
    contentVersion: mock.contentVersion || 'unknown',
    startedAt,
    deadlineAt: new Date(now.getTime() + durationMs).toISOString(),
    currentIndex: 0,
    answers: {},
    flaggedQuestionIds: [],
    status: 'in_progress',
    completedAt: null,
    autoSubmitted: false,
    correctCount: 0,
    wrongCount: 0,
    blankCount: 0,
    net: 0,
    percentage: 0,
    scoringVersion: exam.structureVersion || 'unknown',
  };
}

// Kalan süre (ms). Sayaç artırımı değil, deadlineAt - now.
export function getRemainingMs(attempt, now = new Date()) {
  if (!attempt || !attempt.deadlineAt) return 0;
  const remaining = new Date(attempt.deadlineAt).getTime() - now.getTime();
  return remaining > 0 ? remaining : 0;
}

export function isMockExpired(attempt, now = new Date()) {
  return attempt.status === 'in_progress' && getRemainingMs(attempt, now) === 0;
}

// Süre kullanımı (ms): tamamlanmış attempt için completedAt - startedAt (en fazla süre).
export function getDurationUsedMs(attempt) {
  if (!attempt.completedAt) return 0;
  const start = new Date(attempt.startedAt).getTime();
  const end = Math.min(new Date(attempt.completedAt).getTime(), new Date(attempt.deadlineAt).getTime());
  return Math.max(0, end - start);
}

// Cevap değişikliği: aynı soruya yeni cevap yazılır; boş bırakma (null) cevabı kaldırır.
export function setMockAnswer(attempt, questionId, optionId) {
  const answers = { ...attempt.answers };
  if (optionId == null) delete answers[questionId];
  else answers[questionId] = optionId;
  return { ...attempt, answers };
}

export function toggleMockFlag(attempt, questionId) {
  const flagged = attempt.flaggedQuestionIds.includes(questionId)
    ? attempt.flaggedQuestionIds.filter((id) => id !== questionId)
    : [...attempt.flaggedQuestionIds, questionId];
  return { ...attempt, flaggedQuestionIds: flagged };
}

export function getMockAnswer(attempt, questionId) {
  return attempt.answers[questionId] ?? null;
}

export function mockQuestionState(attempt, questionId) {
  return {
    answered: attempt.answers[questionId] != null,
    flagged: attempt.flaggedQuestionIds.includes(questionId),
  };
}

export function countMockBlanks(attempt) {
  return attempt.questionIds.filter((id) => attempt.answers[id] == null).length;
}

// Puanlama: scoring ayarı sınav tanımından okunur (wrongPenalty). Resmî ÖSYM puanı DEĞİLDİR.
export function scoreMock({ attempt, questions, exam }) {
  const qMap = new Map((questions || []).map((q) => [q.id, q]));
  const penalty = exam.scoring && exam.scoring.wrongPenalty != null ? exam.scoring.wrongPenalty : 0.25;

  const bySection = {};
  for (const section of exam.sections || []) {
    bySection[section.id] = { id: section.id, name: section.name, correct: 0, wrong: 0, blank: 0, net: 0, percent: 0 };
  }
  const bySubject = {};
  for (const subject of exam.subjects || []) {
    bySubject[subject.id] = { id: subject.id, name: subject.name, sectionId: subject.sectionId, correct: 0, wrong: 0, blank: 0, percent: 0 };
  }
  const byTopic = {};

  let correct = 0;
  let wrong = 0;
  let blank = 0;

  for (const questionId of attempt.questionIds) {
    const q = qMap.get(questionId);
    const selected = attempt.answers[questionId];
    let bucket;
    if (!q || selected == null) {
      blank += 1;
      bucket = 'blank';
    } else if (selected === q.correctOptionId) {
      correct += 1;
      bucket = 'correct';
    } else {
      wrong += 1;
      bucket = 'wrong';
    }
    if (q) {
      if (bySection[q.sectionId]) bySection[q.sectionId][bucket] += 1;
      if (bySubject[q.subjectId]) bySubject[q.subjectId][bucket] += 1;
      if (!byTopic[q.topicId]) byTopic[q.topicId] = { id: q.topicId, correct: 0, wrong: 0, blank: 0, percent: 0 };
      byTopic[q.topicId][bucket] += 1;
    }
  }

  const round2 = (v) => Math.round(v * 100) / 100;
  const net = round2(correct - wrong * penalty);
  const total = attempt.questionIds.length;
  const percentage = total === 0 ? 0 : Math.round((correct / total) * 100);

  for (const group of [...Object.values(bySection), ...Object.values(bySubject)]) {
    const groupTotal = group.correct + group.wrong + group.blank;
    group.net = round2(group.correct - group.wrong * penalty);
    group.percent = groupTotal === 0 ? 0 : Math.round((group.correct / groupTotal) * 100);
  }
  const topicList = Object.values(byTopic).map((t) => {
    const groupTotal = t.correct + t.wrong + t.blank;
    return {
      ...t,
      percent: groupTotal === 0 ? 0 : Math.round((t.correct / groupTotal) * 100),
    };
  });

  return {
    correctCount: correct,
    wrongCount: wrong,
    blankCount: blank,
    net,
    percentage,
    bySection: Object.values(bySection),
    bySubject: Object.values(bySubject),
    byTopic: topicList.sort((a, b) => a.percent - b.percent),
  };
}

// Teslim: cevapları kalıcılaştırır (attempt completed yapılır), skor alanlarını doldurur.
// autoSubmitted: süre dolunca yapılan teslim. Tamamlanmış attempt'ta idempotenttir.
export function submitMock({ attempt, questions, exam, now = new Date(), autoSubmitted = false }) {
  const result = scoreMock({ attempt, questions, exam });
  const completed = {
    ...attempt,
    status: 'completed',
    completedAt: now.toISOString(),
    autoSubmitted,
    correctCount: result.correctCount,
    wrongCount: result.wrongCount,
    blankCount: result.blankCount,
    net: result.net,
    percentage: result.percentage,
  };
  return { attempt: completed, result };
}

// Completed attempt'ın sonucunu yeniden hesaplar (sonuç ekranı okuması).
export function getMockResult(attempt, questions, exam) {
  return scoreMock({ attempt, questions, exam });
}

// Zorluk etiketi: difficultyProfile oranlarının baskın bileşeninden.
export function difficultyLabel(mock) {
  const profile = mock.difficultyProfile || {};
  const entries = ['easy', 'medium', 'hard'].map((k) => [k, profile[k] || 0]);
  entries.sort((a, b) => b[1] - a[1]);
  const dominant = entries[0] && entries[0][1] > 0 ? entries[0][0] : 'medium';
  return { easy: 'Kolay', medium: 'Orta', hard: 'Zor' }[dominant] || 'Orta';
}
