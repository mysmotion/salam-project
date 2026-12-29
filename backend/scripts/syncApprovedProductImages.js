const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const { isDeepStrictEqual } = require('util');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { pool } = require('../src/config/db');
const {
  APPROVED_PRODUCT_MODELS,
  CONNECTED_PRODUCT_IMAGES,
  resolveProductImageFile,
  resolveProductImageUrl,
} = require('./lib/approvedProductImageMapping');

async function rowsById(connection) {
  const [rows] = await connection.query(
    `SELECT p.*, b.name AS brand, c.label AS category
       FROM products p
       JOIN brands b ON b.id = p.brand_id
       JOIN categories c ON c.id = p.category_id
      ORDER BY p.id`,
  );
  return new Map(rows.map((row) => [Number(row.id), row]));
}

async function main() {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    const before = await rowsById(connection);
    const targetIds = new Set(CONNECTED_PRODUCT_IMAGES.map(({ sqlId }) => sqlId));

    assert.equal(targetIds.size, CONNECTED_PRODUCT_IMAGES.length, 'Un produit ne peut recevoir qu’une image principale.');

    for (const mapping of CONNECTED_PRODUCT_IMAGES) {
      const product = before.get(mapping.sqlId);
      const approved = APPROVED_PRODUCT_MODELS[mapping.sqlId];
      assert.ok(product, `Produit MySQL introuvable : #${mapping.sqlId}`);
      assert.ok(approved, `Modèle approuvé introuvable : #${mapping.sqlId}`);
      assert.equal(product.brand, approved.brand, `Marque inattendue pour #${mapping.sqlId}`);
      assert.equal(product.category, approved.category, `Catégorie inattendue pour #${mapping.sqlId}`);
      if (mapping.detectedBrand !== 'Non lisible') {
        assert.equal(mapping.detectedBrand, approved.brand, `Marque visuelle non concordante pour #${mapping.sqlId}`);
      }
      assert.equal(mapping.likelyModel, approved.model, `Modèle non concordant pour #${mapping.sqlId}`);
      assert.ok(fs.existsSync(resolveProductImageFile(mapping.relativePath)), `Image absente : ${mapping.filename}`);

      await connection.query(
        'UPDATE products SET image_url = ? WHERE id = ?',
        [resolveProductImageUrl(mapping.relativePath), mapping.sqlId],
      );
    }

    const after = await rowsById(connection);
    for (const [id, previous] of before) {
      const current = after.get(id);
      assert.ok(current, `Produit supprimé pendant la synchronisation : #${id}`);
      if (targetIds.has(id)) {
        const {
          image_url: previousImage,
          updated_at: previousUpdatedAt,
          ...previousImmutable
        } = previous;
        const {
          image_url: currentImage,
          updated_at: currentUpdatedAt,
          ...currentImmutable
        } = current;
        assert.ok(isDeepStrictEqual(currentImmutable, previousImmutable), `Champ non-image modifié pour #${id}`);
        const expectedImage = CONNECTED_PRODUCT_IMAGES.find(({ sqlId }) => sqlId === id);
        assert.equal(currentImage, resolveProductImageUrl(expectedImage.relativePath), `L’image de #${id} est incorrecte`);
      } else {
        assert.ok(isDeepStrictEqual(current, previous), `Produit hors périmètre modifié : #${id}`);
      }
    }

    await connection.commit();
    console.log(`Images principales synchronisées pour ${CONNECTED_PRODUCT_IMAGES.length} produits mappés.`);
    console.log(`IDs connectés : ${[...targetIds].sort((a, b) => a - b).join(', ')}`);
    console.log('Prix, stocks, IDs, catégories, routage et produits hors périmètre inchangés.');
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
