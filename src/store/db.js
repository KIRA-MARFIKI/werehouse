// src/store/db.js
// API-based persistence with JWT-authenticated Neon backend

export const API_BASE = import.meta.env.VITE_API_URL || '/api';

const TOKEN_STORAGE_KEY = 'kira_token';

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function clearAuthToken() {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem('user');
  } catch {
    // Ignore storage errors
  }
}

export async function authFetch(url, options = {}) {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  return fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });
}

export async function getCurrentUser() {
  // Skip /api/auth/me request when no saved token exists to avoid 401 console noise for logged-out visitors
  if (!getAuthToken()) {
    return null;
  }

  try {
    const response = await authFetch(`${API_BASE}/auth/me`);
    if (response.status === 401) {
      clearAuthToken();
      return null;
    }
    if (!response.ok) return null;
    const result = await response.json();
    return result.status === 'success' ? (result.user || result.data) : null;
  } catch (error) {
    console.error('Error verifying session:', error);
    return null;
  }
}

export async function logoutRequest() {
  try {
    await authFetch(`${API_BASE}/auth/logout`, { method: 'POST' });
  } catch (error) {
    console.error('Error during logout request:', error);
  } finally {
    clearAuthToken();
  }
}

function mapGudang(g) {
  return {
    id: g.id,
    label: g.nama_gudang,
    icon: g.icon,
    cls: g.css_class,
    itemCount: Number(g.item_count ?? 0),
  };
}

function mapItem(item) {
  return {
    id: item.id,
    namaBarang: item.nama_barang,
    stokAwal: Number(item.stok_awal ?? 0),
    stokDatang: Number(item.stok_datang ?? 0),
    totalStok: Number(item.total_stok ?? 0),
    satuan: item.satuan,
    catatan: item.catatan,
    photo: item.photo,
    signature: item.signature,
    location: item.location,
    updatedAt: item.updated_at,
    createdAt: item.created_at,
  };
}

export async function getGudangListResult() {
  try {
    const response = await authFetch(`${API_BASE}/gudang`);
    const result = await response.json();
    if (!response.ok || result.status !== 'success') {
      return {
        ok: false,
        data: [],
        message: result.message || 'Gagal memuat daftar gudang.',
      };
    }
    return {
      ok: true,
      data: (result.data || []).map(mapGudang),
      message: null,
    };
  } catch (error) {
    console.error('Error fetching gudang list:', error);
    return {
      ok: false,
      data: [],
      message: 'Tidak dapat terhubung ke server gudang.',
    };
  }
}

export async function getGudangList() {
  const res = await getGudangListResult();
  return res.data;
}

export async function getItemsResult(gudangId) {
  try {
    const response = await authFetch(`${API_BASE}/items/gudang/${encodeURIComponent(gudangId)}`);
    const result = await response.json();
    if (!response.ok || result.status !== 'success') {
      return {
        ok: false,
        data: [],
        status: response.status,
        message: result.message || 'Gagal memuat data barang.',
      };
    }
    return {
      ok: true,
      data: (result.data || []).map(mapItem),
      status: response.status,
      message: null,
    };
  } catch (error) {
    console.error('Error fetching items:', error);
    return {
      ok: false,
      data: [],
      status: 0,
      message: 'Gagal terhubung ke server. Periksa koneksi Anda.',
    };
  }
}

export async function getItems(gudangId) {
  const res = await getItemsResult(gudangId);
  return res.data;
}

export async function saveItem(gudangId, item, isEdit = false) {
  try {
    const payload = {
      id: item.id,
      gudang_id: gudangId,
      nama_barang: item.namaBarang,
      stok_awal: item.stokAwal,
      stok_datang: item.stokDatang,
      satuan: item.satuan,
      catatan: item.catatan,
      photo: item.photo,
      signature: item.signature,
      location: item.location,
    };

    const url = isEdit
      ? `${API_BASE}/items/${encodeURIComponent(item.id)}`
      : `${API_BASE}/items`;
    const method = isEdit ? 'PUT' : 'POST';

    const response = await authFetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const result = await response.json();
    if (!response.ok || result.status !== 'success') {
      return {
        success: false,
        message: result.message || 'Gagal menyimpan barang.',
      };
    }

    return { success: true, data: result.data };
  } catch (error) {
    console.error('Error saving item:', error);
    return {
      success: false,
      message: 'Terjadi kesalahan jaringan saat menyimpan barang.',
    };
  }
}

export async function deleteItem(itemId) {
  try {
    const response = await authFetch(`${API_BASE}/items/${encodeURIComponent(itemId)}`, {
      method: 'DELETE',
    });
    const result = await response.json();
    return {
      success: response.ok && result.status === 'success',
      message: result.message,
    };
  } catch (error) {
    console.error('Error deleting item:', error);
    return {
      success: false,
      message: 'Terjadi kesalahan jaringan saat menghapus barang.',
    };
  }
}

export async function getSuggestions() {
  try {
    const response = await authFetch(`${API_BASE}/suggestions`);
    const result = await response.json();
    if (response.ok && result.status === 'success') {
      return result.data;
    }
    return [];
  } catch (error) {
    console.error('Error fetching suggestions:', error);
    return [];
  }
}

export function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
