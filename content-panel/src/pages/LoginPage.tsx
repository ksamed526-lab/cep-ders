import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { ApiError } from '../api/client';

export function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Giriş başarısız.');
    }
  };

  return (
    <div className="main" style={{ maxWidth: 420, margin: '60px auto' }}>
      <div className="card">
        <h2>Cep Ders — İçerik Yönetim Paneli</h2>
        <p className="muted small">E-posta ve şifrenizle giriş yapın.</p>
        {error && <div className="error-box">{error}</div>}
        <form onSubmit={submit}>
          <label>E-posta</label>
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="username" />
          <label>Şifre</label>
          <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="current-password" />
          <div className="mt">
            <button type="submit">Giriş</button>
          </div>
        </form>
      </div>
    </div>
  );
}
