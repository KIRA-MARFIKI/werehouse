import { useState, useEffect, useRef } from 'react';
import { saveItem, deleteItem, getSuggestions, generateId } from '../store/db';
import marfikiLogo from '../assets/img/marfiki.webp';
import SignaturePad from '../components/SignaturePad';
import UserDropdown from '../components/UserDropdown';
import ThemeToggle from '../components/ThemeToggle';
import AppFooter from '../components/AppFooter';
import DeleteConfirmModal from '../components/DeleteConfirmModal';
import { ArrowLeftIcon, CameraIcon, MapPinIcon } from '../components/Icons';

const SATUAN_LIST = [
  'Kg', 'Gram', 'Liter', 'mL', 'Buah', 'Pcs',
  'Dus', 'Karton', 'Bal', 'Pak', 'Botol', 'Kaleng', 'Sak', 'Meter', 'Roll',
];

const MAX_PHOTO_DIMENSION = 1024;
const PHOTO_JPEG_QUALITY = 0.7;

function formatDateTime(date = new Date()) {
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export default function FormScreen({
  gudang,
  editItem,
  onBack,
  onSaved,
  onDeleted,
  theme,
  onToggleTheme,
  user,
  onLogout,
  showToast,
}) {
  const isEdit = Boolean(editItem);
  const fileInputRef = useRef(null);

  const [namaBarang, setNamaBarang] = useState(editItem?.namaBarang || '');
  const [stokAwal, setStokAwal] = useState(String(editItem?.stokAwal ?? ''));
  const [stokDatang, setStokDatang] = useState(String(editItem?.stokDatang ?? ''));
  const [satuan, setSatuan] = useState(editItem?.satuan || 'Kg');
  const [catatan, setCatatan] = useState(editItem?.catatan || '');
  const [photo, setPhoto] = useState(editItem?.photo || null);
  const [signature, setSignature] = useState(editItem?.signature || null);
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [showSugg, setShowSugg] = useState(false);
  const [location, setLocation] = useState(() => {
    if (editItem?.location) return editItem.location;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return 'GPS tidak didukung';
    }
    return 'Mendapatkan lokasi...';
  });

  const parsedAwal = parseFloat(stokAwal) || 0;
  const parsedDatang = parseFloat(stokDatang) || 0;
  const totalStok = parsedAwal + parsedDatang;

  useEffect(() => {
    let active = true;
    const loadSuggestions = async () => {
      const data = await getSuggestions();
      if (active) setSuggestions(data);
    };
    loadSuggestions();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (editItem?.location) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;

    let active = true;
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude.toFixed(5);
        const lng = pos.coords.longitude.toFixed(5);
        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`
          );
          const data = await response.json();
          const address = data.display_name || `${lat}, ${lng}`;
          if (active) setLocation(address);
        } catch {
          if (active) setLocation(`${lat}, ${lng}`);
        }
      },
      () => {
        if (active) setLocation('Lokasi tidak tersedia');
      },
      { timeout: 8000 }
    );

    return () => {
      active = false;
    };
  }, [editItem?.location]);

  const filteredSugg = namaBarang.trim()
    ? suggestions
      .filter((s) => s.toLowerCase().startsWith(namaBarang.toLowerCase()) && s !== namaBarang)
      .slice(0, 6)
    : [];

  function handlePhoto(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const img = await loadImage(ev.target.result);
        const scale = Math.min(
          1,
          MAX_PHOTO_DIMENSION / Math.max(img.naturalWidth, img.naturalHeight)
        );
        const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
        const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, targetW, targetH);

        // Corner brand watermark (marfiki.webp)
        try {
          const wmImg = await loadImage(marfikiLogo);
          const wmSize = Math.max(36, Math.min(72, Math.round(canvas.width * 0.09)));
          const margin = Math.max(10, Math.round(canvas.width * 0.02));
          ctx.save();
          ctx.globalAlpha = 0.78;
          ctx.drawImage(wmImg, canvas.width - wmSize - margin, margin, wmSize, wmSize);
          ctx.restore();
        } catch {
          // Proceed even if watermark logo fails to decode
        }

        // Bottom timestamp & location bar
        const wmText = `${formatDateTime()} | ${location}`;
        const fontSize = Math.max(12, Math.floor(canvas.width / 38));
        ctx.font = `700 ${fontSize}px Plus Jakarta Sans, sans-serif`;
        ctx.textBaseline = 'bottom';
        const pad = fontSize * 0.6;
        const bgH = fontSize + pad * 2;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.68)';
        ctx.fillRect(0, canvas.height - bgH, canvas.width, bgH);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(wmText, pad, canvas.height - pad / 2, canvas.width - pad * 2);

        setPhoto(canvas.toDataURL('image/jpeg', PHOTO_JPEG_QUALITY));
      } catch {
        showToast('Gagal memproses foto barang.', 'error');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function handleSave(e) {
    if (e) e.preventDefault();
    if (!namaBarang.trim()) {
      showToast('Nama Barang wajib diisi.', 'error');
      return;
    }

    if (parsedAwal < 0 || parsedDatang < 0) {
      showToast('Nilai stok tidak boleh negatif.', 'error');
      return;
    }

    setSaving(true);
    const now = new Date().toISOString();
    const item = {
      id: editItem?.id || generateId(),
      namaBarang: namaBarang.trim(),
      stokAwal: Math.round(parsedAwal * 100) / 100,
      stokDatang: Math.round(parsedDatang * 100) / 100,
      totalStok: Math.round(totalStok * 100) / 100,
      satuan,
      catatan,
      photo,
      signature,
      location,
      updatedAt: now,
      createdAt: editItem?.createdAt || now,
    };

    try {
      const result = await saveItem(gudang.id, item, isEdit);
      setSaving(false);
      if (result.success) {
        onSaved(item, isEdit);
      } else {
        showToast(result.message || 'Gagal menyimpan barang. Silakan coba lagi.', 'error');
      }
    } catch (error) {
      console.error('Error saving item:', error);
      setSaving(false);
      showToast('Terjadi kesalahan saat menyimpan barang.', 'error');
    }
  }

  async function handleConfirmDelete() {
    if (!editItem) return;
    setDeleting(true);
    const result = await deleteItem(editItem.id);
    setDeleting(false);
    if (result.success) {
      setDeleteOpen(false);
      onDeleted(editItem.namaBarang);
    } else {
      showToast(result.message || 'Gagal menghapus barang.', 'error');
    }
  }

  return (
    <>
      <header className="app-header">
        <div className="app-header-inner">
          <div className="header-left">
            <button
              type="button"
              className="icon-btn"
              onClick={onBack}
              aria-label="Kembali ke daftar barang"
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
        <form className="form-container" onSubmit={handleSave} noValidate>
          <div className="screen-title-group">
            <h1 className="page-heading">{isEdit ? 'Edit Barang' : 'Tambah Barang'}</h1>
            <p className="page-subtitle">Gudang tujuan: {gudang.label}</p>
          </div>

          <section className="form-card" aria-label="Informasi stok barang">
            <div className="form-grid">
              <div className="form-group full autocomplete-wrap">
                <label className="form-label" htmlFor="field-nama-barang">
                  Nama Barang *
                </label>
                <input
                  id="field-nama-barang"
                  className="form-input"
                  placeholder="Contoh: Tepung Terigu"
                  value={namaBarang}
                  onChange={(e) => {
                    setNamaBarang(e.target.value);
                    setShowSugg(true);
                  }}
                  onFocus={() => setShowSugg(true)}
                  onBlur={() => setTimeout(() => setShowSugg(false), 150)}
                  autoComplete="off"
                  required
                />
                {showSugg && filteredSugg.length > 0 && (
                  <div className="autocomplete-list" role="listbox">
                    {filteredSugg.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className="autocomplete-item"
                        onMouseDown={() => {
                          setNamaBarang(s);
                          setShowSugg(false);
                        }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="field-stok-awal">
                  Stok Saat Ini
                </label>
                <div className="stok-row">
                  <input
                    id="field-stok-awal"
                    className="form-input tabular-nums"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    placeholder="0"
                    value={stokAwal}
                    onChange={(e) => setStokAwal(e.target.value)}
                  />
                  <select
                    className="unit-select"
                    aria-label="Satuan stok saat ini"
                    value={satuan}
                    onChange={(e) => setSatuan(e.target.value)}
                  >
                    {SATUAN_LIST.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="field-stok-datang">
                  Stok Datang Hari Ini
                </label>
                <div className="stok-row">
                  <input
                    id="field-stok-datang"
                    className="form-input tabular-nums"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    placeholder="0"
                    value={stokDatang}
                    onChange={(e) => setStokDatang(e.target.value)}
                  />
                  <select
                    className="unit-select"
                    aria-label="Satuan stok datang"
                    value={satuan}
                    onChange={(e) => setSatuan(e.target.value)}
                  >
                    {SATUAN_LIST.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group full">
                <label className="form-label" htmlFor="field-total-stok">
                  Total Stok (Otomatis)
                </label>
                <input
                  id="field-total-stok"
                  className="form-input total tabular-nums"
                  value={`${totalStok % 1 === 0 ? totalStok : totalStok.toFixed(2)} ${satuan}`}
                  readOnly
                />
              </div>

              <div className="form-group full">
                <label className="form-label" htmlFor="field-catatan">
                  Catatan
                </label>
                <textarea
                  id="field-catatan"
                  className="form-input"
                  placeholder="Tambahkan catatan (opsional)..."
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  rows={3}
                />
              </div>
            </div>
          </section>

          <section className="form-card" aria-label="Dokumentasi foto dan tanda tangan">
            <div className="section-divider">Dokumentasi</div>

            <div className="form-group" style={{ marginBottom: 18 }}>
              <label className="form-label">Foto Barang</label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                style={{ display: 'none' }}
                onChange={handlePhoto}
              />
              {photo && (
                <div className="photo-preview">
                  <img src={photo} alt="Pratinjau foto barang" width="640" height="480" />
                </div>
              )}
              <button
                className="btn btn-secondary"
                type="button"
                onClick={() => fileInputRef.current?.click()}
              >
                <CameraIcon size={16} />
                <span>{photo ? 'Ambil Ulang Foto' : 'Ambil atau Pilih Foto (Watermark Otomatis)'}</span>
              </button>
              <div className="location-meta">
                <MapPinIcon size={14} />
                <span>{location}</span>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Paraf / Tanda Tangan</label>
              <SignaturePad
                key={editItem?.id || 'new'}
                initialValue={editItem?.signature || null}
                onChange={setSignature}
              />
            </div>
          </section>

          <div className="form-actions">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={saving || deleting}
            >
              {saving ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  <span>Menyimpan...</span>
                </>
              ) : isEdit ? (
                'Simpan Edit'
              ) : (
                'Simpan Barang'
              )}
            </button>

            {isEdit && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => setDeleteOpen(true)}
                disabled={saving || deleting}
              >
                Hapus
              </button>
            )}
          </div>
        </form>
      </main>

      <AppFooter />

      <DeleteConfirmModal
        isOpen={deleteOpen}
        itemName={editItem?.namaBarang || namaBarang}
        deleting={deleting}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
