import { applyCors, clearAuthCookie } from '../utils/db.js';

export default async function handler(req, res) {
  if (applyCors(req, res, ['POST'])) return;

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ status: 'error', message: `Method ${req.method} Not Allowed` });
  }

  clearAuthCookie(res);
  return res.status(200).json({ status: 'success', message: 'Logout berhasil' });
}
