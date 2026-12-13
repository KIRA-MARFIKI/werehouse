import { applyCors, handleRouteError, listAdminActions, requireAdmin } from '../utils/db.js';

export default async function handler(req, res) {
  if (applyCors(req, res, ['GET'])) return;

  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ status: 'error', message: `Method ${req.method} Not Allowed` });
  }

  const user = await requireAdmin(req, res);
  if (!user) return;

  try {
    const data = await listAdminActions();
    return res.status(200).json({ status: 'success', data });
  } catch (err) {
    return handleRouteError(res, err, 'Error fetching user actions');
  }
}
