const FINAL_CATALOG_SIZE = 90;
const FINAL_ADDITIONAL_REMOVAL_ID = 15;

function applyFinalCatalogPolicy(catalog) {
  const products = catalog.products.filter(
    (product) => product.imageUrl && product.id !== FINAL_ADDITIONAL_REMOVAL_ID,
  );

  if (products.length !== FINAL_CATALOG_SIZE) {
    throw new Error(
      `Politique catalogue finale invalide : ${products.length} produits au lieu de ${FINAL_CATALOG_SIZE}.`,
    );
  }

  const categoryIds = new Set(products.map((product) => product.categoryId));
  const brandIds = new Set(products.map((product) => product.brandId));

  return {
    ...catalog,
    products,
    categories: catalog.categories.filter((category) => categoryIds.has(category.id)),
    brands: catalog.brands.filter((brand) => brandIds.has(brand.id)),
    source: {
      ...catalog.source,
      sourceProductCount: catalog.products.length,
      removedWithoutImage: catalog.products.filter((product) => !product.imageUrl).length,
      additionalRemovalId: FINAL_ADDITIONAL_REMOVAL_ID,
      finalProductCount: products.length,
    },
  };
}

module.exports = {
  FINAL_CATALOG_SIZE,
  FINAL_ADDITIONAL_REMOVAL_ID,
  applyFinalCatalogPolicy,
};
