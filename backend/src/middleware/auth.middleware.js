const jwt = require('jsonwebtoken');
const db = require('../config/db');

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not configured.');
  }
  return secret;
}

/**
 * Verifies the Bearer access JWT (or DS_SERVICE_API_KEY for Streamlit)
 * and attaches the active user record to req.user.
 */
async function authenticateJWT(req, res, next) {
  // 1. Cek API Key khusus untuk service Data Science (Streamlit)
  const apiKey = req.headers['x-api-key'];
  const dsApiKey = process.env.DS_SERVICE_API_KEY;
  if (apiKey && dsApiKey && apiKey === dsApiKey) {
    req.user = {
      id: 'ds-service',
      username: 'Streamlit Dashboard',
      email: 'admin@qaoskreasi.id',
      role: 'ADMIN',
      is_active: true,
    };
    return next();
  }

  // 2. Kalau tidak pakai API Key, lanjut ke pengecekan Bearer JWT biasa
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Token autentikasi tidak ditemukan.' });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ message: 'Token autentikasi tidak valid.' });
  }

  try {
    const payload = jwt.verify(token, getJwtSecret());
    if (payload.type !== 'access' || !payload.sub) {
      return res.status(401).json({ message: 'Token autentikasi tidak valid.' });
    }

    const result = await db.query(
      `
      SELECT id, name AS username, email, role, is_active, created_at, avatar_data_url
      FROM users
      WHERE id = $1
      LIMIT 1
      `,
      [payload.sub]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'Akun pengguna tidak ditemukan.' });
    }

    const user = result.rows[0];
    if (!user.is_active) {
      return res.status(403).json({ message: 'Akun pengguna sedang dinonaktifkan.' });
    }

    req.user = user;
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Sesi login telah berakhir. Silakan login kembali.' });
    }
    return res.status(401).json({ message: 'Token autentikasi tidak valid.' });
  }
}

/**
 * Restricts route access to specified roles (ADMIN and OWNER hold equal operational access).
 */
function requireRoles(...allowedRoles) {
  const roles = allowedRoles.length > 0 ? allowedRoles : ['ADMIN', 'OWNER'];
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Autentikasi diperlukan.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Anda tidak memiliki izin untuk mengakses fitur ini.' });
    }
    return next();
  };
}

module.exports = {
  getJwtSecret,
  authenticateJWT,
  requireRoles,
};