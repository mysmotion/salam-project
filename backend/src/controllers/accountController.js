const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { setSession, cookieOptions } = require('../middleware/customerAuth');
const customers = require('../models/customerModel');
const orders = require('../models/orderModel');

exports.register = asyncHandler(async (req, res) => {
  const { fullName, email, password, telephone = '' } = req.body;
  const parts = fullName.split(/\s+/);
  const prenom = parts.shift();
  const nom = parts.join(' ');
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    await pool.query(`INSERT INTO customers (nom, prenom, email, telephone, adresse, ville, code_postal, password_hash, account_created_at)
      VALUES (?, ?, ?, ?, '', '', '', ?, NOW())`, [nom, prenom, email, telephone, passwordHash]);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') throw new ApiError(409, 'Cette adresse est déjà utilisée. Connectez-vous ou contactez Salam Vision pour un ancien dossier invité.');
    console.error('[customer registration] Database insert failed:', error);
    throw new ApiError(503, 'Impossible de créer le compte dans la base de données. Réessayez plus tard ou contactez Salam Vision.');
  }
  res.status(201).json({ success: true, message: 'Compte créé. Vous pouvez vous connecter.' });
});
// Fixed bcrypt hash keeps an unknown email on the password-comparison path.
const dummyHash = bcrypt.hashSync('unused-account-password', 12);
exports.login = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT id, password_hash, session_version FROM customers WHERE email = ?', [req.body.email]);
  const customer = rows[0];
  const valid = await bcrypt.compare(req.body.password, customer?.password_hash || dummyHash);
  if (!customer?.password_hash || !valid) throw new ApiError(401, 'Email ou mot de passe incorrect.');
  setSession(res, customer);
  res.json({ success: true, data: await customers.findById(customer.id) });
});
exports.logout = asyncHandler(async (req, res) => {
  await pool.query('UPDATE customers SET session_version = session_version + 1 WHERE id = ?', [req.customer.id]);
  res.clearCookie('customer_token', cookieOptions());
  res.json({ success: true, message: 'Déconnexion effectuée.' });
});
exports.profile = asyncHandler(async (req, res) => res.json({ success: true, data: await customers.findById(req.customer.id) }));
exports.updateProfile = asyncHandler(async (req, res) => {
  const parts = req.body.fullName.split(/\s+/);
  await pool.query('UPDATE customers SET prenom = ?, nom = ?, telephone = ? WHERE id = ?', [parts.shift(), parts.join(' '), req.body.telephone || '', req.customer.id]);
  res.json({ success: true, data: await customers.findById(req.customer.id) });
});
exports.orders = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT id, order_number, status, payment_method, payment_status, payment_environment, total, created_at FROM orders WHERE customer_id = ? ORDER BY created_at DESC', [req.customer.id]);
  res.json({ success: true, data: rows });
});
exports.order = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT id FROM orders WHERE id = ? AND customer_id = ?', [req.params.id, req.customer.id]);
  if (!rows.length) throw new ApiError(404, 'Commande introuvable.');
  const order = await orders.findById(req.params.id);
  delete order.archive_reason;
  res.json({ success: true, data: order });
});
exports.messages = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT id, subject, created_at, is_read FROM customer_messages WHERE customer_id = ? ORDER BY created_at DESC', [req.customer.id]);
  res.json({ success: true, data: rows });
});
exports.message = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT id, subject, body, created_at, is_read FROM customer_messages WHERE id = ? AND customer_id = ?', [req.params.id, req.customer.id]);
  if (!rows.length) throw new ApiError(404, 'Message introuvable.');
  res.json({ success: true, data: rows[0] });
});
exports.readMessage = asyncHandler(async (req, res) => {
  const [result] = await pool.query('UPDATE customer_messages SET is_read = TRUE WHERE id = ? AND customer_id = ?', [req.params.id, req.customer.id]);
  if (!result.affectedRows) throw new ApiError(404, 'Message introuvable.');
  res.json({ success: true });
});
