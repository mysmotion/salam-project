const fs = require('fs');
const path = require('path');
const { isDeepStrictEqual } = require('util');
const slugify = require('../../src/utils/slugify');
const { applyVerifiedProductDetails } = require('./verifiedProductDetails');
const { applyAspirateurMerchandising } = require('./aspirateurMerchandising');
const { applyApprovedCatalogDemoValues } = require('./approvedCatalogDemoValues');
const { applyFinalCatalogPolicy } = require('./finalCatalogPolicy');
const { applyCatalogPricing } = require('./catalogPricing');
const { applyCatalogDescriptions } = require('./catalogDescriptions');

const OFFICIAL_DIRECTORY = path.join(__dirname, '..', '..', 'database', 'official');
const MAIN_FILE = path.join(OFFICIAL_DIRECTORY, 'produits_maroc.sql');
const REFRIGERATOR_FILE = path.join(OFFICIAL_DIRECTORY, 'produits_refrigerateurs.sql');

const CATEGORY_ICONS = {
  Aspirateur: 'vacuum',
  Climatiseur: 'ac',
  Four: 'oven',
  'Lave-linge': 'washer',
  'Lave-vaisselle': 'dishwasher',
  'Micro-ondes': 'microwave',
  'Petit électroménager': 'blender',
  'Plaque de cuisson': 'oven',
  Réfrigérateur: 'fridge',
  Télévision: 'tv',
};

const INSERT_PATTERN = /INSERT\s+INTO\s+produit\s*\([^)]*\)\s*VALUES\s*\(N'((?:''|[^'])*)',\s*N'((?:''|[^'])*)',\s*N'((?:''|[^'])*)',\s*N'((?:''|[^'])*)',\s*(\d+(?:\.\d+)?),\s*(\d+)\s*\);/gi;

function decodeSqlString(value) {
  return value.replace(/''/g, "'");
}

function parseSqlFile(filePath) {
  const sql = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  const declaredInsertCount = (sql.match(/INSERT\s+INTO\s+produit/gi) || []).length;
  const products = [];

  for (const match of sql.matchAll(INSERT_PATTERN)) {
    products.push({
      nom: decodeSqlString(match[1]),
      marque: decodeSqlString(match[2]),
      categorie: decodeSqlString(match[3]),
      description: decodeSqlString(match[4]),
      prix: match[5],
      stock: Number(match[6]),
    });
  }

  if (!declaredInsertCount || products.length !== declaredInsertCount) {
    throw new Error(
      `${path.basename(filePath)}: ${products.length} lignes lues sur ${declaredInsertCount} INSERT détectés.`,
    );
  }

  return products;
}

function productKey(product) {
  return JSON.stringify([
    product.nom,
    product.marque,
    product.categorie,
    product.description,
    Number(product.prix).toFixed(2),
    product.stock,
  ]);
}

function loadOfficialCatalog() {
  const mainProducts = parseSqlFile(MAIN_FILE);
  const refrigeratorProducts = parseSqlFile(REFRIGERATOR_FILE);
  const seen = new Set();
  const products = [];
  let duplicatesRemoved = 0;
  let refrigeratorAdditions = 0;

  for (const product of mainProducts) {
    const key = productKey(product);
    if (seen.has(key)) {
      duplicatesRemoved += 1;
      continue;
    }
    seen.add(key);
    products.push(product);
  }

  for (const product of refrigeratorProducts) {
    const key = productKey(product);
    if (seen.has(key)) {
      duplicatesRemoved += 1;
      continue;
    }
    seen.add(key);
    products.push(product);
    refrigeratorAdditions += 1;
  }

  const categories = [...new Set(products.map((product) => product.categorie))]
    .sort((a, b) => a.localeCompare(b, 'fr'))
    .map((label, index) => ({
      id: index + 1,
      slug: slugify(label),
      label,
      description: null,
      icon: CATEGORY_ICONS[label] || null,
    }));

  const brands = [...new Set(products.map((product) => product.marque))]
    .sort((a, b) => a.localeCompare(b, 'fr'))
    .map((name, index) => ({
      id: index + 1,
      slug: slugify(name),
      name,
      description: null,
    }));

  const categoryIds = new Map(categories.map((category) => [category.label, category.id]));
  const brandIds = new Map(brands.map((brand) => [brand.name, brand.id]));
  const normalizedProducts = products.map((product, index) => {
    const id = index + 1;
    const normalizedProduct = {
      id,
      slug: `${slugify(product.nom)}-${slugify(product.marque)}-${id}`,
      name: product.nom,
      categoryId: categoryIds.get(product.categorie),
      brandId: brandIds.get(product.marque),
      category: product.categorie,
      brand: product.marque,
      description: product.description,
      price: Number(product.prix).toFixed(2),
      stock: product.stock,
      rating: 0,
      reviewCount: 0,
      specifications: {},
      imageUrl: null,
    };
    return applyApprovedCatalogDemoValues(
      applyAspirateurMerchandising(applyVerifiedProductDetails(normalizedProduct)),
    );
  });

  return applyCatalogDescriptions(applyCatalogPricing(applyFinalCatalogPolicy({
    categories,
    brands,
    products: normalizedProducts,
    source: {
      mainRows: mainProducts.length,
      refrigeratorRows: refrigeratorProducts.length,
      refrigeratorAdditions,
      duplicatesRemoved,
      files: [MAIN_FILE, REFRIGERATOR_FILE],
    },
  })));
}

async function insertOfficialCatalog(connection, catalog) {
  for (const category of catalog.categories) {
    await connection.query(
      'INSERT INTO categories (id, slug, label, description, icon) VALUES (?, ?, ?, ?, ?)',
      [category.id, category.slug, category.label, category.description, category.icon],
    );
  }

  for (const brand of catalog.brands) {
    await connection.query(
      'INSERT INTO brands (id, slug, name, description) VALUES (?, ?, ?, ?)',
      [brand.id, brand.slug, brand.name, brand.description],
    );
  }

  for (const product of catalog.products) {
    await connection.query(
      `INSERT INTO products
        (id, slug, name, category_id, brand_id, price, discount_percent, rating, review_count,
         stock, is_new, is_featured, short_description, description, specifications, image_url)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, FALSE, FALSE, ?, ?, ?, ?)`,
      [
        product.id,
        product.slug,
        product.name,
        product.categoryId,
        product.brandId,
        product.price,
        product.rating || 0,
        product.reviewCount || 0,
        product.stock,
        product.shortDescription || product.description,
        product.description,
        JSON.stringify(product.specifications || {}),
        product.imageUrl || null,
      ],
    );
  }
}

async function validateImportedCatalog(connection, catalog) {
  const [rows] = await connection.query(
    `SELECT p.id, p.slug, p.name, p.price, p.stock, p.rating, p.review_count,
            p.short_description, p.description,
            p.specifications, p.image_url,
            c.label AS category, b.name AS brand
     FROM products p
     JOIN categories c ON c.id = p.category_id
     JOIN brands b ON b.id = p.brand_id
     ORDER BY p.id`,
  );

  if (rows.length !== catalog.products.length) {
    throw new Error(`Validation: ${rows.length} produits MySQL au lieu de ${catalog.products.length}.`);
  }

  for (let index = 0; index < rows.length; index += 1) {
    const actual = rows[index];
    const expected = catalog.products[index];
    const matches = actual.id === expected.id
      && actual.slug === expected.slug
      && actual.name === expected.name
      && actual.brand === expected.brand
      && actual.category === expected.category
      && actual.short_description === (expected.shortDescription || expected.description)
      && actual.description === expected.description
      && isDeepStrictEqual(
        typeof actual.specifications === 'string'
          ? JSON.parse(actual.specifications)
          : (actual.specifications || {}),
        expected.specifications || {},
      )
      && actual.image_url === (expected.imageUrl || null)
      && Number(actual.price).toFixed(2) === expected.price
      && Number(actual.stock) === expected.stock
      && Number(actual.rating).toFixed(1) === Number(expected.rating || 0).toFixed(1)
      && Number(actual.review_count) === Number(expected.reviewCount || 0);
    if (!matches) {
      throw new Error(`Validation: divergence sur le produit officiel #${expected.id} (${expected.name}).`);
    }
  }

  const [[counts]] = await connection.query(
    `SELECT
       (SELECT COUNT(*) FROM products) AS products,
       (SELECT COUNT(DISTINCT slug) FROM products) AS product_slugs,
       (SELECT COUNT(*) FROM categories) AS categories,
       (SELECT COUNT(*) FROM brands) AS brands`,
  );

  if (Number(counts.product_slugs) !== catalog.products.length
    || Number(counts.categories) !== catalog.categories.length
    || Number(counts.brands) !== catalog.brands.length) {
    throw new Error('Validation: doublon de slug ou référentiel catégorie/marque incomplet.');
  }

  return counts;
}

async function replaceOfficialCatalog(connection, catalog) {
  await connection.beginTransaction();
  try {
    // Une réimportation ne doit pas détacher les commandes déjà créées avec
    // ce même catalogue officiel. Les anciennes lignes de démonstration ne
    // correspondent à aucun slug officiel et restent donc volontairement NULL.
    const officialIdBySlug = new Map(catalog.products.map((product) => [product.slug, product.id]));
    const [linkedOrderItems] = await connection.query(
      `SELECT oi.id, p.slug
       FROM order_items oi
       JOIN products p ON p.id = oi.product_id`,
    );
    const orderItemLinksToRestore = linkedOrderItems
      .map((item) => ({ orderItemId: item.id, productId: officialIdBySlug.get(item.slug) }))
      .filter((item) => item.productId);

    await connection.query('DELETE FROM products');
    await connection.query('DELETE FROM categories');
    await connection.query('DELETE FROM brands');
    await insertOfficialCatalog(connection, catalog);
    for (const link of orderItemLinksToRestore) {
      await connection.query(
        'UPDATE order_items SET product_id = ? WHERE id = ?',
        [link.productId, link.orderItemId],
      );
    }
    const counts = await validateImportedCatalog(connection, catalog);
    await connection.commit();
    return counts;
  } catch (error) {
    await connection.rollback();
    throw error;
  }
}

module.exports = {
  loadOfficialCatalog,
  insertOfficialCatalog,
  replaceOfficialCatalog,
  validateImportedCatalog,
};
