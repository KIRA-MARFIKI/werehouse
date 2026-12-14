import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  assertEnvConfig,
  testDatabaseConnection,
  seedKepalaDapur,
} from './lib/db.js';
import { createApiApp, attachGlobalErrorHandler } from './lib/apiApp.js';

// Load environment variables from .env
dotenv.config({ quiet: true });

// Fail fast if required environment variables are missing
try {
  assertEnvConfig();
} catch (err) {
  console.error(`❌ ${err.message}`);
  process.exit(1);
}

const app = createApiApp({ withErrorHandler: false });
const port = process.env.PORT || 3001;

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
attachGlobalErrorHandler(app);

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
