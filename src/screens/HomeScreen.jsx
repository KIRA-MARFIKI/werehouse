import { useState } from 'react';
import Auth from '../components/Auth';
import BrandWordmark from '../components/BrandWordmark';
import UserDropdown from '../components/UserDropdown';
import ThemeToggle from '../components/ThemeToggle';
import AppFooter from '../components/AppFooter';

export default function HomeScreen({
  gudangList,
  onSelect,
  itemCounts,
  loading,
  error,
  onRetry,
  theme,
  onToggleTheme,
  user,
  onLogin,
  onLogout,
  onRequireLogin,
  authOpen,
  setAuthOpen,
}) {
  const [localAuthOpen, setLocalAuthOpen] = useState(false);
  const isAuthOpen = authOpen !== undefined ? authOpen : localAuthOpen;
  const setAuth = setAuthOpen !== undefined ? setAuthOpen : setLocalAuthOpen;

  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Selamat Pagi' : hour < 18 ? 'Selamat Siang' : 'Selamat Malam';
  const dateStr = now.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <>
      <header className="app-header">
        <div className="app-header-inner">
          <div className="header-brand">
            <BrandWordmark />
          </div>

          <div className="header-actions">
            {user ? (
              <UserDropdown user={user} onLogout={onLogout} />
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setAuth(true)}
              >
                Masuk
              </button>
            )}
            <ThemeToggle theme={theme} onToggleTheme={onToggleTheme} />
          </div>
        </div>
      </header>

      <main className="app-main">
        <h1 className="sr-only">Werehouse System</h1>

        <div className="home-intro">
          <p className="page-subtitle">
            {greeting}, {dateStr}
          </p>
        </div>

        {error && (
          <div className="inline-banner inline-banner-error" role="alert">
            <span className="inline-banner-text">{error}</span>
            <button type="button" className="btn btn-secondary" onClick={onRetry}>
              Coba Lagi
            </button>
          </div>
        )}

        {loading && gudangList.length === 0 ? (
          <div className="state-box">
            <div className="spinner" aria-hidden="true" />
            <p className="state-title">Memuat data gudang...</p>
          </div>
        ) : gudangList.length === 0 ? (
          <div className="state-box">
            <p className="state-title">Belum ada gudang tersedia</p>
            <p className="state-desc">
              Daftar gudang belum ditemukan di server. Muat ulang untuk memeriksa kembali.
            </p>
            <div className="state-actions">
              <button type="button" className="btn btn-primary" onClick={onRetry}>
                Coba Lagi
              </button>
            </div>
          </div>
        ) : (
          <div className="home-grid">
            {gudangList.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => (user ? onSelect(g) : onRequireLogin())}
                className={`warehouse-card ${g.cls}`}
                title={!user ? 'Masuk untuk mengakses gudang' : `Buka ${g.label}`}
              >
                <span className="card-icon" aria-hidden="true">
                  {g.icon}
                </span>
                <span className="card-label">{g.label}</span>
                <span className="card-count tabular-nums">
                  {itemCounts[g.id] || 0} item
                </span>
              </button>
            ))}
          </div>
        )}
      </main>

      <AppFooter />

      {!user && (
        <Auth onLogin={onLogin} isOpen={isAuthOpen} setIsOpen={setAuth} />
      )}
    </>
  );
}
