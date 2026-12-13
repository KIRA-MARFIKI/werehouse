import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  assertEnvConfig,
  testDatabaseConnection,
  seedKepalaDapur,
  verifyKepalaDapurPin,
  isOriginAllowed,
  setAuthCookie,
  clearAuthCookie,
  requireAuthMiddleware,
  requireAdminMiddleware,
  handleRouteError,
  listGudangWithCounts,
  listItemsByGudang,
  createItem,
  updateItem,
  deleteItemById,
  listSuggestions,
  registerUser,
  loginUserStepOne,
  verifyLoginUserId,
  listAdminActions,
  listAdminUsers,
} from './api/utils/db.js';

// Load environment variables from .env
dotenv.config({ quiet: true });

// Fail fast if required environment variables are missing
try {
  assertEnvConfig();
} catch (err) {
  console.error(`❌ ${err.message}`);
  process.exit(1);
}

const app = express();
const port = process.env.PORT || 3001;

app.use(cors({
  origin(origin, callback) {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
}));
app.use(express.json({ limit: '5mb' }));

// Public warehouse list with item counts
app.get('/api/gudang', async (req, res) => {
  try {
    const data = await listGudangWithCounts();
    res.json({ status: 'success', data });
  } catch (err) {
    handleRouteError(res, err, 'Error fetching gudang');
  }
});

// Protected item routes
app.get('/api/items/gudang/:gudangId', requireAuthMiddleware, async (req, res) => {
  try {
    const data = await listItemsByGudang(req.params.gudangId);
    res.json({ status: 'success', data });
  } catch (err) {
    handleRouteError(res, err, 'Error fetching items');
  }
});

// Legacy alias kept for compatibility
app.get('/api/items/:gudangId', requireAuthMiddleware, async (req, res) => {
  try {
    const data = await listItemsByGudang(req.params.gudangId);
    res.json({ status: 'success', data });
  } catch (err) {
    handleRouteError(res, err, 'Error fetching items');
  }
});

app.post('/api/items', requireAuthMiddleware, async (req, res) => {
  try {
    const data = await createItem(req.body, req.user);
    res.status(201).json({ status: 'success', data });
  } catch (err) {
    handleRouteError(res, err, 'Error inserting item');
  }
});

app.put('/api/items/:id', requireAuthMiddleware, async (req, res) => {
  try {
    const data = await updateItem(req.params.id, req.body, req.user);
    res.json({ status: 'success', data });
  } catch (err) {
    handleRouteError(res, err, 'Error updating item');
  }
});

app.delete('/api/items/:id', requireAuthMiddleware, async (req, res) => {
  try {
    await deleteItemById(req.params.id, req.user);
    res.json({ status: 'success', message: 'Item deleted successfully' });
  } catch (err) {
    handleRouteError(res, err, 'Error deleting item');
  }
});

// Protected suggestions route
app.get('/api/suggestions', requireAuthMiddleware, async (req, res) => {
  try {
    const data = await listSuggestions();
    res.json({ status: 'success', data });
  } catch (err) {
    handleRouteError(res, err, 'Error fetching suggestions');
  }
});

// Authentication routes
app.post('/api/auth/verify-pin', (req, res) => {
  try {
    const result = verifyKepalaDapurPin(req.body?.pin);
    if (!result.valid) {
      return res.status(401).json({ error: 'PIN salah' });
    }
    return res.status(200).json({ valid: true, registerToken: result.registerToken });
  } catch (err) {
    return handleRouteError(res, err, 'Error verifying PIN');
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const { user } = await registerUser(req.body);
    res.status(201).json({
      status: 'success',
      message: 'Registrasi berhasil',
      user,
      data: user,
    });
  } catch (err) {
    handleRouteError(res, err, 'Error registering user');
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const result = await loginUserStepOne(req.body);
    res.status(200).json(result);
  } catch (err) {
    handleRouteError(res, err, 'Error logging in');
  }
});

app.post('/api/auth/verify-id', async (req, res) => {
  try {
    const { token, user } = await verifyLoginUserId(req.body);
    setAuthCookie(res, token);
    res.status(200).json({
      status: 'success',
      message: 'Login berhasil',
      token,
      user,
      data: user,
    });
  } catch (err) {
    handleRouteError(res, err, 'Error verifying login user ID');
  }
});

app.get('/api/auth/me', requireAuthMiddleware, (req, res) => {
  res.json({ status: 'success', user: req.user, data: req.user });
});

app.post('/api/auth/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ status: 'success', message: 'Logout berhasil' });
});

// Admin-only routes
app.get('/api/admin/actions', requireAdminMiddleware, async (req, res) => {
  try {
    const data = await listAdminActions();
    res.json({ status: 'success', data });
  } catch (err) {
    handleRouteError(res, err, 'Error fetching user actions');
  }
});

app.get('/api/admin/users', requireAdminMiddleware, async (req, res) => {
  try {
    const data = await listAdminUsers();
    res.json({ status: 'success', data });
  } catch (err) {
    handleRouteError(res, err, 'Error fetching users');
  }
});

// 404 handler for unknown API routes
app.use('/api', (req, res) => {
  res.status(404).json({ status: 'error', message: 'Endpoint tidak ditemukan' });
});

// Serve static files from the React frontend build
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.join(__dirname, 'dist');

app.use(express.static(distDir));

// Express 5-compatible SPA fallback
app.get('/{*splat}', (req, res, next) => {
  res.sendFile(path.join(distDir, 'index.html'), (err) => {
    if (err) next(err);
  });
});

// Global error handler (must be registered last)
app.use((err, req, res, next) => {
  void next;
  console.error('Server error:', err);
  res.status(err.statusCode || 500).json({
    status: 'error',
    message: err.message || 'Terjadi kesalahan server',
  });
});

app.listen(port, () => {
  console.log(`🚀 Server Backend berjalan di http://localhost:${port}`);
  testDatabaseConnection()
    .then(async () => {
      console.log('✅ Berhasil terhubung ke Neon PostgreSQL!');
      const seedRes = await seedKepalaDapur({ forceUpdatePassword: false });
      if (seedRes.seeded) {
        console.log(`✅ Akun default Kepala Dapur (${seedRes.id}) berhasil di-seed.`);
      } else if (seedRes.updated) {
        console.log(`✅ Akun default Kepala Dapur (${seedRes.id}) diperbarui sesuai .env.`);
      }
    })
    .catch((err) => {
      console.error('❌ Gagal terhubung ke Neon PostgreSQL:', err.message);
    });
});
