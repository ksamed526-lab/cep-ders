// Cep Ders — İçerik Yönetim Paneli doğrulama katmanı.
// scripts/validate-content.mjs kurallarının birebir karşılığı (saf fonksiyonlar).
// Harici bağımlılık yok; hem sunucu rotaları hem testler kullanır.

export const QUESTION_STATUSES = ['draft', 'review', 'published', 'archived', 'corrected'];
export const MOCK_STATUSES = ['draft', 'review', 'published', 'archived'];
export const DIFFICULTIES = ['easy', 'medium', 'hard'];
export const CURRENT_STATUSES = ['active', 'expired', 'review', 'fixture'];
export const PACKAGE_TYPES = ['core', 'mock-batch', 'current-pack', 'patch'];
export const PACKAGE_STATUSES = ['draft', 'published', 'superseded', 'withdrawn'];
export const QUESTION_TYPES = ['single-choice'];
export const ROLES = ['admin', 'editor', 'user'];

const nonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
export const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

export function normalizeText(s) {
  return String(s)
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function fnv1a(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16);
}

export function computeChecksum(text) {
  return `fnv1a:${fnv1a(text)}`;
}

export function isValidChecksum(checksum) {
  return typeof checksum === 'string' && /^fnv1a:[0-9a-f]{1,8}$/.test(checksum);
}

export function compareVersions(a, b) {
  const parse = (v) => {
    if (typeof v !== 'string') return null;
    const parts = v.trim().split('.');
    if (parts.length < 1 || parts.length > 3) return null;
    const nums = parts.map((p) => {
      if (!/^\d+$/.test(p)) return null;
      return Number(p);
    });
    if (nums.some((n) => n === null)) return null;
    while (nums.length < 3) nums.push(0);
    return nums;
  };
  const pa = parse(a);
  const pb = parse(b);
  if (!pa || !pb) return null;
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] > pb[i]) return 1;
    if (pa[i] < pb[i]) return -1;
  }
  return 0;
}

export function isPackageCompatible(pkg, appVersion) {
  const cmp = compareVersions(appVersion, pkg.minimumAppVersion);
  return cmp !== null && cmp >= 0;
}

// Müfredat doğrulama (bölüm/konu çapraz kontroller).
export function validateCurriculum(curriculum) {
  const errors = [];
  if (!curriculum || !Array.isArray(curriculum.sections) || !Array.isArray(curriculum.subjects)) {
    return { ok: false, errors: ['Müfredat sections/subjects dizisi içermiyor.'] };
  }
  const sectionIds = new Set();
  for (const section of curriculum.sections) {
    if (!nonEmptyString(section.id)) {
      errors.push(`Müfredat: 'id' içermeyen bölüm.`);
      continue;
    }
    if (sectionIds.has(section.id)) errors.push(`Tekrarlanan bölüm kimliği: ${section.id}`);
    sectionIds.add(section.id);
  }
  const subjectMap = new Map();
  const subjectIds = new Set();
  for (const subject of curriculum.subjects) {
    if (!nonEmptyString(subject.id)) {
      errors.push(`Müfredat: 'id' içermeyen ders.`);
      continue;
    }
    if (subjectIds.has(subject.id)) errors.push(`Tekrarlanan ders kimliği: ${subject.id}`);
    subjectIds.add(subject.id);
    subjectMap.set(subject.id, subject);
    if (!nonEmptyString(subject.name)) errors.push(`Ders '${subject.id}': 'name' boş.`);
    if (!sectionIds.has(subject.sectionId)) errors.push(`Ders '${subject.id}': geçersiz sectionId '${subject.sectionId}'.`);
    if (!Array.isArray(subject.topics)) errors.push(`Ders '${subject.id}': 'topics' dizisi yok.`);
    const seenInSubject = new Set();
    for (const topic of subject.topics ?? []) {
      if (!isObject(topic) || !nonEmptyString(topic.id)) {
        errors.push(`Ders '${subject.id}': 'id' içermeyen konu.`);
        continue;
      }
      if (seenInSubject.has(topic.id)) errors.push(`Ders '${subject.id}' içinde tekrarlanan konu kimliği: ${topic.id}`);
      seenInSubject.add(topic.id);
      if (!nonEmptyString(topic.name)) errors.push(`Konu '${topic.id}': 'name' boş.`);
    }
  }
  for (const section of curriculum.sections) {
    for (const sid of section.subjectIds ?? []) {
      if (!subjectIds.has(sid)) errors.push(`Bölüm '${section.id}': bilinmeyen ders referansı '${sid}'.`);
      else if (subjectMap.get(sid).sectionId !== section.id) {
        errors.push(`Ders '${sid}' bölümü (${subjectMap.get(sid).sectionId}) kendi bölümüyle eşleşmiyor.`);
      }
    }
    for (const subject of curriculum.subjects) {
      if (subject.sectionId === section.id && !(section.subjectIds ?? []).includes(subject.id)) {
        errors.push(`Ders '${subject.id}' bölümü '${section.id}' olarak işaretli ama bölümün subjectIds listesinde yok.`);
      }
    }
  }
  return { ok: errors.length === 0, errors };
}

// Sınav tanımı doğrulama (totalQuestionCount, bölüm/ders toplamları, çapraz referanslar).
export function validateExam(exam, context) {
  const errors = [];
  const where = `Sınav '${exam?.id || '?'}'`;
  const required = ['id', 'title', 'examType', 'cycle', 'structureVersion', 'baselineSource', 'durationMinutes', 'totalQuestionCount', 'sections', 'subjects', 'scoring', 'verifyOnNewGuide'];
  for (const field of required) {
    if (!(field in exam)) errors.push(`${where}: zorunlu alan '${field}' eksik.`);
  }
  if (!nonEmptyString(exam.id)) return { ok: errors.length === 0, errors };
  const total = exam.totalQuestionCount;
  if (!Number.isInteger(total)) errors.push(`${where}: totalQuestionCount tam sayı değil.`);
  const sectionSum = (exam.sections ?? []).reduce((sum, s) => sum + (s.questionCount ?? 0), 0);
  const subjectSum = (exam.subjects ?? []).reduce((sum, s) => sum + (s.questionCount ?? 0), 0);
  if (exam.sections && sectionSum !== total) {
    errors.push(`${where}: bölüm soru toplamı (${sectionSum}) totalQuestionCount (${total}) ile eşleşmiyor.`);
  }
  if (exam.subjects && subjectSum !== total) {
    errors.push(`${where}: ders soru toplamı (${subjectSum}) totalQuestionCount (${total}) ile eşleşmiyor.`);
  }
  const examSubjectIds = new Set();
  for (const s of exam.subjects ?? []) {
    if (!nonEmptyString(s.id)) continue;
    examSubjectIds.add(s.id);
    const section = (exam.sections ?? []).find((x) => x.id === s.sectionId);
    if (section) {
      const members = section.subjectIds ?? [];
      const memberSum = members.reduce((sum, id) => sum + ((exam.subjects ?? []).find((x) => x.id === id)?.questionCount ?? 0), 0);
      if (members.length && memberSum !== section.questionCount) {
        errors.push(`${where}: '${section.id}' bölümünün ders toplamı (${memberSum}) bölüm soru sayısıyla (${section.questionCount}) eşleşmiyor.`);
      }
    }
  }
  for (const section of exam.sections ?? []) {
    for (const sid of section.subjectIds ?? []) {
      if (!examSubjectIds.has(sid)) errors.push(`${where}: bölüm '${section.id}' bilinmeyen ders referansı '${sid}'.`);
    }
  }
  if (context?.curriculum && context.curriculum.subjects.length) {
    const subjectIds = new Set(context.curriculum.subjects.map((s) => s.id));
    for (const s of exam.subjects ?? []) {
      if (!subjectIds.has(s.id)) errors.push(`${where}: ders '${s.id}' müfredat ağacında yok.`);
    }
  }
  return { ok: errors.length === 0, errors };
}

// Soru doğrulama (options, difficulty, status, subject/topic, güncel bilgi alanları).
export function validateQuestion(q, context) {
  const errors = [];
  const where = `Soru '${q?.id}'`;
  const required = ['id', 'version', 'examId', 'sectionId', 'subjectId', 'topicId', 'type', 'prompt', 'options', 'correctOptionId', 'explanation', 'difficulty', 'status', 'createdAt', 'updatedAt'];
  for (const field of required) {
    if (!(field in q)) errors.push(`${where}: zorunlu alan '${field}' eksik.`);
  }
  if (!nonEmptyString(q.prompt)) errors.push(`${where}: 'prompt' boş.`);
  if (!nonEmptyString(q.explanation)) errors.push(`${where}: 'explanation' boş.`);
  if (q.type && q.type !== 'single-choice') errors.push(`${where}: geçersiz type '${q.type}'.`);

  if (!Array.isArray(q.options)) {
    errors.push(`${where}: 'options' dizisi değil.`);
  } else {
    if (q.options.length !== 5) errors.push(`${where}: ${q.options.length} seçenek var, 5 olmalı.`);
    const seenIds = new Set();
    const seenTexts = new Set();
    for (const opt of q.options) {
      if (!isObject(opt)) {
        errors.push(`${where}: seçenek nesne değil.`);
        continue;
      }
      if (!nonEmptyString(opt.id)) errors.push(`${where}: 'id' içermeyen seçenek.`);
      else if (seenIds.has(opt.id)) errors.push(`${where}: tekrarlanan seçenek kimliği '${opt.id}'.`);
      else seenIds.add(opt.id);
      if (!nonEmptyString(opt.text)) errors.push(`${where}: boş seçenek metni.`);
      else {
        const n = normalizeText(opt.text);
        if (seenTexts.has(n)) errors.push(`${where}: tekrarlanan seçenek metni.`);
        seenTexts.add(n);
      }
    }
    if (!seenIds.has(q.correctOptionId)) errors.push(`${where}: correctOptionId '${q.correctOptionId}' seçenekler arasında değil.`);
  }

  if (q.difficulty && !DIFFICULTIES.includes(q.difficulty)) errors.push(`${where}: geçersiz difficulty '${q.difficulty}'.`);
  if (q.status && !QUESTION_STATUSES.includes(q.status)) errors.push(`${where}: geçersiz status '${q.status}'.`);

  const subject = context?.subjectMap?.get(q.subjectId);
  if (!subject) {
    errors.push(`${where}: bilinmeyen subjectId '${q.subjectId}'.`);
  } else {
    const topics = Object.fromEntries((subject.topics ?? []).map((t) => [t.id, 1]));
    if (!(q.topicId in topics)) {
      errors.push(`${where}: topicId '${q.topicId}' ders '${q.subjectId}' içinde yok.`);
    }
    if (q.sectionId !== subject.sectionId) errors.push(`${where}: sectionId '${q.sectionId}' dersin bölümü '${subject.sectionId}' ile eşleşmiyor.`);
  }
  if (q.examId && !context?.examMap?.has(q.examId)) errors.push(`${where}: bilinmeyen examId '${q.examId}'.`);

  if (q.status === 'published') {
    const src = q.source;
    if (!isObject(src) || !nonEmptyString(src.institution)) errors.push(`${where}: yayınlanmış soruda 'source.institution' zorunlu.`);
    else if (!nonEmptyString(src.accessedAt) && !nonEmptyString(src.publishedAt)) errors.push(`${where}: yayınlanmış soruda 'source' tarih alanı (accessedAt/publishedAt) eksik.`);
  }

  if (q.subjectId === 'guncel-bilgiler') {
    for (const field of ['factDate', 'validFrom', 'validUntil', 'reviewBy', 'currentStatus']) {
      if (!(field in q)) errors.push(`${where}: güncel bilgi sorusunda zorunlu alan '${field}' eksik.`);
    }
    if (!nonEmptyString(q.factDate)) errors.push(`${where}: 'factDate' boş.`);
    if (!nonEmptyString(q.validFrom)) errors.push(`${where}: 'validFrom' boş.`);
    if (q.currentStatus && !CURRENT_STATUSES.includes(q.currentStatus)) errors.push(`${where}: geçersiz currentStatus '${q.currentStatus}'.`);
  }
  return { ok: errors.length === 0, errors };
}

// Deneme (mock) doğrulama.
export function validateMock(m, context) {
  const errors = [];
  const warnings = [];
  const where = `Deneme '${m?.id}'`;
  const required = ['id', 'examId', 'type', 'title', 'sequence', 'questionIds', 'durationMinutes', 'blueprintVersion', 'contentVersion', 'difficultyProfile', 'status', 'publishedAt', 'updatedAt'];
  for (const field of required) {
    if (!(field in m)) errors.push(`${where}: zorunlu alan '${field}' eksik.`);
  }
  if (!nonEmptyString(m.id)) return { ok: false, errors, warnings };
  if (m.examId && !context?.examMap?.has(m.examId)) errors.push(`${where}: bilinmeyen examId '${m.examId}'.`);
  if (m.status && !MOCK_STATUSES.includes(m.status)) errors.push(`${where}: geçersiz status '${m.status}'.`);
  if (m.blueprintVersion && context?.examMap?.has(m.examId) && m.blueprintVersion !== context.examMap.get(m.examId).structureVersion) {
    warnings.push(`${where}: blueprintVersion '${m.blueprintVersion}' sınavın structureVersion değeri '${context.examMap.get(m.examId).structureVersion}' ile uyuşmuyor.`);
  }
  if (Array.isArray(m.questionIds)) {
    const seen = new Set();
    for (const qid of m.questionIds) {
      if (!context?.questionMap?.has(qid)) errors.push(`${where}: bilinmeyen soru referansı '${qid}'.`);
      else if (seen.has(qid)) errors.push(`${where}: tekrarlanan soru referansı '${qid}'.`);
      seen.add(qid);
    }
  }
  if (isObject(m.difficultyProfile)) {
    const values = ['easy', 'medium', 'hard'].map((k) => m.difficultyProfile[k]);
    if (values.some((v) => typeof v !== 'number')) errors.push(`${where}: difficultyProfile easy/medium/hard sayı olmalı.`);
    else if (Math.abs(values.reduce((a, b) => a + b, 0) - 1) > 0.001) errors.push(`${where}: difficultyProfile oranları 1'e toplanmıyor.`);
  }
  return { ok: errors.length === 0, errors, warnings };
}

// Deneme bütünlük kontrolü: blueprint (ders dağılımı) ile soru listesi eşleşmesi.
export function checkMockBlueprint(m, context) {
  const errors = [];
  const exam = context?.examMap?.get(m.examId);
  if (!exam) return { ok: true, errors: [] };
  const questions = (m.questionIds ?? []).map((qid) => context.questionMap.get(qid)).filter(Boolean);
  const bySubject = new Map();
  for (const q of questions) {
    if (!bySubject.has(q.subjectId)) bySubject.set(q.subjectId, []);
    bySubject.get(q.subjectId).push(q);
  }
  const questionSet = new Set(m.questionIds ?? []);
  for (const subject of exam.subjects ?? []) {
    const actual = (bySubject.get(subject.id) ?? []).length;
    if (actual !== subject.questionCount) {
      errors.push(`Deneme '${m.id}': '${subject.id}' dersinde ${actual} soru var, blueprint ${subject.questionCount} bekliyor.`);
    }
  }
  for (const q of questions) {
    if (q.status !== 'published') {
      errors.push(`Deneme '${m.id}': soru '${q.id}' durumu '${q.status}', yayınlanabilir denemede published olmalı.`);
    }
  }
  if (questionSet.size !== (m.questionIds ?? []).length) {
    errors.push(`Deneme '${m.id}': tekrarlanan soru referansı var.`);
  }
  return { ok: errors.length === 0, errors };
}

// Paket içerik dosyası doğrulama (Faz 5 kurallarıyla aynı).
export function validatePackageContent(pkg, content) {
  const errors = [];
  if (!content || typeof content !== 'object') return { ok: false, errors: ['Paket içeriği nesne değil.'] };
  if (content.packageId !== pkg.packageId) errors.push(`packageId uyuşmuyor: ${content.packageId} != ${pkg.packageId}`);
  if (content.version !== pkg.version) errors.push(`version uyuşmuyor: ${content.version} != ${pkg.version}`);
  if (!Array.isArray(content.questions)) errors.push('questions dizisi yok.');
  if (!Array.isArray(content.mocks)) errors.push('mocks dizisi yok.');
  if (!Array.isArray(content.current)) errors.push('current dizisi yok.');

  const questions = content.questions || [];
  const ids = new Set();
  for (const q of questions) {
    if (!q || typeof q !== 'object' || !q.id) {
      errors.push('questions içinde geçersiz soru.');
      continue;
    }
    if (ids.has(q.id)) errors.push(`Paket içinde tekrarlanan soru: ${q.id}`);
    ids.add(q.id);
    if (!Array.isArray(q.options) || q.options.length !== 5) errors.push(`Soru ${q.id}: 5 seçenek gerekiyor.`);
    else if (!q.options.some((o) => o.id === q.correctOptionId)) errors.push(`Soru ${q.id}: correctOptionId seçenekler arasında değil.`);
  }
  if (pkg.questionCount !== undefined && pkg.questionCount !== questions.length) {
    errors.push(`questionCount eşleşmiyor: manifest ${pkg.questionCount}, içerik ${questions.length}`);
  }
  if (pkg.mockCount !== undefined && pkg.mockCount !== (content.mocks || []).length) {
    errors.push(`mockCount eşleşmiyor: manifest ${pkg.mockCount}, içerik ${(content.mocks || []).length}`);
  }
  if (pkg.currentInfoCount !== undefined && pkg.currentInfoCount !== (content.current || []).length) {
    errors.push(`currentInfoCount eşleşmiyor: manifest ${pkg.currentInfoCount}, içerik ${(content.current || []).length}`);
  }
  const mockIds = new Set();
  for (const mock of content.mocks || []) {
    if (!mock || !mock.id) {
      errors.push('mocks içinde geçersiz deneme.');
      continue;
    }
    if (mockIds.has(mock.id)) errors.push(`Paket içinde tekrarlanan deneme: ${mock.id}`);
    mockIds.add(mock.id);
    for (const qid of mock.questionIds || []) {
      if (!ids.has(qid)) errors.push(`Deneme ${mock.id}: soru '${qid}' pakette yok.`);
    }
  }
  const currentIds = new Set((content.current || []).map((c) => c.id));
  for (const c of content.current || []) {
    if (!c.id || !c.factDate || !c.validFrom) errors.push(`Güncel içerik '${c.id || '?'}': tarih alanları eksik.`);
    if (!c.subjectId || c.subjectId !== 'guncel-bilgiler') errors.push(`Güncel içerik '${c.id || '?'}': subjectId 'guncel-bilgiler' olmalı.`);
  }
  for (const q of questions) {
    if (q.subjectId === 'guncel-bilgiler' && !currentIds.has(q.id)) {
      errors.push(`Soru ${q.id}: güncel bilgi sorusu current listesinde değil.`);
    }
  }
  return { ok: errors.length === 0, errors };
}

// Manifest doğrulama (Faz 5 validateManifest kurallarıyla aynı).
export function validateManifest(manifest) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object') {
    return { ok: false, errors: ['Manifest nesne değil.'] };
  }
  if (manifest.schemaVersion !== 1) errors.push('schemaVersion 1 olmalı.');
  if (!Array.isArray(manifest.packages)) errors.push('packages dizisi yok.');
  else {
    const seen = new Set();
    for (const pkg of manifest.packages) {
      if (!pkg || typeof pkg !== 'object') {
        errors.push('Paket nesne değil.');
        continue;
      }
      for (const field of ['packageId', 'version', 'packageType', 'examIds', 'minimumAppVersion', 'questionCount', 'mockCount', 'currentInfoCount', 'packageUrl', 'checksum', 'createdAt', 'updatedAt', 'status']) {
        if (!(field in pkg)) errors.push(`Paket ${pkg.packageId || '?'}: '${field}' eksik.`);
      }
      if (pkg.packageId) {
        if (seen.has(pkg.packageId)) errors.push(`Tekrarlanan packageId: ${pkg.packageId}`);
        seen.add(pkg.packageId);
      }
      if (pkg.packageType && !PACKAGE_TYPES.includes(pkg.packageType)) errors.push(`Paket ${pkg.packageId || '?'}: geçersiz packageType '${pkg.packageType}'.`);
      if (pkg.status && !PACKAGE_STATUSES.includes(pkg.status)) errors.push(`Paket ${pkg.packageId || '?'}: geçersiz status '${pkg.status}'.`);
      if (pkg.minimumAppVersion && compareVersions(pkg.minimumAppVersion, '0.0.0') === null) errors.push(`Paket ${pkg.packageId || '?'}: geçersiz minimumAppVersion '${pkg.minimumAppVersion}'.`);
      if (pkg.checksum && !isValidChecksum(pkg.checksum)) errors.push(`Paket ${pkg.packageId || '?'}: geçersiz checksum '${pkg.checksum}'.`);
      if (pkg.packageUrl && !/^https?:\/\//.test(pkg.packageUrl)) errors.push(`Paket ${pkg.packageId || '?'}: packageUrl http(s) ile başlamalı.`);
      for (const n of ['questionCount', 'mockCount', 'currentInfoCount']) {
        if (pkg[n] !== undefined && (!Number.isInteger(pkg[n]) || pkg[n] < 0)) errors.push(`Paket ${pkg.packageId || '?'}: '${n}' negatif olamaz.`);
      }
    }
  }
  return { ok: errors.length === 0, errors };
}

// Bağlam üretici: müfredat + sınav + soru haritaları (repo anlık görüntüsünden).
export function buildContext(repo) {
  const subjectMap = new Map();
  for (const subject of repo.getCurriculum().subjects) subjectMap.set(subject.id, subject);
  const examMap = new Map();
  for (const exam of repo.getExams()) examMap.set(exam.id, exam);
  const questionMap = new Map();
  for (const q of repo.getQuestions()) questionMap.set(q.id, q);
  for (const c of repo.getCurrentInfo()) questionMap.set(c.id, c);
  return {
    curriculum: repo.getCurriculum(),
    subjectMap,
    examMap,
    questionMap,
  };
}
