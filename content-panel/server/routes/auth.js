import express from 'express';
import { verifyPassword } from '../local-repo.js';
import { requireAuth, sendErr } from './helpers.js';

export function registerAuth(app, repo) {
  const router = express.Router();

  router.post('/login', (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) return sendErr(res, 422, 'E-posta ve şifre zorunlu.');
    const user = repo.findUserByEmail(email);
    if (!user) return sendErr(res, 401, 'E-posta veya şifre hatalı.');
    if (!verifyPassword(password, user.salt, user.passwordHash)) return sendErr(res, 401, 'E-posta veya şifre hatalı.');
    const token = repo.createSession(user.id);
    return res.json({ ok: true, token, user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  });

  router.post('/logout', requireAuth(repo), (req, res) => {
    repo.deleteSession(req.token);
    repo.addAuditEntry({ action: 'logout', actorId: req.user.id, actorEmail: req.user.email, detail: 'Oturum kapatıldı.' });
    return res.status(204).end();
  });

  router.get('/me', requireAuth(repo), (req, res) => {
    return res.json({ ok: true, user: req.user });
  });

  app.use('/api/auth', router);
}
