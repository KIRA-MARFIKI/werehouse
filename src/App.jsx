import { useState, useCallback, useEffect } from 'react';
import HomeScreen from './screens/HomeScreen';
import ItemListScreen from './screens/ItemListScreen';
import FormScreen from './screens/FormScreen';
import AdminTableScreen from './screens/AdminTableScreen';
import Toast from './components/Toast';
import { useToast } from './hooks/useToast';
import {
  getGudangListResult,
  getCurrentUser,
  logoutRequest,
} from './store/db';

const FALLBACK_GUDANG = [
  { id: 'basah', label: 'Gudang Basah', icon: '💧', cls: 'card-basah', itemCount: 0 },
  { id: 'dapur', label: 'Gudang Dapur', icon: '🍳', cls: 'card-dapur', itemCount: 0 },
  { id: 'kering', label: 'Gudang Kering', icon: '📦', cls: 'card-kering', itemCount: 0 },
  { id: 'kimia', label: 'Gudang Kimia', icon: '🧪', cls: 'card-kimia', itemCount: 0 },
];

const WAREHOUSE_ORDER = ['basah', 'dapur', 'kering', 'kimia'];

function sortGudang(list) {
  return [...list].sort((a, b) => {
    const idxA = WAREHOUSE_ORDER.indexOf(a.id);
    const idxB = WAREHOUSE_ORDER.indexOf(b.id);
    if (idxA === -1 && idxB === -1) return a.id.localeCompare(b.id);
    if (idxA === -1) return 1;
    if (idxB === -1) return -1;
    return idxA - idxB;
  });
}

function buildCountsMap(list) {
  const counts = {};
  for (const g of list) {
    counts[g.id] = g.itemCount || 0;
  }
  return counts;
}

function readInitialTheme() {
  try {
    const saved = localStorage.getItem('zata_theme');
    if (saved === 'sun' || saved === 'light') return 'sun';
    if (saved === 'dark') return 'dark';
  } catch {
    // Ignore storage access errors
  }
  return 'dark';
}

export default function App() {
  const [screen, setScreen] = useState('home');
  const [gudang, setGudang] = useState(null);
  const [editItem, setEditItem] = useState(null);
  const [listRefreshKey, setListRefreshKey] = useState(0);
  const [gudangList, setGudangList] = useState(FALLBACK_GUDANG);
  const [itemCounts, setItemCounts] = useState(() => buildCountsMap(FALLBACK_GUDANG));
  const [gudangLoading, setGudangLoading] = useState(true);
  const [gudangError, setGudangError] = useState(null);
  const [user, setUser] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  const { toast, showToast } = useToast();

  // Theme: 'dark' | 'sun'
  const [theme, setTheme] = useState(readInitialTheme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#000000' : '#FFFFFF');
    }
    try {
      localStorage.setItem('zata_theme', theme);
    } catch {
      // Ignore storage access errors
    }
  }, [theme]);

  const refreshGudang = useCallback(async () => {
    setGudangLoading(true);
    setGudangError(null);
    const res = await getGudangListResult();
    if (res.ok && res.data.length > 0) {
      const sorted = sortGudang(res.data);
      setGudangList(sorted);
      setItemCounts(buildCountsMap(sorted));
    } else if (res.ok) {
      setGudangList(FALLBACK_GUDANG);
      setItemCounts(buildCountsMap(FALLBACK_GUDANG));
    } else {
      setGudangError(res.message || 'Gagal memuat daftar gudang.');
    }
    setGudangLoading(false);
  }, []);

  useEffect(() => {
    let active = true;

    const init = async () => {
      try {
        localStorage.removeItem('user');
      } catch {
        // Ignore storage restrictions
      }

      const [gudangRes, verifiedUser] = await Promise.all([
        getGudangListResult(),
        getCurrentUser(),
      ]);

      if (!active) return;

      if (gudangRes.ok && gudangRes.data.length > 0) {
        const sorted = sortGudang(gudangRes.data);
        setGudangList(sorted);
        setItemCounts(buildCountsMap(sorted));
        setGudangError(null);
      } else if (!gudangRes.ok) {
        setGudangError(gudangRes.message || 'Gagal memuat daftar gudang.');
      }

      setGudangLoading(false);
      setUser(verifiedUser);
    };

    init();
    return () => {
      active = false;
    };
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === 'dark' ? 'sun' : 'dark'));
  }, []);

  const handleLogin = useCallback((userData) => {
    setUser(userData);
    showToast(`Selamat datang, ${userData.name}.`);
    refreshGudang();
  }, [showToast, refreshGudang]);

  const handleLogout = useCallback(async () => {
    await logoutRequest();
    setUser(null);
    showToast('Anda telah keluar dari sesi.');
    setScreen('home');
    setGudang(null);
    setEditItem(null);
  }, [showToast]);

  const handleRequireLogin = useCallback(() => {
    setAuthOpen(true);
  }, []);

  const goHome = useCallback(async () => {
    setScreen('home');
    setGudang(null);
    setEditItem(null);
    await refreshGudang();
  }, [refreshGudang]);

  const goList = useCallback((g) => {
    setGudang(g);
    setEditItem(null);
    setScreen(user?.is_admin ? 'admin-table' : 'list');
  }, [user]);

  const goAdd = useCallback(() => {
    setEditItem(null);
    setScreen('form');
  }, []);

  const goEdit = useCallback((item) => {
    setEditItem(item);
    setScreen('form');
  }, []);

  const handleSaved = useCallback(async (item, wasEdit) => {
    setListRefreshKey((k) => k + 1);
    setEditItem(null);
    setScreen(user?.is_admin ? 'admin-table' : 'list');
    showToast(
      wasEdit
        ? `Perubahan "${item.namaBarang}" berhasil disimpan.`
        : `"${item.namaBarang}" berhasil ditambahkan.`
    );
    await refreshGudang();
  }, [showToast, refreshGudang, user]);

  const handleDeleted = useCallback(async (itemName) => {
    setListRefreshKey((k) => k + 1);
    setEditItem(null);
    setScreen(user?.is_admin ? 'admin-table' : 'list');
    showToast(`"${itemName}" berhasil dihapus.`);
    await refreshGudang();
  }, [showToast, refreshGudang, user]);

  const handleBackFromForm = useCallback(() => {
    setScreen(user?.is_admin ? 'admin-table' : 'list');
    setEditItem(null);
  }, [user]);

  return (
    <div className="app">
      {screen === 'home' && (
        <HomeScreen
          gudangList={gudangList}
          onSelect={goList}
          itemCounts={itemCounts}
          loading={gudangLoading}
          error={gudangError}
          onRetry={refreshGudang}
          theme={theme}
          onToggleTheme={toggleTheme}
          user={user}
          onLogin={handleLogin}
          onLogout={handleLogout}
          onRequireLogin={handleRequireLogin}
          authOpen={authOpen}
          setAuthOpen={setAuthOpen}
        />
      )}
      {screen === 'list' && gudang && (
        <ItemListScreen
          gudang={gudang}
          onBack={goHome}
          onAdd={goAdd}
          onEdit={goEdit}
          refreshKey={listRefreshKey}
          theme={theme}
          onToggleTheme={toggleTheme}
          user={user}
          onLogout={handleLogout}
        />
      )}
      {screen === 'admin-table' && gudang && (
        <AdminTableScreen
          gudang={gudang}
          onBack={goHome}
          onAdd={goAdd}
          onEdit={goEdit}
          refreshKey={listRefreshKey}
          theme={theme}
          onToggleTheme={toggleTheme}
          user={user}
          onLogout={handleLogout}
          showToast={showToast}
        />
      )}
      {screen === 'form' && gudang && (
        <FormScreen
          gudang={gudang}
          editItem={editItem}
          onBack={handleBackFromForm}
          onSaved={handleSaved}
          onDeleted={handleDeleted}
          theme={theme}
          onToggleTheme={toggleTheme}
          user={user}
          onLogout={handleLogout}
          showToast={showToast}
        />
      )}
      <Toast toast={toast} />
    </div>
  );
}
