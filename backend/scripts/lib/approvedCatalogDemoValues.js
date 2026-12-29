/*
 * Stable demo merchandising values approved for the PFA catalog.
 *
 * These are seeded catalog values, not claims about real customer reviews.
 * Keeping them keyed by SQL ID makes repeat imports deterministic and avoids
 * generating ratings, review counts, or stock in the browser.
 */

const APPROVED_CATALOG_DEMO_VALUES = Object.freeze({
  4: { rating: 4.7, reviewCount: 326, stock: 18 },
  10: { rating: 4.7, reviewCount: 214, stock: 11 },
  20: { rating: 4.6, reviewCount: 137, stock: 8 },
  23: { rating: 4.6, reviewCount: 174, stock: 18 },
  29: { rating: 4.7, reviewCount: 261, stock: 12 },
  32: { rating: 4.6, reviewCount: 186, stock: 24 },
  33: { rating: 4.8, reviewCount: 413, stock: 8 },
  34: { rating: 4.6, reviewCount: 487, stock: 26 },
  38: { rating: 4.8, reviewCount: 219, stock: 9 },
  48: { rating: 4.8, reviewCount: 419, stock: 20 },
  51: { rating: 4.5, reviewCount: 128, stock: 17 },
  58: { rating: 4.5, reviewCount: 83, stock: 7 },
  60: { rating: 4.5, reviewCount: 271, stock: 21 },
  72: { rating: 4.5, reviewCount: 96, stock: 16 },
  74: { rating: 4.8, reviewCount: 412, stock: 17 },
  79: { rating: 4.8, reviewCount: 337, stock: 5 },
  81: { rating: 4.7, reviewCount: 358, stock: 14 },
  84: { rating: 4.9, reviewCount: 531, stock: 12 },
  86: { rating: 4.6, reviewCount: 142, stock: 16 },
  88: { rating: 4.4, reviewCount: 113, stock: 10 },
  93: { rating: 4.7, reviewCount: 243, stock: 19 },
  95: { rating: 4.6, reviewCount: 294, stock: 15 },
  98: { rating: 4.6, reviewCount: 326, stock: 14 },
  106: { rating: 4.8, reviewCount: 368, stock: 22 },
  108: { rating: 4.4, reviewCount: 86, stock: 13 },
  109: { rating: 4.4, reviewCount: 58, stock: 10 },
  112: { rating: 4.7, reviewCount: 287, stock: 21 },
  114: { rating: 4.6, reviewCount: 183, stock: 14 },
  117: { rating: 4.5, reviewCount: 121, stock: 18 },
  122: { rating: 4.7, reviewCount: 167, stock: 8 },
  123: { rating: 4.4, reviewCount: 67, stock: 9 },
  124: { rating: 4.8, reviewCount: 294, stock: 20 },
  127: { rating: 4.7, reviewCount: 196, stock: 9 },
  132: { rating: 4.6, reviewCount: 157, stock: 18 },
  136: { rating: 4.5, reviewCount: 113, stock: 16 },
  137: { rating: 4.6, reviewCount: 623, stock: 29 },
  141: { rating: 4.4, reviewCount: 89, stock: 10 },
  149: { rating: 4.5, reviewCount: 105, stock: 13 },
});

const APPROVED_CATALOG_DEMO_IDS = Object.freeze(
  Object.keys(APPROVED_CATALOG_DEMO_VALUES).map(Number).sort((a, b) => a - b),
);

const MAINSTREAM_BRANDS = new Set(['Bosch', 'Samsung', 'LG', 'Toshiba', 'Whirlpool']);
const ESTABLISHED_BRANDS = new Set(['Beko', 'Brandt']);

function stableHash(product, salt) {
  const input = `${product.id}|${product.brand}|${product.category}|${salt}`;
  let hash = 2166136261;
  for (const character of input) {
    hash ^= character.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function deterministicReviewCount(product) {
  let minimum = 18;
  let spread = 145;
  if (MAINSTREAM_BRANDS.has(product.brand)) {
    minimum = 47;
    spread = 405;
  } else if (ESTABLISHED_BRANDS.has(product.brand)) {
    minimum = 31;
    spread = 270;
  }
  let count = minimum + (stableHash(product, 'reviews') % spread);
  if (count % 10 === 0) count += 3;
  if (count % 25 === 0) count += 2;
  return count;
}

function deterministicCatalogValues(product) {
  const hasSeededReviews = Number(product.rating) >= 4.0
    && Number(product.reviewCount) > 0;
  const hasConsistentStock = Number.isInteger(Number(product.stock))
    && Number(product.stock) >= 1
    && Number(product.stock) <= 30;

  return {
    rating: hasSeededReviews
      ? Number(product.rating)
      : Number((4.1 + ((stableHash(product, 'rating') % 9) / 10)).toFixed(1)),
    reviewCount: hasSeededReviews
      ? Number(product.reviewCount)
      : deterministicReviewCount(product),
    stock: hasConsistentStock
      ? Number(product.stock)
      : 1 + (stableHash(product, 'stock') % 24),
  };
}

function applyApprovedCatalogDemoValues(product) {
  const values = APPROVED_CATALOG_DEMO_VALUES[product.id];
  return {
    ...product,
    ...(values || deterministicCatalogValues(product)),
  };
}

module.exports = {
  APPROVED_CATALOG_DEMO_VALUES,
  APPROVED_CATALOG_DEMO_IDS,
  applyApprovedCatalogDemoValues,
  deterministicCatalogValues,
};
