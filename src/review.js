// Faz 5 — Leitner benzeri tekrar sistemi (saf katman).
// Aralıklar seviye bazlıdır: yanlış cevap seviyeyi düşürür (daha erken tekrar),
// art arda doğru cevaplar seviyeyi yükseltir (daha uzun aralık).

export const REVIEW_ALGORITHM_VERSION = 1;
const DAY_MS = 24 * 60 * 60 * 1000;
// Seviye 0..4 → tekrar aralığı (gün)
export const REVIEW_BOX_DAYS = [1, 3, 7, 14, 30];

export function createInitialReview(now = new Date()) {
  return {
    questionId: null,
    reviewLevel: 0,
    lastAnsweredAt: null,
    nextReviewAt: now.toISOString(),
    correctStreak: 0,
    wrongCount: 0,
    lastResult: null,
    algorithmVersion: REVIEW_ALGORITHM_VERSION,
  };
}

// Bir cevap sonucunu review kaydına uygular. review boşsa yeniden başlatır.
export function applyReviewResult(review, isCorrect, now = new Date()) {
  const base = review || createInitialReview(now);
  const next = { ...base };
  if (isCorrect) {
    next.reviewLevel = Math.min(REVIEW_BOX_DAYS.length - 1, (base.reviewLevel || 0) + 1);
    next.correctStreak = (base.correctStreak || 0) + 1;
  } else {
    next.reviewLevel = Math.max(0, (base.reviewLevel || 0) - 1);
    next.correctStreak = 0;
    next.wrongCount = (base.wrongCount || 0) + 1;
  }
  next.lastAnsweredAt = now.toISOString();
  next.lastResult = isCorrect ? 'correct' : 'wrong';
  next.algorithmVersion = REVIEW_ALGORITHM_VERSION;
  const days = REVIEW_BOX_DAYS[next.reviewLevel];
  next.nextReviewAt = new Date(now.getTime() + days * DAY_MS).toISOString();
  return next;
}

// Tekrar zamanı gelmiş mi?
export function isReviewDue(review, now = new Date()) {
  if (!review || !review.nextReviewAt) return true;
  return new Date(review.nextReviewAt).getTime() <= now.getTime();
}

// Attempt geçmişinden review kaydı türet (migration gerektirmez; yeni kullanıcı kayıtları için).
export function buildReviewFromAttempts(questionId, attempts, now = new Date()) {
  let review = createInitialReview(now);
  review = { ...review, questionId };
  const own = attempts
    .filter((a) => a.questionId === questionId && a.selectedOptionId && !a.wasSkipped)
    .sort((a, b) => (a.answeredAt < b.answeredAt ? -1 : 1));
  for (const a of own) {
    review = applyReviewResult(review, a.isCorrect, new Date(a.answeredAt));
  }
  return review;
}
