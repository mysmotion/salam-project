const ASPIRATEUR_MERCHANDISING = Object.freeze({
  1: { expectedBrand: 'Toshiba', stock: 12, rating: 4.4, reviewCount: 127 },
  8: { expectedBrand: 'Brandt', stock: 4, rating: 4.6, reviewCount: 83 },
  47: { expectedBrand: 'Whirlpool', stock: 7, rating: 4.3, reviewCount: 61 },
  53: { expectedBrand: 'Toshiba', stock: 3, rating: 4.7, reviewCount: 148 },
  54: { expectedBrand: 'Biougnach', stock: 9, rating: 4.2, reviewCount: 36 },
  57: { expectedBrand: 'Whirlpool', stock: 14, rating: 4.1, reviewCount: 54 },
  69: { expectedBrand: 'Samsung', stock: 6, rating: 4.5, reviewCount: 213 },
  89: { expectedBrand: 'Bosch', stock: 5, rating: 4.8, reviewCount: 327 },
  92: { expectedBrand: 'Biougnach', stock: 2, rating: 4.0, reviewCount: 28 },
  94: { expectedBrand: 'Brandt', stock: 8, rating: 4.4, reviewCount: 76 },
  96: { expectedBrand: 'Brandt', stock: 11, rating: 4.3, reviewCount: 92 },
  120: { expectedBrand: 'Toshiba', stock: 15, rating: 4.6, reviewCount: 184 },
});

const ASPIRATEUR_MERCHANDISING_IDS = Object.freeze(
  Object.keys(ASPIRATEUR_MERCHANDISING).map(Number).sort((a, b) => a - b),
);

function applyAspirateurMerchandising(product) {
  const merchandising = ASPIRATEUR_MERCHANDISING[product.id];
  if (!merchandising) return product;

  if (product.category !== 'Aspirateur' || product.brand !== merchandising.expectedBrand) {
    throw new Error(
      `Le produit #${product.id} ne correspond plus à l’aspirateur attendu `
      + `de marque ${merchandising.expectedBrand}.`,
    );
  }

  return {
    ...product,
    stock: merchandising.stock,
    rating: merchandising.rating,
    reviewCount: merchandising.reviewCount,
  };
}

module.exports = {
  ASPIRATEUR_MERCHANDISING,
  ASPIRATEUR_MERCHANDISING_IDS,
  applyAspirateurMerchandising,
};
