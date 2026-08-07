import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { QuestionsPage } from './pages/QuestionsPage';
import { QuestionEditorPage } from './pages/QuestionEditorPage';
import { ReviewPage } from './pages/ReviewPage';
import { ExamsPage } from './pages/ExamsPage';
import { CurrentInfoPage } from './pages/CurrentInfoPage';
import { PublishPage } from './pages/PublishPage';
import { BugReportsPage } from './pages/BugReportsPage';
import { AuditPage } from './pages/AuditPage';

function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const links: { to: string; label: string; adminOnly?: boolean }[] = [
    { to: '/', label: 'Genel Bakış' },
    { to: '/sorular', label: 'Soru Yönetimi' },
    { to: '/inceleme', label: 'İnceleme' },
    { to: '/denemeler', label: 'Deneme Oluşturucu' },
    { to: '/guncel', label: 'Güncel Bilgiler' },
    { to: '/yayin', label: 'Yayın Merkezi', adminOnly: true },
    { to: '/hata-bildirimleri', label: 'Hata Bildirimleri' },
    { to: '/denetim', label: 'Denetim Kaydı', adminOnly: true },
  ];
  return (
    <div className="app">
      <aside className="sidebar">
        <h1>Cep Ders — İçerik Paneli</h1>
        <nav>
          {links
            .filter((l) => !l.adminOnly || user?.role === 'admin')
            .map((l) => (
              <NavLink key={l.to} to={l.to} end={l.to === '/'}>
                {l.label}
              </NavLink>
            ))}
        </nav>
      </aside>
      <div className="main">
        <div className="topbar">
          <div className="user">
            {user?.name} <span className={`badge ${user?.role}`}>{user?.role}</span>
          </div>
          <button className="secondary sm" onClick={() => logout()}>
            Çıkış
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <div className="main">Yükleniyor…</div>;
  if (!user) return <LoginPage />;
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/sorular" element={<QuestionsPage />} />
        <Route path="/sorular/yeni" element={<QuestionEditorPage />} />
        <Route path="/sorular/:id/duzenle" element={<QuestionEditorPage />} />
        <Route path="/inceleme" element={<ReviewPage />} />
        <Route path="/denemeler" element={<ExamsPage />} />
        <Route path="/guncel" element={<CurrentInfoPage />} />
        <Route path="/yayin" element={user.role === 'admin' ? <PublishPage /> : <Navigate to="/" />} />
        <Route path="/hata-bildirimleri" element={<BugReportsPage />} />
        <Route path="/denetim" element={user.role === 'admin' ? <AuditPage /> : <Navigate to="/" />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </Layout>
  );
}
