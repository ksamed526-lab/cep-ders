import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { CurrentInfo, Exam } from '../types';

interface ManifestEntry {
  packageId: string;
  version: string;
  publishedAt?: string;
  createdAt?: string;
  questionCount: number;
  mockCount: number;
  currentInfoCount: number;
  status: string;
  bundle?: string;
}

interface PublishResult {
  ok: boolean;
  release?: { packageId: string; version: string; questionCount: number; mockCount: number; currentInfoCount: number };
  files?: { bundle: string; manifest: string; zip: string };
  errors?: string[];
}

interface Preview {
  questions: number;
  mocks: number;
  current: number;
}

export function PublishPage() {
  const [mocks, setMocks] = useState<Exam[]>([]);
  const [manifest, setManifest] = useState<ManifestEntry[]>([]);
  const [activeCurrentIds, setActiveCurrentIds] = useState<string[]>([]);
  const [selectedMocks, setSelectedMocks] = useState<string[]>([]);
  const [includeCurrent, setIncludeCurrent] = useState(true);
  const [packageId, setPackageId] = useState('core-kpss-ortaogretim');
  const [version, setVersion] = useState('0.1.0');
  const [packageType, setPackageType] = useState('core');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [result, setResult] = useState<PublishResult | null>(null);

  const load = () => {
    setError('');
    api
      .get<{ manifest: { packages: ManifestEntry[] }; candidates: { publishedQuestions: number; activeCurrent: number } }>('/publish/status')
      .then((r) => {
        setManifest(r.manifest?.packages || []);
      })
      .catch((e) => setError(e.message));
    api.get<{ items: Exam[] }>('/exams?status=published').then((r) => setMocks(r.items)).catch(() => {});
    api
      .get<{ items: CurrentInfo[] }>('/current-info')
      .then((r) => setActiveCurrentIds(r.items.filter((c) => c.currentStatus === 'active').map((c) => c.id)))
      .catch(() => {});
    api.get<{ packageId: string; nextVersion: string }>('/publish/next-version?packageId=core-kpss-ortaogretim')
      .then((r) => setVersion(r.nextVersion))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const buildBody = () => ({
    packageId,
    version,
    packageType,
    examIds: ['kpss-ortaogretim'],
    questionIds: [],
    mockIds: selectedMocks,
    currentIds: includeCurrent ? activeCurrentIds : [],
    releaseNotes: releaseNotes || null,
  });

  const dryRun = async () => {
    setError('');
    setResult(null);
    setPreview(null);
    try {
      const r = await api.post<{ ok: boolean; preview?: Preview; errors?: string[] }>('/publish/dry-run', buildBody());
      if (!r.ok) {
        setError((r.errors || []).join(' | '));
        return;
      }
      setPreview(r.preview || null);
    } catch (e: any) {
      setError(e.message + (e.errors?.length ? ' — ' + e.errors.join(' | ') : ''));
    }
  };

  const publish = async () => {
    setError('');
    setPreview(null);
    try {
      const r = await api.post<{ ok: boolean; release?: PublishResult['release']; files?: PublishResult['files']; errors?: string[] }>('/publish', buildBody());
      if (!r.ok) {
        setError((r.errors || []).join(' | '));
        return;
      }
      setResult({ ok: true, release: r.release, files: r.files });
      load();
    } catch (e: any) {
      setError(e.message + (e.errors?.length ? ' — ' + e.errors.join(' | ') : ''));
    }
  };

  const toggleMock = (id: string) => {
    setSelectedMocks((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  return (
    <>
      <h2>Yayın Merkezi</h2>
      <p className="muted small">
        Yalnızca yönetici rolü kullanabilir. Yayın öncesinde tam doğrulama çalışır; hata varsa yayın durur ve liste döner.
      </p>
      {error && <div className="error-box">{error}</div>}
      {preview && (
        <div className="ok-box">
          Kuru çalıştırma temiz: {preview.questions} soru, {preview.mocks} deneme, {preview.current} güncel bilgi pakete girecek.
        </div>
      )}
      {result && result.ok && (
        <div className="ok-box">
          <strong>Yayınlandı: {result.release?.packageId} v{result.release?.version}</strong>
          <div className="small mono">
            {result.release?.questionCount} soru • {result.release?.mockCount} deneme • {result.release?.currentInfoCount} güncel bilgi
          </div>
          <div className="small mono">{result.files?.bundle}</div>
          <div className="small mono">{result.files?.zip}</div>
        </div>
      )}

      <div className="card">
        <h3>Paket Seçimleri</h3>
        <label>
          <input type="checkbox" checked={includeCurrent} onChange={(e) => setIncludeCurrent(e.target.checked)} style={{ width: 'auto' }} />{' '}
          Aktif güncel bilgileri dahil et ({activeCurrentIds.length} aktif kayıt)
        </label>
        <p className="muted small">Denemelerin referans verdiği yayınlanmış sorular pakete otomatik eklenir.</p>

        <label>Denemeler ({mocks.length} yayınlanmış)</label>
        {mocks.map((m) => (
          <label key={m.id}>
            <input type="checkbox" checked={selectedMocks.includes(m.id)} onChange={() => toggleMock(m.id)} style={{ width: 'auto' }} />{' '}
            <span className="mono">{m.id}</span> — {m.title} ({m.questionIds.length} soru)
          </label>
        ))}
        {mocks.length === 0 && <div className="muted small">Yayınlanmış deneme yok; önce deneme oluşturup yayınlayın.</div>}

        <div className="row">
          <div className="col">
            <label>Paket kimliği</label>
            <input value={packageId} onChange={(e) => setPackageId(e.target.value)} />
          </div>
          <div className="col">
            <label>Sürüm</label>
            <input value={version} onChange={(e) => setVersion(e.target.value)} className="mono" />
          </div>
          <div className="col">
            <label>Paket tipi</label>
            <select value={packageType} onChange={(e) => setPackageType(e.target.value)}>
              <option value="core">core</option>
              <option value="mock-batch">mock-batch</option>
              <option value="current-pack">current-pack</option>
              <option value="patch">patch</option>
            </select>
          </div>
          <div className="col">
            <label>Sürüm notu</label>
            <input value={releaseNotes} onChange={(e) => setReleaseNotes(e.target.value)} />
          </div>
        </div>

        <div className="mt">
          <button className="secondary" onClick={dryRun}>Önizleme (dry-run)</button>{' '}
          <button onClick={publish}>Yayınla</button>
        </div>
      </div>

      <div className="card">
        <h3>Yayınlanmış Paketler</h3>
        <table>
          <thead>
            <tr>
              <th>Paket</th>
              <th>Sürüm</th>
              <th>Tarih</th>
              <th>Soru</th>
              <th>Deneme</th>
              <th>Güncel</th>
              <th>Durum</th>
            </tr>
          </thead>
          <tbody>
            {manifest.map((m, i) => (
              <tr key={m.packageId + m.version + i}>
                <td className="mono">{m.packageId}</td>
                <td>{m.version}</td>
                <td>{m.createdAt || m.publishedAt || '—'}</td>
                <td>{m.questionCount}</td>
                <td>{m.mockCount}</td>
                <td>{m.currentInfoCount}</td>
                <td>
                  <span className={`badge ${m.status}`}>{m.status}</span>
                </td>
              </tr>
            ))}
            {manifest.length === 0 && (
              <tr>
                <td colSpan={7} className="muted">Henüz yayın yapılmadı.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
