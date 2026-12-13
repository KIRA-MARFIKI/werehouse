import { useState, useEffect } from 'react';
import { getItemsResult } from '../store/db';
import UserDropdown from '../components/UserDropdown';
import ThemeToggle from '../components/ThemeToggle';
import AppFooter from '../components/AppFooter';
import ItemDetailModal from '../components/ItemDetailModal';
import {
  ArrowLeftIcon,
  DownloadIcon,
  EyeIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
} from '../components/Icons';

function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function AdminTableScreen({
  gudang,
  onBack,
  onAdd,
  onEdit,
  refreshKey,
  theme,
  onToggleTheme,
  user,
  onLogout,
  showToast,
}) {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [detailItem, setDetailItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    const fetchItems = async () => {
      setLoading(true);
      setError(null);
      const res = await getItemsResult(gudang.id);
      if (!active) return;
      if (res.ok) {
        setItems(res.data);
      } else {
        setError(res.message || 'Gagal memuat data gudang.');
        if (showToast) showToast(res.message || 'Gagal memuat data barang.', 'error');
      }
      setLoading(false);
    };
    fetchItems();
    return () => {
      active = false;
    };
  }, [gudang.id, refreshKey, retryCount, showToast]);

  const filtered = search.trim()
    ? items.filter((item) => {
      const q = search.toLowerCase();
      return (
        item.namaBarang.toLowerCase().includes(q) ||
        (item.catatan && item.catatan.toLowerCase().includes(q))
      );
    })
    : items;

  const handleDownloadCsv = () => {
    const headers = ['ID', 'Nama Barang', 'Stok Awal', 'Stok Datang', 'Total Stok', 'Satuan', 'Catatan'];
    const rows = filtered.map((item) => [
      item.id,
      item.namaBarang,
      item.stokAwal,
      item.stokDatang,
      item.totalStok,
      item.satuan || '-',
      item.catatan || '-',
    ]);

    const csvLines = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((row) => row.map(escapeCsvCell).join(',')),
    ];
    const csvContent = csvLines.join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${gudang.label}_items.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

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
              <h1 className="page-heading">{gudang.label}: Panel Admin</h1>
              <p className="page-subtitle tabular-nums">
                {loading ? 'Memuat data tabel...' : `${filtered.length} dari ${items.length} barang`}
              </p>
            </div>
            <div className="screen-title-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleDownloadCsv}
                disabled={filtered.length === 0}
              >
                <DownloadIcon size={16} />
                <span>Download CSV</span>
              </button>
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
              placeholder="Cari nama barang atau catatan..."
              aria-label="Cari nama barang atau catatan"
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
              {search.trim() ? 'Barang tidak ditemukan' : `Belum ada barang di ${gudang.label}`}
            </p>
            <p className="state-desc">
              {search.trim()
                ? `Tidak ada baris yang cocok dengan "${search.trim()}".`
                : 'Tambahkan data barang pertama untuk mulai mengelola inventaris gudang ini.'}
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
          <div className="admin-table-container">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nama Barang</th>
                  <th className="num">Stok Awal</th>
                  <th className="num">Stok Datang</th>
                  <th className="num">Total Stok</th>
                  <th>Satuan</th>
                  <th>Catatan</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td className="admin-cell-id">{item.id}</td>
                    <td>{item.namaBarang}</td>
                    <td className="num">{item.stokAwal}</td>
                    <td className="num">{item.stokDatang}</td>
                    <td className="num">
                      <strong>{item.totalStok}</strong>
                    </td>
                    <td>{item.satuan || '-'}</td>
                    <td className="admin-cell-note" title={item.catatan || ''}>
                      {item.catatan || '-'}
                    </td>
                    <td>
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
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
