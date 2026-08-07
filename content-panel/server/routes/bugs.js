import express from 'express';
import { requireAuth, sendErr, sendValid, parseBody } from './helpers.js';
import { validateQuestion } from '../validation.js';
import { todayIso } from '../local-repo.js';

const BUG_STATUSES = ['open', 'in_progress', 'fixed', 'closed'];

export function registerBugs(app, repo) {
  const router = express.Router();

  router.use(requireAuth(repo, ['admin', 'editor', 'user']));

  // Liste: admin tümünü, diğerleri yalnızca kendi bildirdiklerini görür.
  router.get('/', (req, res) => {
    let items = repo.getBugReports();
    if (req.user.role !== 'admin') items = items.filter((b) => b.reporterId === req.user.id);
    return res.json({ ok: true, items });
  });

  router.post('/', (req, res) => {
    const body = parseBody(req);
    const { title, description } = body;
    if (!title || !description) return sendErr(res, 422, 'title ve description zorunlu.');
    const report = {
      id: `bug-${repo.nextId('bugSeq')}`,
      title,
      description,
      questionId: body.questionId || null,
      examId: body.examId || null,
      appVersion: body.appVersion || null,
      device: body.device || null,
      status: 'open',
      reporterId: req.user.id,
      reporterEmail: req.user.email,
      createdAt: new Date().toISOString(),
      updatedAt: todayIso(),
    };
    repo.createBugReport(report);
    repo.addAuditEntry({ action: 'bug-create', actorId: req.user.id, actorEmail: req.user.email, detail: `Hata bildirimi '${report.id}' açıldı.` });
    return res.status(201).json({ ok: true, item: report });
  });

  // Güncelle (yalnızca admin): durum + ilgili soru + düzeltme notu.
  router.patch('/:id', requireAuth(repo, ['admin']), (req, res) => {
    const report = repo.getBugReports().find((b) => b.id === req.params.id);
    if (!report) return sendErr(res, 404, 'Hata bildirimi bulunamadı.');
    const patch = parseBody(req);
    if (patch.status && !BUG_STATUSES.includes(patch.status)) return sendValid(res, 422, [`Geçersiz durum '${patch.status}'.`]);
    const next = { ...report, ...patch, id: report.id, updatedAt: todayIso() };
    if (patch.questionId && !repo.getQuestion(patch.questionId)) return sendErr(res, 422, `Bilinmeyen soru '${patch.questionId}'.`);
    if (patch.status === 'fixed' && !report.questionId && !patch.questionId) {
      return sendErr(res, 422, "'fixed' durumu için bir soru ile ilişkilendirme gerekli (questionId).");
    }
    repo.updateBugReport(report.id, next);
    repo.addAuditEntry({ action: 'bug-update', actorId: req.user.id, actorEmail: req.user.email, detail: `Hata bildirimi '${report.id}' durumu '${next.status}'.` });
    return res.json({ ok: true, item: repo.getBugReports().find((b) => b.id === report.id) });
  });

  app.use('/api/bug-reports', router);
}
