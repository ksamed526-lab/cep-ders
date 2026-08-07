import express from 'express';
import { requireAuth, sendErr, sendValid, parseBody } from './helpers.js';
import { validateQuestion } from '../validation.js';
import { todayIso } from '../local-repo.js';

const PREFIX = { turkce: 'tr', matematik: 'ma', tarih: 'ta', cografya: 'co', vatandaslik: 'va', 'guncel-bilgiler': 'gu' };

export function registerCurrentInfo(app, repo) {
  const router = express.Router();
  const editorRoles = ['admin', 'editor'];

  router.use(requireAuth(repo, ['admin', 'editor', 'user']));

  router.get('/', (req, res) => {
    const { currentStatus, period } = req.query;
    let items = repo.getCurrentInfo({ currentStatus, period });
    if (req.user.role === 'user') items = items.filter((c) => c.currentStatus === 'active');
    return res.json({ ok: true, items });
  });

  router.get('/:id', (req, res) => {
    const item = repo.getCurrentItem(req.params.id);
    if (!item) return sendErr(res, 404, 'Güncel bilgi bulunamadı.');
    return res.json({ ok: true, item });
  });

  router.post('/', requireAuth(repo, editorRoles), (req, res) => {
    const body = parseBody(req);
    if (body.subjectId !== 'guncel-bilgiler') {
      return sendErr(res, 422, "Güncel bilgi kaydı subjectId 'guncel-bilgiler' olmalı.");
    }
    const draft = {
      ...body,
      id: body.id || `q-kpss-gu-${String(repo.nextId('questionSeq')).padStart(4, '0')}`,
      version: body.version || 1,
      examId: body.examId || 'kpss-ortaogretim',
      sectionId: 'general-culture',
      type: 'single-choice',
      status: body.status && body.status !== 'published' ? body.status : 'draft',
      currentStatus: body.currentStatus || 'review',
      period: body.period || new Date().toISOString().slice(0, 7),
      factDate: body.factDate,
      validFrom: body.validFrom,
      validUntil: body.validUntil ?? null,
      reviewBy: body.reviewBy ?? null,
      createdAt: body.createdAt || todayIso(),
      updatedAt: todayIso(),
    };
    if (!draft.factDate || !draft.validFrom) return sendErr(res, 422, 'Güncel bilgi için factDate ve validFrom zorunludur.');
    const v = validateQuestion(draft, repo.ctx);
    if (!v.ok) return sendValid(res, 422, v.errors);
    repo.createCurrentInfo(draft);
    repo.addAuditEntry({ action: 'current-create', actorId: req.user.id, actorEmail: req.user.email, detail: `Güncel bilgi '${draft.id}' oluşturuldu.` });
    return res.status(201).json({ ok: true, item: repo.getCurrentItem(draft.id) });
  });

  router.patch('/:id', requireAuth(repo, editorRoles), (req, res) => {
    const item = repo.getCurrentItem(req.params.id);
    if (!item) return sendErr(res, 404, 'Güncel bilgi bulunamadı.');
    const next = { ...item, ...parseBody(req), id: item.id, updatedAt: todayIso() };
    if (item.status === 'published' && req.user.role === 'editor') return sendErr(res, 403, 'Yayınlanmış güncel bilgi editör tarafından düzenlenemez.');
    const v = validateQuestion(next, repo.ctx);
    if (!v.ok) return sendValid(res, 422, v.errors);
    repo.updateCurrentInfo(item.id, next);
    repo.addAuditEntry({ action: 'current-update', actorId: req.user.id, actorEmail: req.user.email, detail: `Güncel bilgi '${item.id}' güncellendi.` });
    return res.json({ ok: true, item: repo.getCurrentItem(item.id) });
  });

  // Geçerlilik sonu: aktif içerik arşive alınır.
  router.post('/:id/archive', requireAuth(repo, ['admin']), (req, res) => {
    const item = repo.getCurrentItem(req.params.id);
    if (!item) return sendErr(res, 404, 'Güncel bilgi bulunamadı.');
    repo.updateCurrentInfo(item.id, { currentStatus: 'expired', status: 'archived', validUntil: todayIso(), updatedAt: todayIso() });
    repo.addAuditEntry({ action: 'current-archive', actorId: req.user.id, actorEmail: req.user.email, detail: `Güncel bilgi '${item.id}' arşivlendi.` });
    return res.json({ ok: true, item: repo.getCurrentItem(item.id) });
  });

  app.use('/api/current-info', router);
}
