import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';

interface Dash {
  counts: {
    questions: number;
    byStatus: Record<string, number>;
    mocks: number;
    mockByStatus: Record<string, number>;
    current: number;
    packs: number;
    reviewQueue: number;
    openBugs: number;
  };
  today: string;
}

const STATUS_LABELS: Record<string, string> = {
  draft: 'Taslak',
  review: 'İncelemede',
  published: 'Yayınlanmış',
  corrected: 'Düzeltme',
  archived: 'Arşiv',
};

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<Dash | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get<Dash>('/dashboard').then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="error-box">{error}</div>;
  if (!data) return <div className="card">Yükleniyor…</div>;

  const c = data.counts;
  return (
    <>
      <div className="grid">
        <div className="stat">
          <div className="num">{c.questions}</div>
          <div className="lbl">Toplam Soru</div>
        </div>
        <div className="stat">
          <div className="num">{c.reviewQueue}</div>
          <div className="lbl">İnceleme Kuyruğu</div>
        </div>
        <div className="stat">
          <div className="num">{c.mocks}</div>
          <div className="lbl">Deneme</div>
        </div>
        <div className="stat">
          <div className="num">{c.current}</div>
          <div className="lbl">Güncel Bilgi</div>
        </div>
        <div className="stat">
          <div className="num">{c.packs}</div>
          <div className="lbl">Yayınlanan Paket</div>
        </div>
        <div className="stat">
          <div className="num">{c.openBugs}</div>
          <div className="lbl">Açık Hata Bildirimi</div>
        </div>
      </div>

      <div className="card">
        <h3>Soru Durumları</h3>
        <table>
          <thead>
            <tr>
              <th>Durum</th>
              <th>Adet</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(c.byStatus).map(([k, v]) => (
              <tr key={k}>
                <td>
                  <span className={`badge ${k}`}>{STATUS_LABELS[k] || k}</span>
                </td>
                <td>{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {user?.role === 'user' && (
        <div className="card">
          <p className="muted">
            Mobil uygulama kullanıcısısınız. Bu panelde içerik üretemezsiniz; yalnızca yayınlanmış içeriği
            görüntüleyebilir ve hata bildirimi oluşturabilirsiniz.
          </p>
        </div>
      )}
    </>
  );
}
