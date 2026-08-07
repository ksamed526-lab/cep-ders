import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import type { BugReport } from '../types';

const STATUS_LABELS: Record<string, string> = {
  open: 'Açık',
  in_progress: 'İşlemde',
  fixed: 'Düzeltildi',
  closed: 'Kapalı',
};

export function BugReportsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [items, setItems] = useState<BugReport[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', questionId: '' });

  const load = () => {
    api.get<{ items: BugReport[] }>('/bug-reports').then((r) => setItems(r.items)).catch((e) => setError(e.message));
  };

  useEffect(() => {
    load();
  }, []);

  const create = async () => {
    setError('');
    try {
      await api.post('/bug-reports', {
        title: form.title,
        description: form.description,
        questionId: form.questionId || null,
      });
      setForm({ title: '', description: '', questionId: '' });
      setCreating(false);
      load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const setStatus = async (b: BugReport, status: string) => {
    setError('');
    setMessage('');
    try {
      let questionId = b.questionId;
      if (status === 'fixed' && !questionId) {
        const entered = window.prompt('Düzeltilen sorunun kimliği (zorunlu):');
        if (!entered) return;
        questionId = entered;
      }
      await api.patch(`/bug-reports/${b.id}`, status === 'fixed' ? { status, questionId } : { status });
      setMessage(`${b.id} → ${status}`);
      load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <>
      <h2>Hata Bildirimleri</h2>
      {error && <div className="error-box">{error}</div>}
      {message && <div className="ok-box">{message}</div>}

      <div className="card">
        <h3>Bildirim Oluştur</h3>
        {!creating ? (
          <button onClick={() => setCreating(true)}>Yeni Bildirim</button>
        ) : (
          <>
            <label>Başlık</label>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <label>Açıklama</label>
            <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <label>İlgili soru kimliği (opsiyonel, 'fixed' için zorunlu)</label>
            <input value={form.questionId} onChange={(e) => setForm({ ...form, questionId: e.target.value })} placeholder="q-kpss-tr-0001" />
            <div className="mt">
              <button onClick={create}>Gönder</button>{' '}
              <button className="secondary" onClick={() => setCreating(false)}>Vazgeç</button>
            </div>
          </>
        )}
      </div>

      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Kimlik</th>
              <th>Başlık</th>
              <th>Durum</th>
              <th>Tarih</th>
              <th>İşlemler</th>
            </tr>
          </thead>
          <tbody>
            {items.map((b) => (
              <tr key={b.id}>
                <td className="mono">{b.id}</td>
                <td>
                  {b.title}
                  <div className="small muted">{b.description}</div>
                  {b.questionId && <div className="small mono">soru: {b.questionId}</div>}
                  {b.reporterEmail && <div className="small muted">bildiren: {b.reporterEmail}</div>}
                </td>
                <td>
                  <span className={`badge ${b.status}`}>{STATUS_LABELS[b.status] || b.status}</span>
                </td>
                <td className="small">{b.createdAt}</td>
                <td>
                  {isAdmin && b.status === 'open' && <button className="sm" onClick={() => setStatus(b, 'in_progress')}>İşleme Al</button>}{' '}
                  {isAdmin && (b.status === 'open' || b.status === 'in_progress') && (
                    <button className="sm secondary" onClick={() => setStatus(b, 'fixed')}>Düzeltildi</button>
                  )}{' '}
                  {isAdmin && b.status === 'fixed' && <button className="sm secondary" onClick={() => setStatus(b, 'closed')}>Kapat</button>}
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={5} className="muted">Bildirim yok.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
