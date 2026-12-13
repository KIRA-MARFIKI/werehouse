import { applyCors, createItem, handleRouteError, requireAuth } from '../utils/db.js';

export default async function handler(req, res) {
  if (applyCors(req, res, ['POST'])) return;

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ status: 'error', message: `Method ${req.method} Not Allowed` });
  }

  const user = await requireAuth(req, res);
  if (!user) return;

  try {
    const data = await createItem(req.body, user);
    return res.status(201).json({ status: 'success', data });
  } catch (err) {
    return handleRouteError(res, err, 'Error inserting item');
  }
}
