import { applyCors, handleRouteError, verifyKepalaDapurPin } from '../utils/db.js';

export default async function handler(req, res) {
  if (applyCors(req, res, ['POST'])) return;

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ status: 'error', message: `Method ${req.method} Not Allowed` });
  }

  try {
    const result = verifyKepalaDapurPin(req.body?.pin);
    if (!result.valid) {
      return res.status(401).json({ error: 'PIN salah' });
    }
    return res.status(200).json({ valid: true, registerToken: result.registerToken });
  } catch (err) {
    return handleRouteError(res, err, 'Error verifying PIN');
  }
}
