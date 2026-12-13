import { useState, useEffect } from 'react';
import { getItemsResult } from '../store/db';
import UserDropdown from '../components/UserDropdown';
import ThemeToggle from '../components/ThemeToggle';
import AppFooter from '../components/AppFooter';
import ItemDetailModal from '../components/ItemDetailModal';
import {
  ArrowLeftIcon,
  EyeIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
} from '../components/Icons';

function formatShortDate(isoString) {
  if (!isoString) return '-';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function ItemListScreen({
  gudang,
  onBack,
  onAdd,
  onEdit,
  refreshKey,
  theme,
  onToggleTheme,
  user,
  onLogout,
}) {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [detailItem, setDetailItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    const loadItems = async () => {
      setLoading(true);
      setError(null);
      const res = await getItemsResult(gudang.id);
      if (!active) return;
      if (res.ok) {
        setItems(res.data);
      } else {
        setError(res.message || 'Gagal memuat data gudang.');
      }
      setLoading(false);
    };
    loadItems();
    return () => {
      active = false;
    };
  }, [gudang.id, refreshKey, retryCount]);

  const filtered = search.trim()
    ? items.filter((i) => i.namaBarang.toLowerCase().includes(search.toLowerCase()))
    : items;

  return (
    <>
      <header className="app-header">
        <div className="app-header-inner">
          <div className="header-left">
            <button
              type="button"
              className="icon-btn"
              onClick={onBack}
              aria-label="Kembali ke daftar gudang"
            >
              <ArrowLeftIcon size={18} />
            </button>
            <span className="header-page-title">
              <span aria-hidden="true">{gudang.icon}</span>
              <span>{gudang.label}</span>
            </span>
          </div>

          <div className="header-actions">
            {user && <UserDropdown user={user} onLogout={onLogout} />}
            <ThemeToggle theme={theme} onToggleTheme={onToggleTheme} />
          </div>
        </div>
      </header>

      <main className="app-main">
        <div className="screen-toolbar">
          <div className="screen-title-row">
            <div className="screen-title-group">
              <h1 className="page-heading">{gudang.label}</h1>
              <p className="page-subtitle tabular-nums">
                {loading ? 'Memuat daftar stok...' : `${filtered.length} dari ${items.length} barang`}
              </p>
            </div>
            <div className="screen-title-actions">
              <button type="button" className="btn btn-primary" onClick={onAdd}>
                <PlusIcon size={16} />
                <span>Tambah Barang</span>
              </button>
            </div>
          </div>

          <div className="search-wrap">
            <span className="search-icon" aria-hidden="true">
              <SearchIcon size={16} />
            </span>
            <input
              type="search"
              className="search-box"
              placeholder="Cari nama barang..."
              aria-label="Cari nama barang"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div className="state-box">
            <div className="spinner" aria-hidden="true" />
            <p className="state-title">Memuat data gudang...</p>
          </div>
        ) : error ? (
          <div className="state-box" role="alert">
            <p className="state-title">Gagal memuat data barang</p>
            <p className="state-desc">{error}</p>
            <div className="state-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setRetryCount((c) => c + 1)}
              >
                Coba Lagi
              </button>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="state-box">
            <p className="state-title">
              {search.trim() ? 'Barang tidak ditemukan' : 'Belum ada data barang'}
            </p>
            <p className="state-desc">
              {search.trim()
                ? `Tidak ada barang yang cocok dengan kata kunci "${search.trim()}".`
                : `Belum ada catatan stok di ${gudang.label}. Tambahkan barang pertama untuk mulai mencatat.`}
            </p>
            <div className="state-actions">
              {search.trim() ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setSearch('')}
                >
                  Reset Pencarian
                </button>
              ) : (
                <button type="button" className="btn btn-primary" onClick={onAdd}>
                  <PlusIcon size={16} />
                  <span>Tambah Barang</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="item-list">
            {filtered.map((item) => (
              <article key={item.id} className="item-card">
                <div className="item-card-main">
                  <h2 className="item-nama">{item.namaBarang}</h2>
                  {item.catatan ? <p className="item-catatan">{item.catatan}</p> : null}
                  <div className="item-meta-line">
                    <span>
                      Awal: <strong>{item.stokAwal}</strong>
                    </span>
                    <span>
                      Datang: <strong>{item.stokDatang}</strong> {item.satuan || ''}
                    </span>
                    <span>Diperbarui: {formatShortDate(item.updatedAt)}</span>
                  </div>
                </div>

                <div className="item-card-right">
                  <div className="item-stok-box">
                    <span className="item-stok-val">{item.totalStok}</span>
                    <span className="item-stok-unit">{item.satuan || '-'}</span>
                  </div>

                  <div className="item-actions">
                    <button
                      type="button"
                      className="action-icon-btn"
                      onClick={() => setDetailItem(item)}
                      aria-label="Lihat detail barang"
                      title="Lihat detail barang"
                    >
                      <EyeIcon size={18} />
                    </button>
                    <button
                      type="button"
                      className="action-icon-btn"
                      onClick={() => onEdit(item)}
                      aria-label="Edit barang"
                      title="Edit barang"
                    >
                      <PencilIcon size={18} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      <AppFooter />

      <ItemDetailModal
        item={detailItem}
        gudangLabel={gudang.label}
        onClose={() => setDetailItem(null)}
      />
    </>
  );
}
