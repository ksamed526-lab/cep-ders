// Faz 5 — aktif içerik birleşimi (saf katman).
// Bundle (content-data) + indirilen paketler. AsyncStorage/ağ yok; Node'da test edilebilir.
import { buildReviewFromAttempts, isReviewDue } from './review.js';

// Bundle soruları + indirilen paket soruları (paket önceliklidir).
export function getActiveQuestions(baseQuestions, installedPackages) {
  const map = new Map((baseQuestions || []).map((q) => [q.id, q]));
  for (const pkg of installedPackages || []) {
    for (const q of (pkg.content && pkg.content.questions) || []) {
      map.set(q.id, q);
    }
  }
  return [...map.values()];
}

// Paketlerden gelen yayında/taslak denemeler (arşiv hariç).
export function getActiveMocks(installedPackages) {
  const mocks = [];
  for (const pkg of installedPackages || []) {
    for (const mock of (pkg.content && pkg.content.mocks) || []) {
      if (mock.status !== 'archived') mocks.push({ ...mock, packageId: pkg.packageId });
    }
  }
  return mocks;
}

// Tekrar zamanı gelen soru kimlikleri. Kayıt yoksa attempt geçmişinden türetilir.
export function getDueQuestionIds({ questions, attempts, reviews = [], now = new Date() }) {
  const reviewMap = new Map(reviews.map((r) => [r.questionId, r]));
  const due = [];
  for (const q of questions) {
    let review = reviewMap.get(q.id);
    if (!review) review = buildReviewFromAttempts(q.id, attempts, now);
    if (isReviewDue(review, now)) due.push(q.id);
  }
  return due;
}
