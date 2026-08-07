import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import type { Question } from '../types';

const STATUS_LABELS: Record<string, string> = {
  draft: 'Taslak',
  review: 'İncelemede',
  published: 'Yayınlanmış',
  corrected: 'Düzeltme',
  archived: 'Arşiv',
};

interface Curriculum {
  sections: { id: string; name: string; subjectIds: string[] }[];
  subjects: { id: string; sectionId: string; name: string; topics: { id: string; name: string }[] }[];
}

export function QuestionsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Question[]>([]);
  const [curriculum, setCurriculum] = useState<Curriculum | null>(null);
  const [status, setStatus] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importFormat, setImportFormat] = useState<'csv' | 'json'>('csv');
  const [importResult, setImportResult] = useState('');

  const isEditor = user?.role === 'admin' || user?.role === 'editor';

  const doImport = async () => {
    setError('');
    setImportResult('');
    try {
      const r = await api.post<{ ok: boolean; created: string[]; skipped: number; errors: string[] }>('/questions/import', {
        format: importFormat,
        data: importFormat === 'csv' ? importText : undefined,
        items: importFormat === 'json' ? JSON.parse(importText) : undefined,
      });
      if (r.created?.length) setImportResult(`${r.created.length} soru oluşturuldu${r.skipped ? `, ${r.skipped} atlandı` : ''}.`);
      if (r.errors?.length) setError(r.errors.join(' | '));
      setImportOpen(false);
      setImportText('');
      load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const load = () => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (subjectId) params.set('subjectId', subjectId);
    if (search) params.set('q', search);
    api
      .get<{ items: Question[] }>(`/questions?${params.toString()}`)
      .then((r) => setItems(r.items))
      .catch((e) => setError(e.message));
  };

  useEffect(() => {
    load();
    api.get<{ item: Curriculum }>('/curriculum').then((r) => setCurriculum(r.item)).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const subjectName = useMemo(() => {
    const m = new Map((curriculum?.subjects || []).map((s) => [s.id, s.name]));
    return m;
  }, [curriculum]);

  const review = async (id: string, action: string, comment?: string) => {
    setError('');
    try {
      await api.post(`/questions/${id}/review`, { action, comment });
      load();
    } catch (e: any) {
      setError(e.message + (e.errors?.length ? ' — ' + e.errors.join(' | ') : ''));
    }
  };

  return (
    <>
      <h2>Soru Yönetimi</h2>
      {error && <div className="error-box">{error}</div>}
      <div className="card">
        <div className="row">
          <div className="col">
            <label>Durum</label>
            <select value={status} onChange={(e) => { setStatus(e.target.value); setTimeout(load, 0); }}>
              <option value="">Tümü</option>
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
          <div className="col">
            <label>Ders</label>
            <select value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setTimeout(load, 0); }}>
              <option value="">Tümü</option>
              {(curriculum?.subjects || []).map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="col">
            <label>Arama</label>
            <input value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} placeholder="Soru metni ara" />
          </div>
          <div className="col" style={{ maxWidth: 120, display: 'flex', alignItems: 'flex-end' }}>
            <button className="secondary" onClick={load}>Filtrele</button>
          </div>
        </div>
      </div>

      {isEditor && (
        <div className="mt">
          <Link to="/sorular/yeni">
            <button>Yeni Soru</button>
          </Link>{' '}
          <button className="secondary" onClick={() => setImportOpen((v) => !v)}>
            {importOpen ? 'İçe Aktarmayı Kapat' : 'CSV / JSON İçe Aktar'}
          </button>
        </div>
      )}

      {importOpen && (
        <div className="card">
          <h3>Toplu İçe Aktarma</h3>
          {importResult && <div className="ok-box">{importResult}</div>}
          <div className="row">
            <div className="col" style={{ maxWidth: 240 }}>
              <label>Biçim</label>
              <select value={importFormat} onChange={(e) => setImportFormat(e.target.value as 'csv' | 'json')}>
                <option value="csv">CSV</option>
                <option value="json">JSON</option>
              </select>
            </div>
          </div>
          {importFormat === 'csv' ? (
            <>
              <label>CSV başlıkları</label>
              <div className="small mono">subjectId,topicId,prompt,optionA,optionB,optionC,optionD,optionE,correctOptionId,explanation,difficulty</div>
            </>
          ) : (
            <label>JSON (soru nesneleri dizisi)</label>
          )}
          <textarea
            rows={6}
            className="mono"
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={importFormat === 'csv' ? 'subjectId,topicId,prompt,optionA,...\nturkce,paragraf,Soru metni?,A,B,C,D,E,C,Açıklama,easy' : '[{"subjectId":"turkce","topicId":"paragraf","prompt":"...","options":[{"id":"A","text":"..."}],"correctOptionId":"A","explanation":"...","difficulty":"easy"}]'}
          />
          <div className="mt">
            <button onClick={doImport}>İçe Aktar</button>{' '}
            <button className="secondary" onClick={() => setImportOpen(false)}>Vazgeç</button>
          </div>
        </div>
      )}

      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Kimlik</th>
              <th>Ders / Konu</th>
              <th>Soru</th>
              <th>Zorluk</th>
              <th>Durum</th>
              <th>İşlemler</th>
            </tr>
          </thead>
          <tbody>
            {items.map((q) => (
              <tr key={q.id}>
                <td className="mono">{q.id}</td>
                <td>
                  {subjectName.get(q.subjectId) || q.subjectId}
                  <br />
                  <span className="muted small">{q.topicId}</span>
                </td>
                <td style={{ maxWidth: 320 }}>{q.prompt}</td>
                <td>{q.difficulty}</td>
                <td>
                  <span className={`badge ${q.status}`}>{STATUS_LABELS[q.status] || q.status}</span>
                </td>
                <td>
                  {isEditor && q.status !== 'published' && (
                    <Link to={`/sorular/${q.id}/duzenle`}>
                      <button className="secondary sm">Düzenle</button>
                    </Link>
                  )}{' '}
                  {isEditor && q.status === 'draft' && (
                    <button className="sm" onClick={() => review(q.id, 'submit')}>İncelemeye Sun</button>
                  )}{' '}
                  {user?.role === 'admin' && q.status === 'review' && (
                    <>
                      <button className="sm" onClick={() => review(q.id, 'approve')}>Onayla</button>{' '}
                      <button className="sm danger" onClick={() => review(q.id, 'reject', 'Uygun değil')}>Reddet</button>
                    </>
                  )}{' '}
                  {user?.role === 'admin' && q.status === 'published' && (
                    <button className="sm secondary" onClick={() => review(q.id, 'correct')}>Düzeltmeye Al</button>
                  )}{' '}
                  {user?.role === 'admin' && (q.status === 'published' || q.status === 'corrected') && (
                    <button className="sm secondary" onClick={() => review(q.id, 'archive')}>Arşivle</button>
                  )}
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={6} className="muted">Kayıt yok.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
