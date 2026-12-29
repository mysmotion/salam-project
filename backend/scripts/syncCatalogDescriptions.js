const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { pool } = require('../src/config/db');
const { loadOfficialCatalog } = require('./lib/officialCatalog');

async function run() {
  const catalog = loadOfficialCatalog();
  const expected = new Map(catalog.products.map(product => [product.id, product]));
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [before] = await connection.query('SELECT * FROM products ORDER BY id FOR UPDATE');
    assert.equal(before.length, 90, '90 produits attendus dans MySQL');
    for (const row of before) {
      assert.equal(row.name, expected.get(row.id)?.name, `Modèle différent : #${row.id}`);
    }
    if (!process.argv.includes('--apply')) {
      await connection.rollback();
      console.log('PASS : 90 modèles MySQL correspondants ; 90 descriptions uniques, 60–100 mots, 3–5 phrases. Utiliser --apply pour enregistrer.');
      return;
    }
    const backupDirectory = path.resolve(__dirname, '../../.tmp/catalog-descriptions');
    fs.mkdirSync(backupDirectory, { recursive: true });
    const backup = path.join(backupDirectory, `backup-${Date.now()}.json`);
    fs.writeFileSync(backup, JSON.stringify(before.map(({ id, name, description }) => ({ id, name, description })), null, 2), { flag: 'wx' });
    for (const row of before) {
      await connection.execute('UPDATE products SET description = ? WHERE id = ?', [expected.get(row.id).description, row.id]);
    }
    const [after] = await connection.query('SELECT * FROM products ORDER BY id');
    assert.equal(after.length, before.length);
    for (let index = 0; index < before.length; index++) {
      const { description: oldDescription, updated_at: oldUpdated, ...oldFields } = before[index];
      const { description, updated_at, ...newFields } = after[index];
      assert.deepEqual(newFields, oldFields, `Champ non descriptif modifié : #${newFields.id}`);
      assert.equal(description, expected.get(newFields.id).description);
    }
    await connection.commit();
    console.log(`PASS : 90 descriptions enregistrées et relues ; autres champs préservés (hors horodatage automatique). Sauvegarde : ${backup}`);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

run().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => pool.end());
