const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const cookieOptions = () => ({ httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api' });
function setSession(res, customer) {
  const token = jwt.sign({ id: customer.id, role: 'customer', version: customer.session_version }, process.env.JWT_SECRET,
    { algorithm: 'HS256', audience: 'salam-customer', issuer: 'salam-vision', expiresIn: '1d' });
  res.cookie('customer_token', token, { ...cookieOptions(), maxAge: 86400000 });
}
const optionalCustomer = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.customer_token;
  if (!token) return next();
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'], audience: 'salam-customer', issuer: 'salam-vision' });
  } catch {
    res.clearCookie('customer_token', cookieOptions());
    throw new ApiError(401, 'Session client expirée. Veuillez vous reconnecter.');
  }
  if (decoded.role !== 'customer') throw new ApiError(401, 'Session client invalide.');
  const [rows] = await pool.query('SELECT id, session_version FROM customers WHERE id = ? AND password_hash IS NOT NULL', [decoded.id]);
  if (!rows[0] || rows[0].session_version !== decoded.version) {
    res.clearCookie('customer_token', cookieOptions());
    throw new ApiError(401, 'Session client invalide.');
  }
  req.customer = rows[0];
  next();
});
function requireCustomer(req, res, next) {
  if (!req.customer) throw new ApiError(401, 'Connexion client requise.');
  next();
}
// JSON-only mutations require a CORS preflight across origins. Also reject
// same-site cross-origin requests whose Origin is not explicitly trusted.
function customerMutation(req, res, next) {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = req.headers.origin;
    if (!req.is('application/json') || (origin && !req.app.locals.isAllowedOrigin(origin))) {
      throw new ApiError(403, 'Origine ou format de requête non autorisé.');
    }
  }
  next();
}
module.exports = { optionalCustomer, requireCustomer, customerMutation, setSession, cookieOptions };
