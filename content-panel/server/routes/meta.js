import express from 'express';
import { requireAuth } from './helpers.js';
import { todayIso } from '../local-repo.js';

export function registerMeta(app, repo) {
  const router = express.Router();

  // Panel genel bakış (dashboard).
  router.get('/dashboard', requireAuth(repo, ['admin', 'editor', 'user']), (req, res) => {
    const byStatus = {};
    for (const s of ['draft', 'review', 'published', 'corrected', 'archived']) {
      byStatus[s] = repo.getQuestions().filter((q) => q.status === s).length;
    }
    const mockByStatus = {};
    for (const s of ['draft', 'review', 'published', 'archived']) {
      mockByStatus[s] = repo.getMocks().filter((m) => m.status === s).length;
    }
    return res.json({
      ok: true,
      counts: {
        questions: repo.getQuestions().length,
        byStatus,
        mocks: repo.getMocks().length,
        mockByStatus,
        current: repo.getCurrentInfo().length,
        packs: repo.getPacks().length,
        reviewQueue: repo.getQuestions().filter((q) => q.status === 'review').length,
        openBugs: repo.getBugReports().filter((b) => b.status === 'open' || b.status === 'in_progress').length,
      },
      user: req.user,
      today: todayIso(),
    });
  });

  // Denetim kaydı (yalnızca admin).
  router.get('/audit', requireAuth(repo, ['admin']), (req, res) => {
    return res.json({ ok: true, items: repo.getAuditLog() });
  });

  // İnceleme kuyruğu + geçmiş (admin/editor).
  router.get('/reviews', requireAuth(repo, ['admin', 'editor']), (req, res) => {
    const queue = repo.getQuestions({ reviewQueue: true });
    const history = repo.getReviews();
    return res.json({ ok: true, queue, history });
  });

  // Müfredat ağacı (ders/konu seçiciler için).
  router.get('/curriculum', requireAuth(repo, ['admin', 'editor', 'user']), (req, res) => {
    return res.json({ ok: true, item: repo.getCurriculum() });
  });

  app.use('/api', router);
}
