import { applyCors, handleRouteError, registerUser } from '../utils/db.js';

export default async function handler(req, res) {
  if (applyCors(req, res, ['POST'])) return;

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ status: 'error', error: `Method ${req.method} Not Allowed`, message: `Method ${req.method} Not Allowed` });
  }

  try {
    const { user } = await registerUser(req.body);
    return res.status(201).json({
      status: 'success',
      message: 'Registrasi berhasil',
      user,
      data: user,
    });
  } catch (err) {
    return handleRouteError(res, err, 'Error registering user');
  }
}
