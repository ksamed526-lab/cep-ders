// Faz 2 — içerik ve oturum mantığı (saf katman).
// Bu modül AsyncStorage, ağ veya JSON import kullanmaz; Node'da test edilebilir.
// JSON verisiyle beslenen uygulama API'si için bkz. content-data.js.

export const QUESTION_COUNTS = [10, 20];
export const QUESTION_CONTENT_VERSION = '0.1.0';

// Aktif test havuzu filtresi: arşivlenmiş sorular ve geçerlilik süresi dolmuş güncel bilgiler dışı.
export function pureBuildQuestionPool(questions, now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  return questions.filter((q) => {
    if (q.status === 'archived') return false;
    if (q.subjectId === 'guncel-bilgiler' && q.validUntil && q.validUntil < today) return false;
    return true;
  });
}

export function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Filtreleme: subjectId ve/veya topicId ile.
export function filterQuestions(pool, { subjectId, topicId } = {}) {
  return pool.filter(
    (q) => (!subjectId || q.subjectId === subjectId) && (!topicId || q.topicId === topicId)
  );
}

export function createSessionId() {
  return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// Oturum oluşturur. Yeterli soru yoksa { insufficient: true, available } döner.
export function buildSession({ mode, count, subjectId, topicId, wrongIds, favoriteIds, pool }) {
  const source = pool || [];
  let selected = source;
  if (mode === 'subject') selected = filterQuestions(source, { subjectId });
  else if (mode === 'topic') selected = filterQuestions(source, { subjectId, topicId });
  else if (mode === 'wrong') {
    const wrong = new Set(wrongIds || []);
    selected = source.filter((q) => wrong.has(q.id));
  } else if (mode === 'favorite') {
    const fav = new Set(favoriteIds || []);
    selected = source.filter((q) => fav.has(q.id));
  }
  const available = selected.length;
  if (available === 0 || available < (count || 10)) {
    return { insufficient: true, available, requested: count || 10 };
  }
  const questionIds = shuffle(selected).slice(0, count).map((q) => q.id);
  return {
    sessionId: createSessionId(),
    mode,
    questionIds,
    startedAt: new Date().toISOString(),
    currentIndex: 0,
    status: 'in_progress',
    requested: count,
  };
}

// Belirli soru kimlikleriyle oturum (tekrar çöz, tek soru çözümü).
export function buildSessionWithIds(questionIds, mode = 'retry') {
  return {
    sessionId: createSessionId(),
    mode,
    questionIds: [...questionIds],
    startedAt: new Date().toISOString(),
    currentIndex: 0,
    status: 'in_progress',
    requested: questionIds.length,
  };
}

export function checkAnswer(question, selectedOptionId) {
  if (!question) return null;
  return {
    isCorrect: selectedOptionId === question.correctOptionId,
    correctOptionId: question.correctOptionId,
  };
}

// Devam edebilir bir oturum mu? (kapanıp açılınca geri yükleme kontrolü)
export function canResume(session) {
  return (
    !!session &&
    session.status === 'in_progress' &&
    Array.isArray(session.questionIds) &&
    session.questionIds.length > 0 &&
    typeof session.currentIndex === 'number' &&
    session.currentIndex >= 0 &&
    session.currentIndex < session.questionIds.length
  );
}

// Güncel bilgiler yardımcıları
export function isCurrentInfoExpired(question, now = new Date()) {
  if (question.subjectId !== 'guncel-bilgiler') return false;
  if (!question.validUntil) return false;
  return question.validUntil < now.toISOString().slice(0, 10);
}

export function isFixture(question) {
  return question.currentStatus === 'fixture';
}

export function currentInfoBadge(question) {
  if (question.subjectId !== 'guncel-bilgiler') return null;
  if (isFixture(question)) return { label: 'Fikstür', tone: 'neutral' };
  if (isCurrentInfoExpired(question)) return { label: 'Geçerliliği doldu', tone: 'warning' };
  if (question.currentStatus === 'review') return { label: 'İncelemede', tone: 'neutral' };
  return { label: 'Geçerli', tone: 'ok' };
}
