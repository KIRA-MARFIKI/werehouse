import { applyCors, handleRouteError, loginUserStepOne } from '../utils/db.js';

export default async function handler(req, res) {
  if (applyCors(req, res, ['POST'])) return;

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ status: 'error', error: `Method ${req.method} Not Allowed`, message: `Method ${req.method} Not Allowed` });
  }

  try {
    const result = await loginUserStepOne(req.body);
    return res.status(200).json(result);
  } catch (err) {
    return handleRouteError(res, err, 'Error logging in');
  }
}
