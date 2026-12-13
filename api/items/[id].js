import {
  applyCors,
  deleteItemById,
  handleRouteError,
  requireAuth,
  updateItem,
} from '../utils/db.js';

export default async function handler(req, res) {
  if (applyCors(req, res, ['PUT', 'DELETE'])) return;

  const user = await requireAuth(req, res);
  if (!user) return;

  const { id } = req.query;

  if (req.method === 'PUT') {
    try {
      const data = await updateItem(id, req.body, user);
      return res.status(200).json({ status: 'success', data });
    } catch (err) {
      return handleRouteError(res, err, 'Error updating item');
    }
  }

  if (req.method === 'DELETE') {
    try {
      await deleteItemById(id, user);
      return res.status(200).json({ status: 'success', message: 'Item deleted successfully' });
    } catch (err) {
      return handleRouteError(res, err, 'Error deleting item');
    }
  }

  res.setHeader('Allow', ['PUT', 'DELETE']);
  return res.status(405).json({ status: 'error', message: `Method ${req.method} Not Allowed` });
}
