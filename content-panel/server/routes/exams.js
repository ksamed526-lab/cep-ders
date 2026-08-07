import express from 'express';
import { requireAuth, sendErr, sendValid, parseBody } from './helpers.js';
import { validateMock, checkMockBlueprint, validateExam } from '../validation.js';
import { todayIso } from '../local-repo.js';

export function registerExams(app, repo) {
  const router = express.Router();
  const editorRoles = ['admin', 'editor'];

  router.use(requireAuth(repo, ['admin', 'editor', 'user']));

  // Sınav tanımları (şablonlar) — salt okunur.
  router.get('/definitions', (req, res) => {
    return res.json({ ok: true, items: repo.getExams().map((e) => ({ ...e })) });
  });

  // Deneme (mock) listesi.
  router.get('/', (req, res) => {
    const { status } = req.query;
    const items = repo.getMocks({ status }).map((m) => {
      const report = checkMockBlueprint(m, repo.ctx);
      return { ...m, integrity: report };
    });
    if (req.user.role === 'user') return res.json({ ok: true, items: items.filter((m) => m.status === 'published') });
    return res.json({ ok: true, items });
  });

  router.get('/:id', (req, res) => {
    const mock = repo.getMock(req.params.id);
    if (!mock) return sendErr(res, 404, 'Deneme bulunamadı.');
    if (req.user.role === 'user' && mock.status !== 'published') return sendErr(res, 403, 'Yalnızca yayınlanmış denemeler görüntülenebilir.');
    const report = checkMockBlueprint(mock, repo.ctx);
    const questionIds = mock.questionIds || [];
    const questions = questionIds.map((id) => repo.ctx.questionMap.get(id)).filter(Boolean);
    return res.json({ ok: true, item: { ...mock, integrity: report }, questions });
  });

  // Şablondan yeni deneme iskeleti oluşturur (admin).
  router.post('/build', requireAuth(repo, editorRoles), (req, res) => {
    const body = parseBody(req);
    const exam = repo.getExam(body.examId || 'kpss-ortaogretim');
    if (!exam) return sendErr(res, 422, `Bilinmeyen sınav '${body.examId}'.`);
    const seq = body.sequence || repo.getMocks().length + 1;
    const id = body.id || `mock-kpss-ortaogretim-pilot-${String(seq).padStart(3, '0')}`;
    if (repo.getMock(id)) return sendErr(res, 409, `Deneme kimliği zaten var: '${id}'.`);
    const mock = {
      id,
      examId: exam.id,
      type: body.type || 'full',
      title: body.title || `Deneme ${seq} (${exam.title})`,
      sequence: seq,
      questionIds: [],
      durationMinutes: exam.durationMinutes,
      blueprintVersion: exam.structureVersion,
      contentVersion: body.contentVersion || '0.1.0',
      difficultyProfile: { easy: 0.3, medium: 0.5, hard: 0.2 },
      status: 'draft',
      publishedAt: null,
      updatedAt: todayIso(),
      createdAt: todayIso(),
    };
    repo.createMock(mock);
    repo.addAuditEntry({ action: 'exam-build', actorId: req.user.id, actorEmail: req.user.email, detail: `Deneme '${id}' oluşturuldu (şablon: ${exam.id}).` });
    return res.status(201).json({ ok: true, item: repo.getMock(id), blueprint: exam.subjects });
  });

  // Deneme iskeletini onaylı soru bankasından blueprint dağılımına göre doldurur.
  router.post('/:id/fill', requireAuth(repo, editorRoles), (req, res) => {
    const mock = repo.getMock(req.params.id);
    if (!mock) return sendErr(res, 404, 'Deneme bulunamadı.');
    if (mock.status === 'published') return sendErr(res, 409, 'Yayınlanmış deneme doldurulamaz.');
    const exam = repo.getExam(mock.examId);
    if (!exam) return sendErr(res, 422, `Sınav '${mock.examId}' bulunamadı.`);
    const bank = repo.getQuestions({ status: 'published' });
    const ids = [];
    const errors = [];
    for (const subject of exam.subjects ?? []) {
      const pool = bank.filter((q) => q.subjectId === subject.id);
      if (pool.length < subject.questionCount) {
        errors.push(`'${subject.id}' için yeterli onaylı soru yok (${pool.length}/${subject.questionCount}).`);
        continue;
      }
      const byTopic = new Map();
      for (const q of pool) {
        if (!byTopic.has(q.topicId)) byTopic.set(q.topicId, []);
        byTopic.get(q.topicId).push(q);
      }
      const topics = [...byTopic.keys()];
      let ti = 0;
      const picked = [];
      while (picked.length < subject.questionCount && ti < Math.max(topics.length, 1) * 40) {
        const topic = topics[ti % topics.length];
        const q = byTopic.get(topic).find((x) => !picked.includes(x.id)) || byTopic.get(topic)[0];
        if (q && !picked.includes(q.id)) picked.push(q.id);
        ti += 1;
      }
      ids.push(...picked);
    }
    if (errors.length) return sendValid(res, 422, errors);
    const next = { ...mock, questionIds: ids, updatedAt: todayIso() };
    const vm = validateMock(next, repo.ctx);
    if (!vm.ok) return sendValid(res, 422, vm.errors);
    const report = checkMockBlueprint(next, repo.ctx);
    if (!report.ok) return sendValid(res, 422, report.errors);
    repo.updateMock(mock.id, next);
    repo.addAuditEntry({ action: 'exam-fill', actorId: req.user.id, actorEmail: req.user.email, detail: `Deneme '${mock.id}' bankadan dolduruldu (${ids.length} soru).` });
    return res.json({ ok: true, item: repo.getMock(mock.id), count: ids.length });
  });

  // Deneme içeriğini günceller (editor/admin).
  router.patch('/:id', requireAuth(repo, editorRoles), (req, res) => {
    const mock = repo.getMock(req.params.id);
    if (!mock) return sendErr(res, 404, 'Deneme bulunamadı.');
    if (mock.status === 'published' && req.user.role === 'editor') return sendErr(res, 403, 'Yayınlanmış deneme editör tarafından düzenlenemez.');
    const patch = parseBody(req);
    if (patch.questionIds !== undefined && !Array.isArray(patch.questionIds)) return sendErr(res, 422, 'questionIds dizi olmalı.');
    const next = { ...mock, ...patch, id: mock.id, updatedAt: todayIso() };
    const vm = validateMock(next, repo.ctx);
    if (!vm.ok) return sendValid(res, 422, vm.errors);
    if (next.questionIds.length && !checkMockBlueprint(next, repo.ctx).ok && next.status === 'published') {
      return sendValid(res, 422, checkMockBlueprint(next, repo.ctx).errors);
    }
    repo.updateMock(mock.id, next);
    repo.addAuditEntry({ action: 'exam-update', actorId: req.user.id, actorEmail: req.user.email, detail: `Deneme '${mock.id}' güncellendi (${next.questionIds.length} soru).` });
    return res.json({ ok: true, item: repo.getMock(mock.id) });
  });

  // Denemeyi yayınlar (yalnızca admin; bütünlük kontrolü geçerli olmalı).
  router.post('/:id/publish', requireAuth(repo, ['admin']), (req, res) => {
    const mock = repo.getMock(req.params.id);
    if (!mock) return sendErr(res, 404, 'Deneme bulunamadı.');
    if (mock.status !== 'draft' && mock.status !== 'review') return sendErr(res, 409, 'Yalnızca draft/review durumundaki deneme yayınlanabilir.');
    const vm = validateMock(mock, repo.ctx);
    if (!vm.ok) return sendValid(res, 422, vm.errors);
    const integrity = checkMockBlueprint(mock, repo.ctx);
    if (!integrity.ok) return sendValid(res, 422, integrity.errors);
    repo.updateMock(mock.id, { status: 'published', publishedAt: todayIso(), updatedAt: todayIso() });
    repo.addAuditEntry({ action: 'exam-publish', actorId: req.user.id, actorEmail: req.user.email, detail: `Deneme '${mock.id}' yayınlandı.` });
    return res.json({ ok: true, item: repo.getMock(mock.id) });
  });

  app.use('/api/exams', router);
}
