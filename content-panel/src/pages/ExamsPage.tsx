import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import type { Exam, ExamDef } from '../types';

const STATUS_LABELS: Record<string, string> = {
  draft: 'Taslak',
  review: 'İncelemede',
  published: 'Yayınlanmış',
  corrected: 'Düzeltme',
  archived: 'Arşiv',
};

export function ExamsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const canEdit = isAdmin || user?.role === 'editor';
  const [exams, setExams] = useState<Exam[]>([]);
  const [defs, setDefs] = useState<ExamDef[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [creating, setCreating] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');

  const load = () => {
    api.get<{ items: Exam[] }>('/exams').then((r) => setExams(r.items)).catch((e) => setError(e.message));
    api.get<{ items: ExamDef[] }>('/exams/definitions').then((r) => setDefs(r.items)).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const create = async () => {
    setError('');
    try {
      await api.post('/exams/build', { examId: 'kpss-ortaogretim', title: draftTitle || undefined });
      setDraftTitle('');
      setCreating(false);
      setMessage('Deneme iskeleti oluşturuldu.');
      load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const fill = async (id: string) => {
    setError('');
    setMessage('');
    try {
      const r = await api.post<{ item: Exam; count: number }>(`/exams/${id}/fill`);
      setMessage(`Deneme dolduruldu (${r.item.questionIds.length} soru).`);
      load();
    } catch (e: any) {
      setError(e.message + (e.errors?.length ? ' — ' + e.errors.join(' | ') : ''));
    }
  };

  const publish = async (id: string) => {
    setError('');
    setMessage('');
    try {
      const r = await api.post<{ item: Exam }>(`/exams/${id}/publish`);
      setMessage(`Deneme yayınlandı (${r.item.id}).`);
      load();
    } catch (e: any) {
      setError(e.message + (e.errors?.length ? ' — ' + e.errors.join(' | ') : ''));
    }
  };

  const def = defs[0];

  return (
    <>
      <h2>Deneme Oluşturucu</h2>
      {error && <div className="error-box">{error}</div>}
      {message && <div className="ok-box">{message}</div>}

      {def && (
        <div className="card">
          <h3 style={{ margin: 0 }}>{def.title}</h3>
          <div className="small muted">
            {def.durationMinutes} dk • {def.totalQuestionCount} soru •{' '}
            {def.subjects.map((s) => `${s.name}: ${s.questionCount}`).join(' / ')}
          </div>
        </div>
      )}

      <div className="card">
        <h3>Yeni Deneme Taslağı</h3>
        {!creating ? (
          <button onClick={() => setCreating(true)}>Taslak Oluştur</button>
        ) : (
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <div className="col">
              <label>Deneme adı (opsiyonel)</label>
              <input value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} placeholder="Örn: 2024 Ortaöğretim Denemesi" />
            </div>
            <div className="col" style={{ maxWidth: 240 }}>
              <button onClick={create}>Oluştur</button>{' '}
              <button className="secondary" onClick={() => setCreating(false)}>Vazgeç</button>
            </div>
          </div>
        )}
      </div>

      {exams.map((ex) => (
        <div className="card" key={ex.id}>
          <div className="row">
            <div className="col">
              <h3 style={{ margin: 0 }}>{ex.title}</h3>
              <div className="small muted">
                <span className="mono">{ex.id}</span> • sıra: {ex.sequence} •{' '}
                <span className={`badge ${ex.status}`}>{STATUS_LABELS[ex.status] || ex.status}</span>{' '}
                <span>{ex.questionIds.length} soru</span>
                {ex.publishedAt && <span> • yayın: {ex.publishedAt}</span>}
              </div>
            </div>
            <div className="col right">
              {canEdit && ex.status === 'draft' && (
                <>
                  <button onClick={() => fill(ex.id)}>Bankadan Doldur</button>{' '}
                  <button className="secondary" onClick={() => publish(ex.id)}>Yayınla</button>
                </>
              )}
              {isAdmin && ex.status === 'review' && <button onClick={() => publish(ex.id)}>Yayınla</button>}
            </div>
          </div>
          {ex.integrity && !ex.integrity.ok && (
            <div className="error-box mt">
              Bütünlük raporu:
              <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                {ex.integrity.errors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </div>
          )}
          {ex.integrity && ex.integrity.ok && ex.questionIds.length > 0 && (
            <div className="ok-box mt">Bütünlük raporu: blueprinte uygun.</div>
          )}
        </div>
      ))}
      {exams.length === 0 && <div className="card">Henüz deneme yok.</div>}
    </>
  );
}
