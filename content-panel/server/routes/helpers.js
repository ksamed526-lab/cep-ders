// Ortak yanıt/doğrulama yardımcıları.
export function sendErr(res, status, message) {
  return res.status(status).json({ ok: false, status, error: message });
}

export function sendValid(res, status, errors) {
  return res.status(status).json({ ok: false, status, errors });
}

export function requireAuth(repo, roles = []) {
  return (req, res, next) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return sendErr(res, 401, 'Kimlik doğrulaması gerekli.');
    const user = repo.getUserByToken(token);
    if (!user) return sendErr(res, 401, 'Geçersiz veya süresi dolmuş oturum.');
    if (roles.length && !roles.includes(user.role)) {
      return sendErr(res, 403, `Bu işlem için '${roles.join('/')}' rolü gerekli.`);
    }
    req.user = { id: user.id, email: user.email, name: user.name, role: user.role };
    req.token = token;
    return next();
  };
}

export function assertObject(body, fields, res) {
  for (const field of fields) {
    if (!(field in body)) {
      sendErr(res, 422, `Zorunlu alan '${field}' eksik.`);
      return false;
    }
  }
  return true;
}

export function parseBody(req) {
  return req.body && typeof req.body === 'object' ? req.body : {};
}
