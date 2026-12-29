// Non-destructive, rerunnable migration. Refuse duplicate emails; never merge identities.
require('dotenv').config();
const { pool } = require('../src/config/db');
async function migrate() {
  const [duplicates] = await pool.query('SELECT MIN(id) AS id FROM customers GROUP BY LOWER(TRIM(email)) HAVING COUNT(*) > 1');
  if (duplicates.length) throw new Error('Duplicate customer emails exist. Resolve identities before migrating; no data was changed.');
  for (const [table, name, definition] of [
    ['customers', 'password_hash', 'VARCHAR(255) NULL'],
    ['customers', 'account_created_at', 'TIMESTAMP NULL DEFAULT NULL'],
    ['customers', 'session_version', 'INT UNSIGNED NOT NULL DEFAULT 0'],
    ['orders', 'shipping_address', 'JSON NULL'],
  ]) {
    const [columns] = await pool.query('SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?', [table, name]);
    if (!columns.length) await pool.query(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
  }
  const [indexes] = await pool.query("SHOW INDEX FROM customers WHERE Key_name = 'uq_customers_email'");
  if (!indexes.length) await pool.query('ALTER TABLE customers ADD UNIQUE KEY uq_customers_email (email)');
  // Snapshot existing delivery details before future profile edits.
  await pool.query(`UPDATE orders o JOIN customers c ON c.id = o.customer_id SET o.shipping_address = JSON_OBJECT(
    'nom', c.nom, 'prenom', c.prenom, 'email', c.email, 'telephone', c.telephone,
    'adresse', c.adresse, 'ville', c.ville, 'codePostal', c.code_postal) WHERE o.shipping_address IS NULL`);
  console.log('Customer account migration complete. Existing records and foreign keys preserved.');
}
if (require.main === module) migrate().catch(e => { console.error(e.message); process.exitCode = 1; }).finally(() => pool.end());
module.exports = migrate;
