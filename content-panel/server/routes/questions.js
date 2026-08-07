import express from 'express';
import { requireAuth, sendErr, sendValid, parseBody } from './helpers.js';
import { validateQuestion, buildContext } from '../validation.js';
import { todayIso } from '../local-repo.js';

const PREFIX = { turkce: 'tr', matematik: 'ma', tarih: 'ta', cografya: 'co', vatandaslik: 'va', 'guncel-bilgiler': 'gu' };

function generateId(repo, subjectId) {
  const prefix = PREFIX[subjectId] || 'q';
  let id;
  do {
    id = `q-kpss-${prefix}-${String(repo.nextId('questionSeq')).padStart(4, '0')}`;
  } while (repo.getQuestion(id));
  return id;
}

// Sınav/müfredat bilgisinden eksik alanları tamamlar.
function normalizeDraft(repo, draft) {
  const subject = repo.ctx.subjectMap.get(draft.subjectId);
  if (!draft.sectionId && subject) draft.sectionId = subject.sectionId;
  if (!draft.examId && repo.getExams().length) draft.examId = repo.getExams()[0].id;
  return draft;
}

function sanitizeQuestion(q) {
  const out = { ...q };
  delete out.reviewComments;
  return out;
}

// Basit CSV ayrıştırıcı (tırnaklı alanları destekler).
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field);
      field = '';
      if (row.length && row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  row.push(field);
  if (row.length && row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

function csvToItems(csvText) {
  const rows = parseCsv(csvText);
  if (rows.length < 2) return { items: [], errors: ['CSV en az bir başlık ve bir veri satırı içermeli.'] };
  const headers = rows[0].map((h) => h.trim());
  const items = [];
  const errors = [];
  rows.slice(1).forEach((row, idx) => {
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = (row[i] ?? '').trim();
    });
    const optionTexts = [obj.optionA, obj.optionB, obj.optionC, obj.optionD, obj.optionE];
    const ids = ['A', 'B', 'C', 'D', 'E'];
    const item = {
      subjectId: obj.subjectId,
      topicId: obj.topicId,
      prompt: obj.prompt,
      options: ids.map((id, i) => ({ id, text: optionTexts[i] })),
      correctOptionId: obj.correctOptionId,
      explanation: obj.explanation,
      difficulty: obj.difficulty || 'easy',
    };
    const missing = ['subjectId', 'topicId', 'prompt'].filter((f) => !obj[f]);
    if (missing.length) {
      errors.push(`CSV satır ${idx + 2}: eksik alan: ${missing.join(', ')}.`);
      return;
    }
    if (!optionTexts.every((t) => t)) {
      errors.push(`CSV satır ${idx + 2}: 5 seçenek metni gerekli (optionA..optionE).`);
      return;
    }
    items.push(item);
  });
  return { items, errors };
}

export function registerQuestions(app, repo) {
  const router = express.Router();
  const editorRoles = ['admin', 'editor'];

  router.use(requireAuth(repo, ['admin', 'editor', 'user']));

  router.get('/', (req, res) => {
    if (req.user.role === 'user') {
      return res.json({ ok: true, items: repo.getQuestions({ status: 'published' }) });
    }
    const { status, subjectId, q } = req.query;
    return res.json({ ok: true, items: repo.getQuestions({ status, subjectId, q }) });
  });

  router.get('/:id', (req, res) => {
    const question = repo.getQuestion(req.params.id);
    if (!question) return sendErr(res, 404, 'Soru bulunamadı.');
    if (req.user.role === 'user' && question.status !== 'published') return sendErr(res, 403, 'Yalnızca yayınlanmış sorular görüntülenebilir.');
    const history = repo.getReviews().filter((r) => r.questionId === question.id);
    return res.json({ ok: true, item: question, history });
  });

  router.post('/', requireAuth(repo, editorRoles), (req, res) => {
    const body = parseBody(req);
    const draft = normalizeDraft(repo, {
      ...body,
      id: body.id || generateId(repo, body.subjectId || 'q'),
      version: body.version || 1,
      type: 'single-choice',
      status: body.status && body.status !== 'published' ? body.status : 'draft',
      createdAt: body.createdAt || todayIso(),
      updatedAt: todayIso(),
    });
    const v = validateQuestion(draft, repo.ctx);
    if (!v.ok) return sendValid(res, 422, v.errors);
    if (repo.getQuestion(draft.id)) return sendErr(res, 409, `Soru kimliği zaten var: '${draft.id}'.`);
    repo.createQuestion(sanitizeQuestion(draft));
    repo.addAuditEntry({ action: 'question-create', actorId: req.user.id, actorEmail: req.user.email, detail: `Soru '${draft.id}' oluşturuldu.` });
    return res.status(201).json({ ok: true, item: repo.getQuestion(draft.id) });
  });

  router.patch('/:id', requireAuth(repo, editorRoles), (req, res) => {
    const question = repo.getQuestion(req.params.id);
    if (!question) return sendErr(res, 404, 'Soru bulunamadı.');
    const editableByEditor = question.status === 'draft' || question.status === 'corrected';
    if (req.user.role === 'editor' && !editableByEditor) return sendErr(res, 403, 'Editor yalnızca draft/corrected soruları düzenleyebilir.');
    if (req.user.role === 'admin' && question.status === 'published') return sendErr(res, 403, 'Yayınlanmış soru doğrudan düzenlenemez; düzeltme akışını kullanın.');

    const patch = parseBody(req);
    const next = sanitizeQuestion({ ...question, ...patch, id: question.id, updatedAt: todayIso() });
    if (question.status === 'corrected') {
      next.version = question.version + 1;
      next.status = 'draft';
    }
    const v = validateQuestion(next, repo.ctx);
    if (!v.ok) return sendValid(res, 422, v.errors);
    repo.updateQuestion(question.id, next);
    repo.addAuditEntry({ action: 'question-update', actorId: req.user.id, actorEmail: req.user.email, detail: `Soru '${question.id}' güncellendi.` });
    return res.json({ ok: true, item: repo.getQuestion(question.id) });
  });

  // Toplu içe aktarma (JSON dizisi veya CSV metni).
  router.post('/import', requireAuth(repo, editorRoles), (req, res) => {
    const body = parseBody(req);
    let items = [];
    let preErrors = [];
    if (body.format === 'csv') {
      const parsed = csvToItems(body.data || '');
      items = parsed.items;
      preErrors = parsed.errors;
    } else if (Array.isArray(body.items)) {
      items = body.items;
    } else {
      return sendErr(res, 422, 'items dizisi veya format:"csv" + data gerekli.');
    }

    const errors = [...preErrors];
    const created = [];
    let skipped = 0;
    for (const raw of items) {
      const item = typeof raw === 'string' ? JSON.parse(raw) : raw;
      const draft = normalizeDraft(repo, {
        ...item,
        id: item.id || generateId(repo, item.subjectId || 'q'),
        version: item.version || 1,
        type: 'single-choice',
        status: 'draft',
        createdAt: item.createdAt || todayIso(),
        updatedAt: todayIso(),
      });
      if (repo.getQuestion(draft.id)) {
        skipped += 1;
        continue;
      }
      const v = validateQuestion(draft, repo.ctx);
      if (!v.ok) {
        errors.push(...v.errors.map((e) => `'${draft.id}': ${e}`));
        continue;
      }
      repo.createQuestion(sanitizeQuestion(draft));
      created.push(draft.id);
    }
    if (created.length) {
      repo.addAuditEntry({ action: 'question-import', actorId: req.user.id, actorEmail: req.user.email, detail: `${created.length} soru içe aktarıldı.` });
    }
    return res.status(created.length ? 201 : 200).json({ ok: errors.length === 0, created, skipped, errors });
  });

  // İnceleme/geçiş eylemleri.
  router.post('/:id/review', requireAuth(repo, ['admin', 'editor']), (req, res) => {
    const question = repo.getQuestion(req.params.id);
    if (!question) return sendErr(res, 404, 'Soru bulunamadı.');
    const { action, comment } = parseBody(req);
    const review = {
      id: `review-${repo.nextId('reviewSeq')}`,
      questionId: question.id,
      action,
      comment: comment || null,
      reviewerId: req.user.id,
      reviewerEmail: req.user.email,
      createdAt: new Date().toISOString(),
    };

    if (action === 'submit') {
      if (question.status !== 'draft') return sendErr(res, 409, 'Yalnızca draft durumundaki soru incelemeye sunulabilir.');
      const v = validateQuestion(question, repo.ctx);
      if (!v.ok) return sendValid(res, 422, v.errors);
      repo.updateQuestion(question.id, { status: 'review', updatedAt: todayIso() });
      repo.addReview(review);
      repo.addAuditEntry({ action: 'review-submit', actorId: req.user.id, actorEmail: req.user.email, detail: `Soru '${question.id}' incelemeye sunuldu.` });
      return res.json({ ok: true, item: repo.getQuestion(question.id) });
    }
    if (action === 'approve') {
      if (req.user.role !== 'admin') return sendErr(res, 403, 'Yalnızca admin onaylayabilir.');
      if (question.status !== 'review') return sendErr(res, 409, 'Yalnızca inceleme durumundaki soru onaylanabilir.');
      const next = { ...question, status: 'published', updatedAt: todayIso() };
      const v = validateQuestion(next, repo.ctx);
      if (!v.ok) return sendValid(res, 422, v.errors);
      repo.updateQuestion(question.id, next);
      repo.addReview(review);
      repo.addAuditEntry({ action: 'review-approve', actorId: req.user.id, actorEmail: req.user.email, detail: `Soru '${question.id}' onaylandı.` });
      return res.json({ ok: true, item: repo.getQuestion(question.id) });
    }
    if (action === 'reject') {
      if (req.user.role !== 'admin') return sendErr(res, 403, 'Yalnızca admin reddedebilir.');
      if (question.status !== 'review') return sendErr(res, 409, 'Yalnızca inceleme durumundaki soru reddedilebilir.');
      repo.updateQuestion(question.id, { status: 'draft', updatedAt: todayIso() });
      repo.addReview(review);
      repo.addAuditEntry({ action: 'review-reject', actorId: req.user.id, actorEmail: req.user.email, detail: `Soru '${question.id}' reddedildi: ${comment || 'yorum yok'}.` });
      return res.json({ ok: true, item: repo.getQuestion(question.id) });
    }
    if (action === 'correct') {
      if (req.user.role !== 'admin') return sendErr(res, 403, 'Yalnızca admin düzeltme başlatabilir.');
      if (question.status !== 'published') return sendErr(res, 409, 'Yalnızca yayınlanmış soru düzeltme akışına alınabilir.');
      repo.updateQuestion(question.id, { status: 'corrected', version: question.version + 1, updatedAt: todayIso() });
      repo.addReview(review);
      repo.addAuditEntry({ action: 'review-correct', actorId: req.user.id, actorEmail: req.user.email, detail: `Soru '${question.id}' düzeltme akışına alındı.` });
      return res.json({ ok: true, item: repo.getQuestion(question.id) });
    }
    if (action === 'archive') {
      if (req.user.role !== 'admin') return sendErr(res, 403, 'Yalnızca admin arşivleyebilir.');
      repo.updateQuestion(question.id, { status: 'archived', updatedAt: todayIso() });
      repo.addReview(review);
      repo.addAuditEntry({ action: 'review-archive', actorId: req.user.id, actorEmail: req.user.email, detail: `Soru '${question.id}' arşivlendi.` });
      return res.json({ ok: true, item: repo.getQuestion(question.id) });
    }
    return sendErr(res, 422, "Geçersiz eylem; beklenen: submit, approve, reject, correct, archive.");
  });

  app.use('/api/questions', router);
}
