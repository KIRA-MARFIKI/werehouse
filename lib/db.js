import crypto from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const ROLE_PREFIXES = {
  'Admin Gudang': 'ADM',
  Akuntansi: 'AKT',
  'Pengawas Gizi': 'PGZ',
  'Asisten Lapangan': 'ASL',
  user: 'USR',
};

const REGISTERABLE_ROLES = Object.keys(ROLE_PREFIXES);
const KEPALA_DAPUR_ROLE = 'Kepala Dapur';
const ALL_LOGIN_ROLES = [KEPALA_DAPUR_ROLE, ...REGISTERABLE_ROLES];
const KEPALA_DAPUR_NAME = 'Kepala Dapur';

const COOKIE_NAME = 'kira_token';
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const REGISTER_TOKEN_TTL = '10m';
const REGISTER_TOKEN_PURPOSE = 'register_pin_verified';
const LOGIN_CHALLENGE_TTL = '5m';
const LOGIN_CHALLENGE_PURPOSE = 'login_id_verify';

let cachedSql = null;

export class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function getKepalaDapurId() {
  return process.env.KEPALA_DAPUR_ID?.trim() || 'KEPALA-DAPUR-001';
}

export function assertEnvConfig() {
  const missing = [];
  if (!process.env.DATABASE_URL) missing.push('DATABASE_URL');
  if (!process.env.JWT_SECRET) missing.push('JWT_SECRET');

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(', ')}. ` +
      'Copy .env.example to .env (or run neon init) and configure all required values.'
    );
  }
}

export function getSql() {
  if (cachedSql) return cachedSql;
  assertEnvConfig();
  cachedSql = neon(process.env.DATABASE_URL);
  return cachedSql;
}

export async function query(text, params = []) {
  const sql = getSql();
  return sql.query(text, params);
}

function getJwtSecret() {
  if (!process.env.JWT_SECRET) {
    throw new Error('Missing required environment variable: JWT_SECRET');
  }
  return process.env.JWT_SECRET;
}

function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value), 'utf8').digest('hex');
}

function constantTimeEquals(provided, expected) {
  const digestA = crypto.createHash('sha256').update(String(provided), 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(String(expected), 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

async function generateUniqueUserId(role) {
  const prefix = ROLE_PREFIXES[role] || 'USR';
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const digits = String(crypto.randomInt(100000, 1000000));
    const candidate = `${prefix}-${digits}`;
    const existing = await query('SELECT id FROM users WHERE id = $1 LIMIT 1', [candidate]);
    if (existing.length === 0) {
      return candidate;
    }
  }
  const fallback = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `${prefix}-${fallback}`;
}

export function getAllowedOrigins() {
  const port = process.env.PORT || 3001;
  const origins = new Set([
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    'http://127.0.0.1:4173',
    `http://localhost:${port}`,
    `http://127.0.0.1:${port}`,
  ]);

  if (process.env.FRONTEND_URL) {
    for (const raw of process.env.FRONTEND_URL.split(',')) {
      const cleaned = raw.trim().replace(/\/+$/, '');
      if (cleaned) origins.add(cleaned);
    }
  }

  for (const vercelHost of [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]) {
    if (vercelHost) {
      const cleaned = vercelHost.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
      if (cleaned) origins.add(`https://${cleaned}`);
    }
  }

  return origins;
}

export function isOriginAllowed(origin, reqHost = null) {
  if (!origin) return true;
  if (getAllowedOrigins().has(origin)) return true;

  // Allow same-origin requests on Vercel custom domains or preview deployments
  if (reqHost) {
    const cleanHost = String(reqHost).trim().toLowerCase();
    const lowerOrigin = String(origin).trim().toLowerCase();
    if (lowerOrigin === `https://${cleanHost}` || lowerOrigin === `http://${cleanHost}`) {
      return true;
    }
  }

  if (process.env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    return true;
  }

  return false;
}

export function applyCors(req, res, methods = ['GET']) {
  const origin = req.headers?.origin;

  if (origin && isOriginAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  }

  res.setHeader('Access-Control-Allow-Methods', [...methods, 'OPTIONS'].join(', '));
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return true;
  }

  return false;
}

export function signAuthToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role },
    getJwtSecret(),
    { expiresIn: TOKEN_TTL_SECONDS }
  );
}

export function signRegisterToken() {
  return jwt.sign(
    { purpose: REGISTER_TOKEN_PURPOSE },
    getJwtSecret(),
    { expiresIn: REGISTER_TOKEN_TTL }
  );
}

export function signLoginChallengeToken(user) {
  return jwt.sign(
    {
      purpose: LOGIN_CHALLENGE_PURPOSE,
      email: String(user.email).toLowerCase(),
      role: user.role,
      uidHash: sha256Hex(user.id),
    },
    getJwtSecret(),
    { expiresIn: LOGIN_CHALLENGE_TTL }
  );
}

export function verifyKepalaDapurPin(pin) {
  const expectedPin = process.env.KEPALA_DAPUR_PIN;
  if (!expectedPin) {
    throw new HttpError(500, 'KEPALA_DAPUR_PIN belum dikonfigurasi di server');
  }

  if (typeof pin !== 'string' || pin.length === 0) {
    return { valid: false };
  }

  if (!constantTimeEquals(pin, expectedPin)) {
    return { valid: false };
  }

  return {
    valid: true,
    registerToken: signRegisterToken(),
  };
}

function assertValidRegisterGate(body) {
  const { registerToken, pin } = body || {};

  if (typeof registerToken === 'string' && registerToken.trim()) {
    try {
      const payload = jwt.verify(registerToken.trim(), getJwtSecret());
      if (payload?.purpose === REGISTER_TOKEN_PURPOSE) {
        return;
      }
    } catch {
      throw new HttpError(403, 'Token verifikasi PIN tidak valid atau telah kedaluwarsa');
    }
    throw new HttpError(403, 'Token verifikasi PIN tidak valid');
  }

  if (typeof pin === 'string' && pin.length > 0) {
    const check = verifyKepalaDapurPin(pin);
    if (check.valid) return;
    throw new HttpError(403, 'PIN Kepala Dapur salah');
  }

  throw new HttpError(403, 'Verifikasi PIN Kepala Dapur diperlukan untuk registrasi');
}

export async function seedKepalaDapur({ forceUpdatePassword = false } = {}) {
  const kepalaId = getKepalaDapurId();
  const email = process.env.KEPALA_DAPUR_EMAIL?.trim().toLowerCase();
  const password = process.env.KEPALA_DAPUR_PASSWORD;

  if (!email || !password) {
    if (forceUpdatePassword) {
      throw new Error(
        'Missing KEPALA_DAPUR_EMAIL or KEPALA_DAPUR_PASSWORD environment variable(s).'
      );
    }
    return { seeded: false, updated: false, reason: 'missing_env' };
  }

  const existingRows = await query(
    'SELECT id, email, password, role, is_admin FROM users WHERE LOWER(email) = $1 OR id = $2 LIMIT 1',
    [email, kepalaId]
  );

  const existing = existingRows[0];

  if (!existing) {
    const hashedPassword = await bcrypt.hash(String(password), 10);
    await query(
      `INSERT INTO users (id, name, email, password, role, is_admin)
       VALUES ($1, $2, $3, $4, $5, TRUE)
       ON CONFLICT (email) DO NOTHING`,
      [kepalaId, KEPALA_DAPUR_NAME, email, hashedPassword, KEPALA_DAPUR_ROLE]
    );

    return {
      seeded: true,
      updated: false,
      id: kepalaId,
      role: KEPALA_DAPUR_ROLE,
      is_admin: true,
    };
  }

  const passwordMatches = forceUpdatePassword
    ? false
    : await bcrypt.compare(String(password), existing.password);

  const idChanged = existing.id !== kepalaId;
  const emailChanged = String(existing.email).toLowerCase() !== email;
  const roleOrAdminChanged = existing.role !== KEPALA_DAPUR_ROLE || !existing.is_admin;

  if (!idChanged && !emailChanged && !roleOrAdminChanged && passwordMatches) {
    return {
      seeded: false,
      updated: false,
      id: existing.id,
      role: existing.role,
      is_admin: Boolean(existing.is_admin),
    };
  }

  const nextPasswordHash = passwordMatches
    ? existing.password
    : await bcrypt.hash(String(password), 10);

  if (idChanged) {
    // Temporarily detach audit rows (user_id is nullable) so users.id can be updated cleanly
    const linkedActions = await query(
      'SELECT id FROM user_actions WHERE user_id = $1',
      [existing.id]
    );
    if (linkedActions.length > 0) {
      await query('UPDATE user_actions SET user_id = NULL WHERE user_id = $1', [existing.id]);
    }

    await query(
      `UPDATE users
       SET id = $1,
           name = $2,
           email = $3,
           password = $4,
           role = $5,
           is_admin = TRUE,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6`,
      [kepalaId, KEPALA_DAPUR_NAME, email, nextPasswordHash, KEPALA_DAPUR_ROLE, existing.id]
    );

    if (linkedActions.length > 0) {
      const actionIds = linkedActions.map((r) => r.id);
      await query(
        'UPDATE user_actions SET user_id = $1 WHERE id = ANY($2::int[])',
        [kepalaId, actionIds]
      );
    }
  } else {
    await query(
      `UPDATE users
       SET name = $1,
           email = $2,
           password = $3,
           role = $4,
           is_admin = TRUE,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5`,
      [KEPALA_DAPUR_NAME, email, nextPasswordHash, KEPALA_DAPUR_ROLE, existing.id]
    );
  }

  return {
    seeded: false,
    updated: true,
    id: kepalaId,
    role: KEPALA_DAPUR_ROLE,
    is_admin: true,
  };
}

export function setAuthCookie(res, token) {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    `Max-Age=${TOKEN_TTL_SECONDS}`,
    `SameSite=${isProd ? 'None' : 'Lax'}`,
  ];
  if (isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearAuthCookie(res) {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const parts = [
    `${COOKIE_NAME}=`,
    'HttpOnly',
    'Path=/',
    'Max-Age=0',
    `SameSite=${isProd ? 'None' : 'Lax'}`,
  ];
  if (isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function parseCookies(cookieHeader) {
  const result = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function extractToken(req) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }

  const cookies = parseCookies(req.headers?.cookie);
  if (cookies[COOKIE_NAME]) {
    return cookies[COOKIE_NAME];
  }

  return null;
}

export async function authenticateRequest(req) {
  const token = extractToken(req);
  if (!token) {
    throw new HttpError(401, 'Autentikasi diperlukan');
  }

  let payload;
  try {
    payload = jwt.verify(token, getJwtSecret());
  } catch {
    throw new HttpError(401, 'Sesi tidak valid atau telah berakhir');
  }

  if (!payload?.sub) {
    throw new HttpError(401, 'Token tidak valid');
  }

  const rows = await query(
    'SELECT id, name, email, role, is_admin FROM users WHERE id = $1 LIMIT 1',
    [payload.sub]
  );

  const user = rows[0];
  if (!user) {
    throw new HttpError(401, 'Akun tidak ditemukan');
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    is_admin: Boolean(user.is_admin),
  };
}

export async function requireAuth(req, res) {
  try {
    const user = await authenticateRequest(req);
    req.user = user;
    return user;
  } catch (err) {
    const status = err instanceof HttpError ? err.statusCode : 500;
    res.status(status).json({ status: 'error', error: err.message, message: err.message });
    return null;
  }
}

export async function requireAdmin(req, res) {
  const user = await requireAuth(req, res);
  if (!user) return null;
  if (!user.is_admin) {
    const msg = 'Akses ditolak: hanya admin yang diizinkan';
    res.status(403).json({ status: 'error', error: msg, message: msg });
    return null;
  }
  return user;
}

export async function requireAuthMiddleware(req, res, next) {
  const user = await requireAuth(req, res);
  if (user) next();
}

export async function requireAdminMiddleware(req, res, next) {
  const user = await requireAdmin(req, res);
  if (user) next();
}

export function handleRouteError(res, err, context = 'Request error') {
  if (err instanceof HttpError) {
    return res.status(err.statusCode).json({
      status: 'error',
      error: err.message,
      message: err.message,
    });
  }
  console.error(`${context}:`, err);
  const msg = err.message || 'Terjadi kesalahan server';
  return res.status(500).json({ status: 'error', error: msg, message: msg });
}

export async function testDatabaseConnection() {
  await query('SELECT 1');
}

export async function logUserAction(userId, actionType, actionDetails, gudangId = null, itemId = null) {
  if (!userId) return;
  try {
    await query(
      `INSERT INTO user_actions (user_id, action_type, action_details, gudang_id, item_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, actionType, actionDetails, gudangId, itemId]
    );
  } catch (err) {
    console.error('Error logging user action:', err);
  }
}

export async function updateSuggestions(namaBarang) {
  const trimmed = typeof namaBarang === 'string' ? namaBarang.trim() : '';
  if (!trimmed) return;

  try {
    await query(
      `INSERT INTO suggestions (nama_barang, usage_count, last_used)
       VALUES ($1, 1, CURRENT_TIMESTAMP)
       ON CONFLICT (nama_barang)
       DO UPDATE SET
         usage_count = suggestions.usage_count + 1,
         last_used = CURRENT_TIMESTAMP`,
      [trimmed]
    );
  } catch (err) {
    console.error('Error updating suggestions:', err);
  }
}

function parseNonNegativeNumber(value, fieldName) {
  if (value === undefined || value === null || value === '') return 0;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new HttpError(400, `${fieldName} harus berupa angka >= 0`);
  }
  return Math.round(num * 100) / 100;
}

function normalizeItemRow(row) {
  return {
    ...row,
    stok_awal: Number(row.stok_awal ?? 0),
    stok_datang: Number(row.stok_datang ?? 0),
    total_stok: Number(row.total_stok ?? 0),
  };
}

export function validateItemPayload(body, { isEdit = false } = {}) {
  if (!body || typeof body !== 'object') {
    throw new HttpError(400, 'Payload item tidak valid');
  }

  const nama_barang = typeof body.nama_barang === 'string' ? body.nama_barang.trim() : '';
  if (!nama_barang) {
    throw new HttpError(400, 'nama_barang wajib diisi');
  }
  if (nama_barang.length > 255) {
    throw new HttpError(400, 'nama_barang maksimal 255 karakter');
  }

  const gudang_id = typeof body.gudang_id === 'string' ? body.gudang_id.trim() : '';
  if (!isEdit && !gudang_id) {
    throw new HttpError(400, 'gudang_id wajib diisi');
  }

  const stok_awal = parseNonNegativeNumber(body.stok_awal, 'stok_awal');
  const stok_datang = parseNonNegativeNumber(body.stok_datang, 'stok_datang');

  const satuan = typeof body.satuan === 'string' ? body.satuan.trim().slice(0, 50) : null;
  const catatan = typeof body.catatan === 'string' ? body.catatan : '';
  const photo = typeof body.photo === 'string' ? body.photo : null;
  const signature = typeof body.signature === 'string' ? body.signature : null;
  const location = typeof body.location === 'string' ? body.location : null;

  const validated = {
    nama_barang,
    stok_awal,
    stok_datang,
    satuan,
    catatan,
    photo,
    signature,
    location,
  };

  if (!isEdit) {
    const id = typeof body.id === 'string' && body.id.trim()
      ? body.id.trim().slice(0, 50)
      : Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    validated.id = id;
    validated.gudang_id = gudang_id;
  }

  return validated;
}

export async function listGudangWithCounts() {
  const rows = await query(
    `SELECT g.id, g.nama_gudang, g.icon, g.css_class, g.created_at, g.updated_at,
            COUNT(i.id)::int AS item_count
     FROM gudang g
     LEFT JOIN items i ON i.gudang_id = g.id
     GROUP BY g.id
     ORDER BY g.id ASC`
  );

  return rows.map((row) => ({
    ...row,
    item_count: Number(row.item_count ?? 0),
  }));
}

export async function listItemsByGudang(gudangId) {
  const rows = await query(
    `SELECT id, gudang_id, nama_barang, stok_awal, stok_datang, total_stok,
            satuan, catatan, photo, signature, location, created_at, updated_at
     FROM items
     WHERE gudang_id = $1
     ORDER BY created_at DESC`,
    [gudangId]
  );

  return rows.map(normalizeItemRow);
}

export async function createItem(body, user) {
  const payload = validateItemPayload(body, { isEdit: false });

  const rows = await query(
    `INSERT INTO items (
       id, gudang_id, nama_barang, stok_awal, stok_datang,
       satuan, catatan, photo, signature, location
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING id, gudang_id, nama_barang, stok_awal, stok_datang, total_stok,
               satuan, catatan, photo, signature, location, created_at, updated_at`,
    [
      payload.id,
      payload.gudang_id,
      payload.nama_barang,
      payload.stok_awal,
      payload.stok_datang,
      payload.satuan,
      payload.catatan,
      payload.photo,
      payload.signature,
      payload.location,
    ]
  );

  const data = normalizeItemRow(rows[0]);

  await Promise.all([
    updateSuggestions(payload.nama_barang),
    logUserAction(
      user?.id,
      'CREATE_ITEM',
      `Created item "${payload.nama_barang}" (awal: ${payload.stok_awal}, datang: ${payload.stok_datang})`,
      payload.gudang_id,
      payload.id
    ),
  ]);

  return data;
}

export async function updateItem(id, body, user) {
  if (!id) throw new HttpError(400, 'ID item wajib diisi');
  const payload = validateItemPayload(body, { isEdit: true });

  const rows = await query(
    `UPDATE items
     SET nama_barang = $1,
         stok_awal = $2,
         stok_datang = $3,
         satuan = $4,
         catatan = $5,
         photo = $6,
         signature = $7,
         location = $8,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $9
     RETURNING id, gudang_id, nama_barang, stok_awal, stok_datang, total_stok,
               satuan, catatan, photo, signature, location, created_at, updated_at`,
    [
      payload.nama_barang,
      payload.stok_awal,
      payload.stok_datang,
      payload.satuan,
      payload.catatan,
      payload.photo,
      payload.signature,
      payload.location,
      id,
    ]
  );

  if (rows.length === 0) {
    throw new HttpError(404, 'Item tidak ditemukan');
  }

  const data = normalizeItemRow(rows[0]);

  await Promise.all([
    updateSuggestions(payload.nama_barang),
    logUserAction(
      user?.id,
      'UPDATE_ITEM',
      `Updated item "${payload.nama_barang}" (awal: ${payload.stok_awal}, datang: ${payload.stok_datang})`,
      data.gudang_id,
      id
    ),
  ]);

  return data;
}

export async function deleteItemById(id, user) {
  if (!id) throw new HttpError(400, 'ID item wajib diisi');

  const rows = await query(
    `DELETE FROM items
     WHERE id = $1
     RETURNING id, gudang_id, nama_barang`,
    [id]
  );

  const deleted = rows[0];
  if (!deleted) {
    throw new HttpError(404, 'Item tidak ditemukan');
  }

  await logUserAction(
    user?.id,
    'DELETE_ITEM',
    `Deleted item "${deleted.nama_barang}"`,
    deleted.gudang_id,
    id
  );

  return deleted;
}

export async function listSuggestions() {
  const rows = await query(
    `SELECT nama_barang
     FROM suggestions
     ORDER BY usage_count DESC
     LIMIT 100`
  );

  return rows.map((r) => r.nama_barang);
}

// Auto-generates unique server-side user ID (ignores any client-supplied userId)
export async function registerUser(body) {
  assertValidRegisterGate(body);

  const { name, email, password, role } = body || {};

  if (role === KEPALA_DAPUR_ROLE) {
    throw new HttpError(403, 'Registrasi untuk role Kepala Dapur tidak diizinkan');
  }

  if (!name || !email || !password || !role) {
    throw new HttpError(400, 'Semua field wajib diisi');
  }

  const trimmedName = String(name).trim();
  const trimmedEmail = String(email).trim().toLowerCase();

  if (!trimmedName || !trimmedEmail) {
    throw new HttpError(400, 'Semua field wajib diisi');
  }

  if (String(password).length < 6) {
    throw new HttpError(400, 'Password minimal 6 karakter');
  }

  if (!REGISTERABLE_ROLES.includes(role)) {
    throw new HttpError(400, 'Role tidak valid');
  }

  const existing = await query(
    'SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1',
    [trimmedEmail]
  );

  if (existing.length > 0) {
    throw new HttpError(400, 'Email sudah terdaftar');
  }

  const generatedUserId = await generateUniqueUserId(role);
  const hashedPassword = await bcrypt.hash(String(password), 10);

  const rows = await query(
    `INSERT INTO users (id, name, email, password, role, is_admin)
     VALUES ($1, $2, $3, $4, $5, FALSE)
     RETURNING id, name, email, role, is_admin`,
    [generatedUserId, trimmedName, trimmedEmail, hashedPassword, role]
  );

  const data = rows[0];

  await logUserAction(
    data.id,
    'REGISTER',
    `User ${data.name} registered with role ${data.role} as user`
  );

  const user = {
    id: data.id,
    name: data.name,
    email: data.email,
    role: data.role,
    is_admin: Boolean(data.is_admin),
  };

  return { user };
}

// Step 1 of 2-step login: verify role + email + password -> issue short-lived loginChallengeToken
export async function loginUserStepOne(body) {
  const { email, password, role } = body || {};

  if (!email || !password || !role) {
    throw new HttpError(400, 'Role, email, dan password wajib diisi');
  }

  const trimmedEmail = String(email).trim().toLowerCase();
  const trimmedRole = String(role).trim();
  const genericError = new HttpError(401, 'Role, email, atau password salah');

  if (!ALL_LOGIN_ROLES.includes(trimmedRole)) {
    throw genericError;
  }

  let rows = await query(
    `SELECT id, name, email, password, role, is_admin
     FROM users
     WHERE LOWER(email) = $1 AND role = $2
     LIMIT 1`,
    [trimmedEmail, trimmedRole]
  );

  // Lazy auto-seed default Kepala Dapur on serverless cold start
  if (
    rows.length === 0 &&
    trimmedRole === KEPALA_DAPUR_ROLE &&
    process.env.KEPALA_DAPUR_EMAIL?.trim().toLowerCase() === trimmedEmail
  ) {
    await seedKepalaDapur({ forceUpdatePassword: false });
    rows = await query(
      `SELECT id, name, email, password, role, is_admin
       FROM users
       WHERE LOWER(email) = $1 AND role = $2
       LIMIT 1`,
      [trimmedEmail, trimmedRole]
    );
  }

  const user = rows[0];
  if (!user) {
    throw genericError;
  }

  const validPassword = await bcrypt.compare(String(password), user.password);
  if (!validPassword) {
    throw genericError;
  }

  return {
    requiresUserId: true,
    loginChallengeToken: signLoginChallengeToken(user),
  };
}

// Step 2 of 2-step login: verify loginChallengeToken + userId -> issue full session JWT
export async function verifyLoginUserId(body) {
  const { loginChallengeToken, userId } = body || {};

  if (typeof loginChallengeToken !== 'string' || !loginChallengeToken.trim()) {
    throw new HttpError(401, 'Token verifikasi login tidak valid');
  }

  let payload;
  try {
    payload = jwt.verify(loginChallengeToken.trim(), getJwtSecret());
  } catch {
    throw new HttpError(401, 'Sesi verifikasi berakhir, silakan login ulang');
  }

  if (payload?.purpose !== LOGIN_CHALLENGE_PURPOSE || !payload?.email || !payload?.role) {
    throw new HttpError(401, 'Token verifikasi login tidak valid');
  }

  const trimmedUserId = typeof userId === 'string' ? userId.trim() : '';
  if (!trimmedUserId) {
    throw new HttpError(401, 'ID User salah');
  }

  const rows = await query(
    `SELECT id, name, email, role, is_admin
     FROM users
     WHERE LOWER(email) = $1 AND role = $2
     LIMIT 1`,
    [payload.email, payload.role]
  );

  const user = rows[0];
  if (!user || !constantTimeEquals(trimmedUserId, user.id)) {
    throw new HttpError(401, 'ID User salah');
  }

  if (payload.uidHash && !constantTimeEquals(sha256Hex(user.id), payload.uidHash)) {
    throw new HttpError(401, 'ID User salah');
  }

  const isAdmin = Boolean(user.is_admin);

  await logUserAction(
    user.id,
    'LOGIN',
    `User ${user.name} logged in as ${isAdmin ? 'admin' : 'user'}`
  );

  const safeUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    is_admin: isAdmin,
  };

  return {
    token: signAuthToken(safeUser),
    user: safeUser,
  };
}

export async function listAdminActions() {
  return query(
    `SELECT ua.id, ua.user_id, ua.action_type, ua.action_details,
            ua.gudang_id, ua.item_id, ua.created_at,
            CASE WHEN u.id IS NOT NULL
              THEN json_build_object('name', u.name, 'email', u.email, 'role', u.role)
              ELSE NULL
            END AS users
     FROM user_actions ua
     LEFT JOIN users u ON u.id = ua.user_id
     ORDER BY ua.created_at DESC
     LIMIT 100`
  );
}

export async function listAdminUsers() {
  return query(
    `SELECT id, name, email, role, is_admin, created_at, updated_at
     FROM users
     ORDER BY created_at DESC`
  );
}
