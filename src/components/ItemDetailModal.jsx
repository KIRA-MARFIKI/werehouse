import { useEffect } from 'react';
import { CloseIcon } from './Icons';

function formatUpdatedAt(isoString) {
  if (!isoString) return '-';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ItemDetailModal({ item, gudangLabel, onClose }) {
  useEffect(() => {
    if (!item) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const satuan = item.satuan || '-';

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-card modal-card-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2 id="detail-modal-title" className="modal-title">
              Detail Barang
            </h2>
            <p className="modal-subtitle">
              {gudangLabel ? `${gudangLabel} (hanya baca)` : 'Tampilan hanya baca'}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Tutup detail barang"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="detail-stats">
          <div className="detail-stat-card">
            <span className="detail-stat-label">Stok Awal</span>
            <span className="detail-stat-val">
              {item.stokAwal} {satuan}
            </span>
          </div>
          <div className="detail-stat-card">
            <span className="detail-stat-label">Stok Datang</span>
            <span className="detail-stat-val">
              {item.stokDatang} {satuan}
            </span>
          </div>
          <div className="detail-stat-card">
            <span className="detail-stat-label">Total Stok</span>
            <span className="detail-stat-val">
              {item.totalStok} {satuan}
            </span>
          </div>
        </div>

        <div className="detail-list">
          <div className="detail-row">
            <span className="detail-label">Nama Barang</span>
            <span className="detail-value">{item.namaBarang}</span>
          </div>
          <div className="detail-row">
            <span className="detail-label">Catatan</span>
            <span className="detail-value">{item.catatan ? item.catatan : '-'}</span>
          </div>
          <div className="detail-row">
            <span className="detail-label">Lokasi</span>
            <span className="detail-value">{item.location ? item.location : '-'}</span>
          </div>
          <div className="detail-row">
            <span className="detail-label">Tanggal Diperbarui</span>
            <span className="detail-value tabular-nums">{formatUpdatedAt(item.updatedAt)}</span>
          </div>
          {item.photo && (
            <div className="detail-row">
              <span className="detail-label">Foto</span>
              <img
                src={item.photo}
                alt={`Foto ${item.namaBarang}`}
                width="640"
                height="480"
                className="detail-media-img"
              />
            </div>
          )}
          {item.signature && (
            <div className="detail-row">
              <span className="detail-label">Tanda Tangan</span>
              <img
                src={item.signature}
                alt={`Tanda tangan ${item.namaBarang}`}
                width="480"
                height="150"
                className="detail-sig-img"
              />
            </div>
          )}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
