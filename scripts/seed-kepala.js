import dotenv from 'dotenv';
import { seedKepalaDapur } from '../api/utils/db.js';

dotenv.config({ quiet: true });

try {
  const result = await seedKepalaDapur({ forceUpdatePassword: true });
  console.log(`Kepala Dapur account ready (${result.id}, role: ${result.role}, is_admin: ${result.is_admin}).`);
} catch (err) {
  console.error(`Failed to seed Kepala Dapur account: ${err.message}`);
  process.exit(1);
}
