// Faz 2 — istatistik ve ilerleme hesaplamaları (saf katman; AsyncStorage yok).

// Test oturumu sonucu. Başarı yüzdesi: doğru / toplam soru (boşlar yüzdeyi düşürür).
export function computeSessionStats(attempts, totalCount) {
  const answered = attempts.filter((a) => !a.wasSkipped && a.selectedOptionId);
  const correct = answered.filter((a) => a.isCorrect).length;
  const wrong = answered.length - correct;
  const blank = Math.max(0, totalCount - answered.length);
  const percent = totalCount === 0 ? 0 : Math.round((correct / totalCount) * 100);
  return { total: totalCount, answered: answered.length, correct, wrong, blank, percent };
}

// Yanlışlarım: soru başına SON denemesi yanlış olanlar.
export function getWrongQuestionIds(attempts) {
  const last = new Map();
  for (const a of attempts) last.set(a.questionId, a);
  const wrong = [];
  for (const a of last.values()) {
    if (a.selectedOptionId && !a.wasSkipped && !a.isCorrect) wrong.push(a.questionId);
  }
  return wrong;
}

export function toggleFavorite(list, questionId) {
  return list.includes(questionId) ? list.filter((id) => id !== questionId) : [...list, questionId];
}

// Bugün çözülen soru sayısı (attempt başına bir soru). Cihazın YEREL saati kullanılır.
export function localDayKey(date) {
  const d = date instanceof Date ? date : new Date(date);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function getTodayCount(attempts, now = new Date()) {
  const day = localDayKey(now);
  return attempts.filter((a) => a.answeredAt && localDayKey(a.answeredAt) === day).length;
}

// Bugünkü çözüm süresi (dakika, yuvarlanmış).
export function getTodayMinutes(attempts, now = new Date()) {
  const day = localDayKey(now);
  const ms = attempts
    .filter((a) => a.answeredAt && localDayKey(a.answeredAt) === day)
    .reduce((sum, a) => sum + (a.durationMs || 0), 0);
  return Math.round(ms / 60000);
}

// Günlük seri: bugün veya dün çalışıldıysa kesintisiz gün sayısı. Hardcode değil, kayıtlardan.
export function computeStreak(attempts, now = new Date()) {
  const days = new Set(attempts.map((a) => a.answeredAt && localDayKey(a.answeredAt)).filter(Boolean));
  let cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days.has(localDayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1); // bugün daha çalışılmadıysa seri dünden sayılır
  }
  let streak = 0;
  while (days.has(localDayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

// Son çalışma günü (Yerel tarih anahtarı) veya null.
export function lastStudyDay(attempts) {
  let last = null;
  for (const a of attempts) {
    if (!a.answeredAt) continue;
    const day = localDayKey(a.answeredAt);
    if (!last || day > last) last = day;
  }
  return last;
}

// Son 7 gün özeti (bugün dahil): [{ day, count }] eski→yeni.
export function last7Days(attempts, now = new Date()) {
  const counts = new Map();
  for (const a of attempts) {
    if (!a.answeredAt) continue;
    const day = localDayKey(a.answeredAt);
    counts.set(day, (counts.get(day) || 0) + 1);
  }
  const out = [];
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(cursor);
    d.setDate(cursor.getDate() - i);
    const key = localDayKey(d);
    out.push({ day: key, count: counts.get(key) || 0 });
  }
  return out;
}

// Genel istatistik. Başarı yüzdesi: doğru / cevaplanan (boşlar hariç).
export function computeOverallStats({ attempts, questions, favoriteIds }) {
  const qMap = new Map((questions || []).map((q) => [q.id, q]));
  const answered = attempts.filter((a) => !a.wasSkipped && a.selectedOptionId);
  const correct = answered.filter((a) => a.isCorrect).length;
  const wrong = answered.length - correct;
  const percent = answered.length === 0 ? 0 : Math.round((correct / answered.length) * 100);
  return {
    totalSolved: attempts.length,
    correct,
    wrong,
    percent,
    favoritesCount: (favoriteIds || []).length,
    bySubject: computeGroupedStats(attempts, qMap, 'subjectId'),
    byTopic: computeGroupedStats(attempts, qMap, 'topicId'),
  };
}

// Ders/konu bazlı dağılım: { id, name, solved, correct, wrong, percent } listesi.
export function computeGroupedStats(attempts, questionMap, field) {
  const groups = new Map();
  for (const a of attempts) {
    if (!a.selectedOptionId || a.wasSkipped) continue;
    const q = questionMap.get(a.questionId);
    const key = q ? q[field] : 'unknown';
    if (!groups.has(key)) groups.set(key, { solved: 0, correct: 0, wrong: 0 });
    const g = groups.get(key);
    g.solved += 1;
    if (a.isCorrect) g.correct += 1;
    else g.wrong += 1;
  }
  return [...groups.entries()]
    .map(([id, g]) => ({
      id,
      ...g,
      percent: g.solved === 0 ? 0 : Math.round((g.correct / g.solved) * 100),
    }))
    .sort((x, y) => y.solved - x.solved);
}

// Son denemede sorunun doğru/yanlış/boş durumu (listeler için).
export function getLastAttempt(attempts, questionId) {
  let last = null;
  for (const a of attempts) {
    if (a.questionId === questionId) last = a;
  }
  return last;
}

// ---------------- FAZ 3: DENEME İLERLEMESİ (kaynak türü: mock) ----------------

export function computeMockProgress(mockAttempts) {
  const list = mockAttempts || [];
  const completed = list
    .filter((a) => a.status === 'completed')
    .sort((a, b) => (a.completedAt < b.completedAt ? -1 : a.completedAt > b.completedAt ? 1 : 0));
  const bestNet = completed.length === 0 ? null : Math.max(...completed.map((a) => a.net));
  const last = completed.length === 0 ? null : completed[completed.length - 1];
  const averagePercentage = completed.length === 0
    ? 0
    : Math.round(completed.reduce((sum, a) => sum + a.percentage, 0) / completed.length);
  return {
    completedCount: completed.length,
    inProgressCount: list.filter((a) => a.status === 'in_progress').length,
    averagePercentage,
    bestNet,
    last,
    trend: completed.slice(-5).map((a) => a.percentage),
  };
}

// Denemelerdeki cevapların ders bazlı toplamı (ilerleme ekranı için).
export function sumMockSubjectStats(mockAttempts, questions, exam) {
  const qMap = new Map((questions || []).map((q) => [q.id, q]));
  const totals = {};
  for (const subject of (exam || {}).subjects || []) {
    totals[subject.id] = { id: subject.id, name: subject.name, sectionId: subject.sectionId, correct: 0, wrong: 0, blank: 0, percent: 0 };
  }
  for (const attempt of mockAttempts || []) {
    if (attempt.status !== 'completed') continue;
    for (const qid of attempt.questionIds) {
      const q = qMap.get(qid);
      if (!q || !totals[q.subjectId]) continue;
      const selected = attempt.answers[qid];
      if (selected == null) totals[q.subjectId].blank += 1;
      else if (selected === q.correctOptionId) totals[q.subjectId].correct += 1;
      else totals[q.subjectId].wrong += 1;
    }
  }
  return Object.values(totals).map((g) => {
    const groupTotal = g.correct + g.wrong + g.blank;
    return { ...g, percent: groupTotal === 0 ? 0 : Math.round((g.correct / groupTotal) * 100) };
  });
}
