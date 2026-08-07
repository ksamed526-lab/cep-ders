import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import type { Question } from '../types';

const DIFF_LABELS: Record<string, string> = { easy: 'Kolay', medium: 'Orta', hard: 'Zor' };

export function ReviewPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [queue, setQueue] = useState<Question[]>([]);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = () => {
    setMessage('');
    api.get<{ items: Question[] }>('/questions?status=review').then((r) => setQueue(r.items)).catch((e) => setError(e.message));
  };

  useEffect(() => {
    load();
  }, []);

  const act = async (id: string, action: string) => {
    setError('');
    try {
      await api.post(`/questions/${id}/review`, { action, comment: comments[id] || '' });
      setMessage(`Soru ${id} → ${action}`);
      setComments((c) => ({ ...c, [id]: '' }));
      load();
    } catch (e: any) {
      setError(e.message + (e.errors?.length ? ' — ' + e.errors.join(' | ') : ''));
    }
  };

  return (
    <>
      <h2>İnceleme Kuyruğu</h2>
      {error && <div className="error-box">{error}</div>}
      {message && <div className="ok-box">{message}</div>}
      {!isAdmin && (
        <div className="card">
          <p className="muted">
            Editor rolüyle soruları incelemeye sunabilirsiniz; onay/red yalnızca yönetici tarafından verilir.
          </p>
        </div>
      )}
      {queue.map((q) => (
        <div className="card" key={q.id}>
          <div className="row">
            <div className="col">
              <span className="mono">{q.id}</span>{' '}
              <span className="badge review">İncelemede</span>
            </div>
            <div className="col right">
              <span className="small">Zorluk: {DIFF_LABELS[q.difficulty] || q.difficulty}</span>
            </div>
          </div>
          <p>{q.prompt}</p>
          <table>
            <tbody>
              {q.options.map((o) => (
                <tr key={o.id}>
                  <td style={{ width: 40, fontWeight: o.id === q.correctOptionId ? 700 : 400 }}>
                    {o.id}
                    {o.id === q.correctOptionId && ' ✓'}
                  </td>
                  <td>{o.text}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="small muted">Açıklama: {q.explanation}</p>
          {isAdmin && (
            <div className="row" style={{ alignItems: 'center' }}>
              <div className="col">
                <input
                  placeholder="İnceleme notu (reddetmede zorunlu)"
                  value={comments[q.id] || ''}
                  onChange={(e) => setComments((c) => ({ ...c, [q.id]: e.target.value }))}
                />
              </div>
              <div className="col" style={{ maxWidth: 420 }}>
                <button onClick={() => act(q.id, 'approve')}>Onayla</button>{' '}
                <button className="danger" onClick={() => act(q.id, 'reject')}>Reddet</button>{' '}
                <button className="secondary" onClick={() => act(q.id, 'correct')}>Düzeltmeye Al</button>
              </div>
            </div>
          )}
        </div>
      ))}
      {queue.length === 0 && <div className="card">Kuyruk boş.</div>}
    </>
  );
}
