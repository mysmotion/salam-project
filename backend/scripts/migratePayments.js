const fs = require('node:fs');
const path = require('node:path');

async function migrate(pool) {
  for (const [name, definition] of [
    ['payment_status', "ENUM('legacy_unknown','unpaid','initializing','pending','paid','declined','cancelled','expired','review','simulated') NOT NULL DEFAULT 'legacy_unknown'"],
    ['payment_environment', "ENUM('sandbox','none','simulation') NULL"],
  ]) {
    const [columns] = await pool.query('SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?', ['orders', name]);
    if (!columns.length) await pool.query(`ALTER TABLE orders ADD COLUMN ${name} ${definition}`);
  }
  const source = fs.readFileSync(path.join(__dirname, '../../database/migration_payments.sql'), 'utf8').replace(/^--.*$/gm, '');
  for (const statement of source.split(';').map(s => s.trim()).filter(Boolean)) await pool.query(statement);
  // Extend enums in place; preserve all historical values and records.
  for (const [table, column, definition] of [
    ['orders', 'payment_status', "ENUM('legacy_unknown','unpaid','initializing','pending','paid','declined','cancelled','expired','review','simulated') NOT NULL DEFAULT 'legacy_unknown'"],
    ['orders', 'payment_environment', "ENUM('sandbox','none','simulation') NULL"],
    ['checkout_payments', 'status', "ENUM('initializing','pending','paid','declined','cancelled','expired','review','simulated','unpaid') NOT NULL"],
    ['checkout_payments', 'environment', "ENUM('sandbox','none','simulation') NOT NULL"],
  ]) {
    const [[field]] = await pool.query('SELECT COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?', [table, column]);
    if (!field.COLUMN_TYPE.includes(column.includes('environment') ? "'simulation'" : "'simulated'")) {
      await pool.query(`ALTER TABLE ${table} MODIFY COLUMN ${column} ${definition}`);
    }
  }
  // No backfill to "paid": historical simulated cards are explicitly unknown.
}
if (require.main === module) {
  require('dotenv').config({ path: path.join(__dirname, '../.env') });
  const { pool } = require('../src/config/db');
  migrate(pool).then(() => console.log('Payment schema ready; historical payments remain unverified.'))
    .catch(() => { console.error('Payment migration failed. Check schema permissions and configuration.'); process.exitCode = 1; })
    .finally(() => pool.end());
}
module.exports = migrate;
