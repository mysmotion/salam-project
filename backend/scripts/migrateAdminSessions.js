require('dotenv').config();
const { pool } = require('../src/config/db');

async function run() {
  const [columns] = await pool.query(`SELECT COLUMN_NAME FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'session_version'`);
  if (!columns.length) {
    await pool.query('ALTER TABLE users ADD COLUMN session_version INT UNSIGNED NOT NULL DEFAULT 0 AFTER role');
    console.log('Added users.session_version. Existing admin sessions are now invalidated.');
  } else {
    console.log('users.session_version already exists.');
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => pool.end());
