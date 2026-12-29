const assert = require('assert/strict');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { pool } = require('../src/config/db');
const {
  ASPIRATEUR_MERCHANDISING,
  ASPIRATEUR_MERCHANDISING_IDS,
} = require('./lib/aspirateurMerchandising');

async function selectAspirateurs(connection, lock = false) {
  const placeholders = ASPIRATEUR_MERCHANDISING_IDS.map(() => '?').join(', ');
  const [rows] = await connection.query(
    `SELECT p.id, p.slug, p.name, p.price, p.stock, p.rating, p.review_count,
            p.short_description, p.description, p.specifications, p.image_url,
            p.category_id, p.brand_id, b.name AS brand, c.label AS category
     FROM products p
     JOIN brands b ON b.id = p.brand_id
     JOIN categories c ON c.id = p.category_id
     WHERE p.id IN (${placeholders})
     ORDER BY p.id${lock ? ' FOR UPDATE' : ''}`,
    ASPIRATEUR_MERCHANDISING_IDS,
  );
  return rows;
}

function immutableFields(row) {
  const { stock, rating, review_count: reviewCount, ...immutable } = row;
  return immutable;
}

async function run() {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    const before = await selectAspirateurs(connection, true);
    if (before.length !== ASPIRATEUR_MERCHANDISING_IDS.length) {
      throw new Error(
        `Sécurité: ${before.length} aspirateurs trouvés au lieu de ${ASPIRATEUR_MERCHANDISING_IDS.length}.`,
      );
    }

    const immutableBefore = new Map(before.map((row) => [row.id, immutableFields(row)]));
    for (const row of before) {
      const expected = ASPIRATEUR_MERCHANDISING[row.id];
      if (row.category !== 'Aspirateur' || row.brand !== expected.expectedBrand) {
        throw new Error(`Sécurité: identité inattendue pour l’aspirateur #${row.id}.`);
      }

      const [result] = await connection.query(
        'UPDATE products SET stock = ?, rating = ?, review_count = ? WHERE id = ?',
        [expected.stock, expected.rating, expected.reviewCount, row.id],
      );
      if (result.affectedRows !== 1) {
        throw new Error(`La mise à jour de l’aspirateur #${row.id} n’a affecté aucune ligne.`);
      }
    }

    const after = await selectAspirateurs(connection);
    for (const row of after) {
      const expected = ASPIRATEUR_MERCHANDISING[row.id];
      assert.deepEqual(immutableFields(row), immutableBefore.get(row.id));
      assert.equal(Number(row.stock), expected.stock);
      assert.equal(Number(row.rating).toFixed(1), expected.rating.toFixed(1));
      assert.equal(Number(row.review_count), expected.reviewCount);
    }

    await connection.commit();
    console.log(`Stock et avis synchronisés pour ${after.length} aspirateurs.`);
    after.forEach((row) => {
      console.log(
        `#${row.id}: stock ${row.stock}, note ${Number(row.rating).toFixed(1)}, ${row.review_count} avis`,
      );
    });
    console.log('IDs, prix, noms, marques, descriptions, spécifications et images : inchangés.');
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
    await pool.end();
  }
}

run().catch((error) => {
  console.error(`Synchronisation impossible : ${error.message}`);
  process.exit(1);
});
