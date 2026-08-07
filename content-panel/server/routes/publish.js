import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { requireAuth, sendErr, parseBody } from './helpers.js';
import { performPublish, collectAndValidateRelease, loadPublishedManifest, nextVersion } from '../publish.js';

export function registerPublish(app, repo) {
  const router = express.Router();

  router.use(requireAuth(repo, ['admin', 'editor', 'user']));

  // Yayın durumu özeti (manifest, paketler, aday sayıları).
  router.get('/status', (req, res) => {
    const published = loadPublishedManifest();
    const questionCounts = {};
    for (const s of ['draft', 'review', 'published', 'corrected', 'archived']) {
      questionCounts[s] = repo.getQuestions().filter((q) => q.status === s).length;
    }
    const packPreview = repo.getPacks().map((p) => ({ ...p }));
    const candidates = {
      publishedQuestions: repo.getQuestions().filter((q) => q.status === 'published').length,
      reviewQueue: repo.getQuestions().filter((q) => q.status === 'review').length,
      publishedMocks: repo.getMocks().filter((m) => m.status === 'published').length,
      activeCurrent: repo.getCurrentInfo().filter((c) => c.currentStatus === 'active').length,
    };
    return res.json({
      ok: true,
      mode: config.mode,
      manifest: published,
      packs: packPreview,
      candidates,
      questionCounts,
    });
  });

  // Kuru çalıştırma: seçimleri doğrula ama yayınlama.
  router.post('/dry-run', requireAuth(repo, ['admin']), (req, res) => {
    const body = parseBody(req);
    const result = collectAndValidateRelease(repo, body);
    if (!result.ok) return res.status(422).json({ ok: false, status: 422, errors: result.errors });
    return res.json({ ok: true, preview: { questions: result.questions.length, mocks: result.mocks.length, current: result.current.length } });
  });

  // Yayınla (yalnızca admin).
  router.post('/', requireAuth(repo, ['admin']), (req, res) => {
    const body = parseBody(req);
    const result = performPublish(repo, body, req.user);
    if (!result.ok) return res.status(result.status || 422).json({ ok: false, status: result.status || 422, errors: result.errors });
    return res.status(201).json({ ok: true, release: result.release, files: { bundle: result.bundleFile, manifest: result.manifestFile, zip: result.zipFile } });
  });

  // Yayınlanmış paket dosyaları listesi.
  router.get('/bundles', (req, res) => {
    const bundleFiles = fs.existsSync(config.paths.bundlesDir)
      ? fs.readdirSync(config.paths.bundlesDir).filter((f) => f.endsWith('.zip'))
      : [];
    return res.json({ ok: true, bundles: bundleFiles });
  });

  // Bir sonraki sürüm önerisi (kuru bilgi).
  router.get('/next-version', (req, res) => {
    const packageId = req.query.packageId || 'core-kpss-ortaogretim';
    return res.json({ ok: true, packageId, nextVersion: nextVersion(repo.getPacks(), packageId) });
  });

  // Manifest indirme.
  router.get('/manifest/download', (req, res) => {
    const file = path.join(config.paths.publishedDir, 'content-manifest.json');
    if (!fs.existsSync(file)) return sendErr(res, 404, 'Henüz yayın yapılmadı.');
    return res.download(file, 'content-manifest.json');
  });

  app.use('/api/publish', router);
}
