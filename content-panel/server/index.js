// Cep Ders — İçerik Yönetim Paneli sunucu girişi.
// Yerel modda otomatik seed eder, Express API + (varsa) derlenmiş frontend'i sunar.
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { createRepo } from './repo.js';
import { registerAuth } from './routes/auth.js';
import { registerQuestions } from './routes/questions.js';
import { registerExams } from './routes/exams.js';
import { registerCurrentInfo } from './routes/current-info.js';
import { registerPublish } from './routes/publish.js';
import { registerBugs } from './routes/bugs.js';
import { registerMeta } from './routes/meta.js';
import { seed } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp(repoOverride) {
  const repo = repoOverride || createRepo();

  // Yerel mod: ilk çalıştırmada veritabanı boşsa otomatik seed.
  if (!repoOverride && config.mode === 'local' && repo.getUsers().length === 0) {
    seed();
    Object.assign(repo, createRepo());
  }

  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (req, res) => {
    return res.json({ ok: true, mode: config.mode, name: 'cep-ders-content-panel' });
  });

  registerAuth(app, repo);
  registerQuestions(app, repo);
  registerExams(app, repo);
  registerCurrentInfo(app, repo);
  registerPublish(app, repo);
  registerBugs(app, repo);
  registerMeta(app, repo);

  // API 404.
  app.use('/api', (req, res) => {
    return res.status(404).json({ ok: false, status: 404, error: `API ucu bulunamadı: ${req.method} ${req.path}` });
  });

  // Derlenmiş frontend'i sun.
  const distDir = path.join(__dirname, '..', 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^\/(?!api).*/, (req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    app.get('/', (req, res) => {
      res.send('Cep Ders İçerik Yönetim Paneli — geliştirme modunda `npm run dev` kullanın (Vite, 5173).');
    });
  }

  return app;
}

export function start() {
  const app = createApp();
  return app.listen(config.port, () => {
    console.log(`Cep Ders İçerik Yönetim Paneli (${config.mode} mod) — http://localhost:${config.port}`);
    if (config.mode === 'local') {
      console.log('  Demo kullanıcılar: admin@cepders.local / editor@cepders.local / user@cepders.local');
    }
  });
}

// Doğrudan çalıştırma (node server/index.js).
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  start();
}
