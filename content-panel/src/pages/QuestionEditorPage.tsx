import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import type { Question } from '../types';

interface Curriculum {
  sections: { id: string; name: string; subjectIds: string[] }[];
  subjects: { id: string; sectionId: string; name: string; topics: { id: string; name: string }[] }[];
}

const DIFFICULTIES = ['easy', 'medium', 'hard'];

export function QuestionEditorPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [curriculum, setCurriculum] = useState<Curriculum | null>(null);
  const [error, setError] = useState('');
  const [statusLabel, setStatusLabel] = useState('');

  const [subjectId, setSubjectId] = useState('turkce');
  const [topicId, setTopicId] = useState('');
  const [prompt, setPrompt] = useState('');
  const [options, setOptions] = useState(['', '', '', '', '']);
  const [correctOptionId, setCorrectOptionId] = useState('A');
  const [explanation, setExplanation] = useState('');
  const [difficulty, setDifficulty] = useState('easy');
  const [tags, setTags] = useState('');
  const [sourceInstitution, setSourceInstitution] = useState('Cep Ders — özgün içerik');
  const [sourceTitle, setSourceTitle] = useState('');
  const [sourceAccessedAt, setSourceAccessedAt] = useState(new Date().toISOString().slice(0, 10));

  const subjects = curriculum?.subjects || [];
  const topics = useMemo(() => subjects.find((s) => s.id === subjectId)?.topics || [], [subjects, subjectId]);

  useEffect(() => {
    api.get<{ item: Curriculum }>('/curriculum').then((r) => {
      setCurriculum(r.item);
      if (!topicId && r.item.subjects.length) {
        setTopicId(r.item.subjects[0].topics[0]?.id || '');
      }
    }).catch((e) => setError(e.message));
    if (isEdit) {
      api.get<{ item: Question }>(`/questions/${id}`).then((r) => {
        setStatusLabel(r.item.status);
        setSubjectId(r.item.subjectId);
        setTopicId(r.item.topicId);
        setPrompt(r.item.prompt);
        setOptions(r.item.options.map((o) => o.text));
        setCorrectOptionId(r.item.correctOptionId);
        setExplanation(r.item.explanation);
        setDifficulty(r.item.difficulty);
        setTags((r.item.tags || []).join(', '));
        setSourceInstitution(r.item.source?.institution || '');
        setSourceTitle(r.item.source?.title || '');
        setSourceAccessedAt(r.item.source?.accessedAt || '');
      }).catch((e) => setError(e.message));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const body: Record<string, unknown> = {
      subjectId,
      topicId,
      prompt,
      options: ['A', 'B', 'C', 'D', 'E'].map((optId, i) => ({ id: optId, text: options[i] })),
      correctOptionId,
      explanation,
      difficulty,
      tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      source: {
        institution: sourceInstitution,
        title: sourceTitle || null,
        url: null,
        publishedAt: null,
        accessedAt: sourceAccessedAt,
      },
    };
    try {
      if (isEdit) {
        await api.patch(`/questions/${id}`, body);
      } else {
        await api.post('/questions', body);
      }
      navigate('/sorular');
    } catch (err) {
      const e = err as ApiError;
      setError(e.message + (e.errors?.length ? ' — ' + e.errors.join(' | ') : ''));
    }
  };

  return (
    <>
      <h2>{isEdit ? 'Soruyu Düzenle' : 'Yeni Soru'}</h2>
      {isEdit && statusLabel && (
        <div className="card">
          Durum: <span className={`badge ${statusLabel}`}>{statusLabel}</span>
        </div>
      )}
      {error && <div className="error-box">{error}</div>}
      <form onSubmit={save}>
        <div className="card">
          <div className="row">
            <div className="col">
              <label>Ders</label>
              <select value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setTopicId(''); }}>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="col">
              <label>Konu</label>
              <select value={topicId} onChange={(e) => setTopicId(e.target.value)}>
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <div className="col">
              <label>Zorluk</label>
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div className="col">
              <label>Etiketler (virgülle)</label>
              <input value={tags} onChange={(e) => setTags(e.target.value)} />
            </div>
          </div>

          <label>Soru Kökü</label>
          <textarea rows={3} value={prompt} onChange={(e) => setPrompt(e.target.value)} />

          <label>Seçenekler</label>
          {options.map((opt, i) => (
            <div className="row" key={i} style={{ marginBottom: 6 }}>
              <div className="col" style={{ maxWidth: 40 }}>
                <input value={'ABCDE'[i]} readOnly style={{ textAlign: 'center', fontWeight: 700 }} />
              </div>
              <div className="col">
                <input value={opt} onChange={(e) => setOptions(options.map((o, j) => (j === i ? e.target.value : o)))} />
              </div>
              <div className="col" style={{ maxWidth: 130, display: 'flex', alignItems: 'center' }}>
                <label style={{ margin: 0 }}>
                  <input
                    type="radio"
                    name="correct"
                    checked={correctOptionId === 'ABCDE'[i]}
                    onChange={() => setCorrectOptionId('ABCDE'[i])}
                  />{' '}
                  Doğru cevap
                </label>
              </div>
            </div>
          ))}

          <label>Açıklama (gerekçe)</label>
          <textarea rows={3} value={explanation} onChange={(e) => setExplanation(e.target.value)} />

          <div className="row">
            <div className="col">
              <label>Kaynak (yayın için zorunlu)</label>
              <input value={sourceInstitution} onChange={(e) => setSourceInstitution(e.target.value)} placeholder="Kurum / kuruluş" />
            </div>
            <div className="col">
              <label>Kaynak başlığı</label>
              <input value={sourceTitle} onChange={(e) => setSourceTitle(e.target.value)} />
            </div>
            <div className="col">
              <label>Erişim tarihi</label>
              <input type="date" value={sourceAccessedAt} onChange={(e) => setSourceAccessedAt(e.target.value)} />
            </div>
          </div>

          <div className="mt">
            <button type="submit">{isEdit ? 'Kaydet' : 'Oluştur'}</button>{' '}
            <button type="button" className="secondary" onClick={() => navigate('/sorular')}>Vazgeç</button>
          </div>
        </div>
      </form>
    </>
  );
}
