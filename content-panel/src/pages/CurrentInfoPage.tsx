import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import type { CurrentInfo } from '../types';

const STATUS_LABELS: Record<string, string> = {
  draft: 'Taslak',
  review: 'İncelemede',
  published: 'Yayınlanmış',
  corrected: 'Düzeltme',
  archived: 'Arşiv',
};

const CURRENT_LABELS: Record<string, string> = { active: 'Aktif', review: 'İncelemede', expired: 'Süresi doldu' };

interface Curriculum {
  sections: { id: string; name: string; subjectIds: string[] }[];
  subjects: { id: string; sectionId: string; name: string; topics: { id: string; name: string }[] }[];
}

export function CurrentInfoPage() {
  const { user } = useAuth();
  const canEdit = user?.role === 'admin' || user?.role === 'editor';
  const [items, setItems] = useState<CurrentInfo[]>([]);
  const [curriculum, setCurriculum] = useState<Curriculum | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [editorId, setEditorId] = useState<string | null>(null);
  const [form, setForm] = useState({
    topicId: '',
    prompt: '',
    explanation: '',
    difficulty: 'easy',
    factDate: new Date().toISOString().slice(0, 10),
    validFrom: new Date().toISOString().slice(0, 10),
    validUntil: '',
    period: new Date().toISOString().slice(0, 7),
    currentStatus: 'review',
    sourceInstitution: 'Cep Ders — özgün içerik',
    sourceTitle: '',
    tags: '',
  });

  const topics = useMemo(
    () => curriculum?.subjects.find((s) => s.id === 'guncel-bilgiler')?.topics || [],
    [curriculum],
  );

  const load = () => {
    api.get<{ items: CurrentInfo[] }>('/current-info').then((r) => setItems(r.items)).catch((e) => setError(e.message));
  };

  useEffect(() => {
    load();
    api.get<{ item: Curriculum }>('/curriculum').then((r) => setCurriculum(r.item)).catch(() => {});
  }, []);

  const startEdit = (ci?: CurrentInfo) => {
    setEditorId(ci?.id || null);
    setForm(
      ci
        ? {
            topicId: ci.topicId || '',
            prompt: ci.prompt,
            explanation: ci.explanation || '',
            difficulty: ci.difficulty,
            factDate: ci.factDate || '',
            validFrom: ci.validFrom || '',
            validUntil: ci.validUntil || '',
            period: ci.period || new Date().toISOString().slice(0, 7),
            currentStatus: ci.currentStatus || 'review',
            sourceInstitution: ci.source?.institution || 'Cep Ders — özgün içerik',
            sourceTitle: ci.source?.title || '',
            tags: (ci.tags || []).join(', '),
          }
        : {
            topicId: topics[0]?.id || '',
            prompt: '',
            explanation: '',
            difficulty: 'easy',
            factDate: new Date().toISOString().slice(0, 10),
            validFrom: new Date().toISOString().slice(0, 10),
            validUntil: '',
            period: new Date().toISOString().slice(0, 7),
            currentStatus: 'review',
            sourceInstitution: 'Cep Ders — özgün içerik',
            sourceTitle: '',
            tags: '',
          },
    );
  };

  const save = async () => {
    setError('');
    const body = {
      subjectId: 'guncel-bilgiler',
      topicId: form.topicId,
      prompt: form.prompt,
      explanation: form.explanation,
      difficulty: form.difficulty,
      factDate: form.factDate,
      validFrom: form.validFrom,
      validUntil: form.validUntil || null,
      period: form.period,
      currentStatus: form.currentStatus,
      tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
      source: { institution: form.sourceInstitution, title: form.sourceTitle || null, url: null, publishedAt: null, accessedAt: new Date().toISOString().slice(0, 10) },
    };
    try {
      if (editorId) await api.patch(`/current-info/${editorId}`, body);
      else await api.post('/current-info', body);
      setEditorId(null);
      setMessage('Kaydedildi.');
      load();
    } catch (e: any) {
      setError(e.message + (e.errors?.length ? ' — ' + e.errors.join(' | ') : ''));
    }
  };

  const setStatus = async (id: string, status: string) => {
    setError('');
    try {
      await api.patch(`/current-info/${id}`, { status });
      setMessage(`${id} → ${status}`);
      load();
    } catch (e: any) {
      setError(e.message + (e.errors?.length ? ' — ' + e.errors.join(' | ') : ''));
    }
  };

  const archive = async (id: string) => {
    setError('');
    try {
      await api.post(`/current-info/${id}/archive`, {});
      setMessage(`${id} arşivlendi.`);
      load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <>
      <h2>Güncel Bilgiler</h2>
      {error && <div className="error-box">{error}</div>}
      {message && <div className="ok-box">{message}</div>}

      {editorId !== null && (
        <div className="card">
          <h3>{editorId ? 'Düzenle' : 'Yeni Güncel Bilgi'}</h3>
          <div className="row">
            <div className="col">
              <label>Konu</label>
              <select value={form.topicId} onChange={(e) => setForm({ ...form, topicId: e.target.value })}>
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <div className="col">
              <label>Zorluk</label>
              <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}>
                <option value="easy">Kolay</option>
                <option value="medium">Orta</option>
                <option value="hard">Zor</option>
              </select>
            </div>
            <div className="col">
              <label>Geçerli statü</label>
              <select value={form.currentStatus} onChange={(e) => setForm({ ...form, currentStatus: e.target.value })}>
                <option value="review">İncelemede</option>
                <option value="active">Aktif</option>
              </select>
            </div>
            <div className="col">
              <label>Dönem (yyyy-aa)</label>
              <input value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })} />
            </div>
          </div>
          <label>Soru Kökü / İçerik</label>
          <textarea rows={3} value={form.prompt} onChange={(e) => setForm({ ...form, prompt: e.target.value })} />
          <label>Açıklama</label>
          <textarea rows={2} value={form.explanation} onChange={(e) => setForm({ ...form, explanation: e.target.value })} />
          <div className="row">
            <div className="col">
              <label>Olay tarihi (factDate)</label>
              <input type="date" value={form.factDate} onChange={(e) => setForm({ ...form, factDate: e.target.value })} />
            </div>
            <div className="col">
              <label>Geçerli başlangıç (validFrom)</label>
              <input type="date" value={form.validFrom} onChange={(e) => setForm({ ...form, validFrom: e.target.value })} />
            </div>
            <div className="col">
              <label>Geçerlilik bitişi (opsiyonel)</label>
              <input type="date" value={form.validUntil} onChange={(e) => setForm({ ...form, validUntil: e.target.value })} />
            </div>
            <div className="col">
              <label>Etiketler</label>
              <input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
            </div>
          </div>
          <div className="row">
            <div className="col">
              <label>Kaynak kurum</label>
              <input value={form.sourceInstitution} onChange={(e) => setForm({ ...form, sourceInstitution: e.target.value })} />
            </div>
            <div className="col">
              <label>Kaynak başlığı</label>
              <input value={form.sourceTitle} onChange={(e) => setForm({ ...form, sourceTitle: e.target.value })} />
            </div>
          </div>
          <div className="mt">
            <button onClick={save}>Kaydet</button>{' '}
            <button className="secondary" onClick={() => setEditorId(null)}>Vazgeç</button>
          </div>
        </div>
      )}

      {canEdit && editorId === null && (
        <div className="card">
          <button onClick={() => startEdit()}>Yeni Güncel Bilgi</button>
        </div>
      )}

      {items.map((ci) => (
        <div className="card" key={ci.id}>
          <div className="row">
            <div className="col">
              <h3 style={{ margin: 0 }}>{ci.prompt}</h3>
              <div className="small muted">
                <span className="mono">{ci.id}</span> • <span className={`badge ${ci.status}`}>{STATUS_LABELS[ci.status] || ci.status}</span>{' '}
                <span className={`badge ${ci.currentStatus}`}>{CURRENT_LABELS[ci.currentStatus || ''] || ci.currentStatus}</span>
                {ci.period && <span> • dönem: {ci.period}</span>}
                {ci.validUntil && <span> • geçerlilik: {ci.validUntil}</span>}
              </div>
            </div>
            <div className="col right">
              {canEdit && ci.status === 'draft' && (
                <button className="sm secondary" onClick={() => startEdit(ci)}>Düzenle</button>
              )}{' '}
              {canEdit && ci.status === 'draft' && (
                <button className="sm" onClick={() => setStatus(ci.id, 'review')}>İncelemeye Sun</button>
              )}{' '}
              {user?.role === 'admin' && ci.status === 'review' && (
                <>
                  <button className="sm" onClick={() => setStatus(ci.id, 'published')}>Onayla</button>{' '}
                  <button className="sm danger" onClick={() => setStatus(ci.id, 'draft')}>Reddet</button>
                </>
              )}{' '}
              {user?.role === 'admin' && (ci.status === 'published' || ci.status === 'review') && (
                <button className="sm secondary" onClick={() => archive(ci.id)}>Arşivle</button>
              )}
            </div>
          </div>
          {ci.explanation && <p className="small muted">Açıklama: {ci.explanation}</p>}
        </div>
      ))}
      {items.length === 0 && <div className="card">Kayıt yok.</div>}
    </>
  );
}
