import { applyCors, handleRouteError, setAuthCookie, verifyLoginUserId } from '../utils/db.js';

export default async function handler(req, res) {
  if (applyCors(req, res, ['POST'])) return;

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ status: 'error', error: `Method ${req.method} Not Allowed`, message: `Method ${req.method} Not Allowed` });
  }

  try {
    const { token, user } = await verifyLoginUserId(req.body);
    setAuthCookie(res, token);
    return res.status(200).json({
      status: 'success',
      message: 'Login berhasil',
      token,
      user,
      data: user,
    });
  } catch (err) {
    return handleRouteError(res, err, 'Error verifying login user ID');
  }
}
