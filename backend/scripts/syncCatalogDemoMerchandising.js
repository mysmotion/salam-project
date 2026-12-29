const assert = require('assert/strict');
const path = require('path');
const { isDeepStrictEqual } = require('util');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { pool } = require('../src/config/db');
const { loadOfficialCatalog } = require('./lib/officialCatalog');

async function readRows(connection) {
  const [rows] = await connection.query(
    `SELECT p.*, b.name AS brand, c.label AS category
       FROM products p
       JOIN brands b ON b.id = p.brand_id
       JOIN categories c ON c.id = p.category_id
      ORDER BY p.id`,
  );
  return rows;
}

async function main() {
  const expectedProducts = loadOfficialCatalog().products;
  const expectedById = new Map(expectedProducts.map((product) => [product.id, product]));
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    const before = await readRows(connection);
    assert.equal(before.length, expectedProducts.length, 'Le catalogue MySQL ne contient pas 150 produits.');

    const reviewIds = [];
    const stockIds = [];
    for (const row of before) {
      const id = Number(row.id);
      const expected = expectedById.get(id);
      assert.ok(expected, `Produit officiel introuvable : #${id}`);

      if (Number(row.rating).toFixed(1) !== Number(expected.rating).toFixed(1)
        || Number(row.review_count) !== Number(expected.reviewCount)) {
        reviewIds.push(id);
      }
      if (Number(row.stock) !== Number(expected.stock)) stockIds.push(id);

      await connection.query(
        'UPDATE products SET rating = ?, review_count = ?, stock = ? WHERE id = ?',
        [expected.rating, expected.reviewCount, expected.stock, id],
      );
    }

    const after = await readRows(connection);
    for (let index = 0; index < before.length; index += 1) {
      const previous = before[index];
      const current = after[index];
      const expected = expectedById.get(Number(previous.id));
      assert.equal(Number(current.rating).toFixed(1), Number(expected.rating).toFixed(1));
      assert.equal(Number(current.review_count), Number(expected.reviewCount));
      assert.equal(Number(current.stock), Number(expected.stock));

      const {
        rating: previousRating,
        review_count: previousReviews,
        stock: previousStock,
        updated_at: previousUpdatedAt,
        ...previousImmutable
      } = previous;
      const {
        rating: currentRating,
        review_count: currentReviews,
        stock: currentStock,
        updated_at: currentUpdatedAt,
        ...currentImmutable
      } = current;
      assert.ok(isDeepStrictEqual(currentImmutable, previousImmutable), `Champ hors merchandising modifié : #${previous.id}`);
    }

    await connection.commit();
    console.log(`Valeurs avis ajoutées/corrigées : ${reviewIds.length} produits.`);
    console.log(`IDs avis : ${reviewIds.join(', ') || 'aucun'}`);
    console.log(`Valeurs stock ajoutées/corrigées : ${stockIds.length} produits.`);
    console.log(`IDs stock : ${stockIds.join(', ') || 'aucun'}`);
    console.log('Les notes et avis sont des données de démonstration PFA déterministes.');
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`Synchronisation impossible : ${error.message}`);
  process.exit(1);
});
