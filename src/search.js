// Faz 5 — soru arama ve filtreleme (saf katman).
// Türkçe karaktere duyarlı normalizasyon; AsyncStorage/ağ yok.

const TR_MAP = {
  İ: 'i', ı: 'i', I: 'i',
  Ş: 's', ş: 's',
  Ğ: 'g', ğ: 'g',
  Ü: 'u', ü: 'u',
  Ö: 'o', ö: 'o',
  Ç: 'c', ç: 'c',
  Â: 'a', â: 'a',
};

// Büyük/küçük harf ve Türkçe karakter farklarını yok eder.
export function normalizeText(text) {
  let out = '';
  for (const ch of String(text || '')) {
    out += TR_MAP[ch] !== undefined ? TR_MAP[ch] : ch.toLowerCase();
  }
  return out;
}

// Metin araması: query'nin tüm parçaları alanın normalleştirilmiş hâlinde aranır.
export function matchesQuery(field, query) {
  const q = normalizeText(query).trim();
  if (!q) return true;
  const parts = q.split(/\s+/);
  const target = normalizeText(field);
  return parts.every((p) => target.includes(p));
}

// Soru filtreleme. filters: { query, subjectId, topicId, scope, sourceInstitution, difficulty }
// scope: 'all' | 'wrong' | 'favorites' | 'due' | 'current'
export function filterQuestions(questions, {
  query = '',
  subjectId = null,
  topicId = null,
  scope = 'all',
  wrongIds = [],
  favoriteIds = [],
  dueIds = [],
  sourceInstitution = null,
  difficulty = null,
  now = new Date(),
} = {}) {
  const today = now.toISOString().slice(0, 10);
  const wrongSet = new Set(wrongIds || []);
  const favSet = new Set(favoriteIds || []);
  const dueSet = new Set(dueIds || []);

  return questions.filter((q) => {
    if (subjectId && q.subjectId !== subjectId) return false;
    if (topicId && q.topicId !== topicId) return false;
    if (difficulty && q.difficulty !== difficulty) return false;
    if (sourceInstitution && !matchesQuery(q.source && q.source.institution || '', sourceInstitution)) return false;
    if (scope === 'wrong' && !wrongSet.has(q.id)) return false;
    if (scope === 'favorites' && !favSet.has(q.id)) return false;
    if (scope === 'due' && !dueSet.has(q.id)) return false;
    if (scope === 'current' && q.subjectId !== 'guncel-bilgiler') return false;
    if (scope === 'current') {
      // Geçerliliği biten güncel içerik aktif aramada yer almaz (arşiv ayrıdır).
      if (q.status === 'archived') return false;
      if (q.validUntil && q.validUntil < today) return false;
    }
    if (q.status === 'archived' && scope !== 'current') return false;
    if (query) {
      const sourceText = q.source && q.source.institution ? q.source.institution : '';
      if (!matchesQuery(q.prompt, query) && !matchesQuery(sourceText, query)) return false;
    }
    return true;
  });
}

// Filtre seçenekleri için konu/alt konu listesi (filtreler UI'ına yardımcı).
export function topicsForSubject(subjects, subjectId) {
  const subject = subjects.find((s) => s.id === subjectId);
  return subject ? subject.topics : [];
}
