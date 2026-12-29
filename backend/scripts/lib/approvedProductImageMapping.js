const { VERIFIED_PRODUCT_DETAILS } = require('./verifiedProductDetails');
const {
  PRODUCT_IMAGE_PATHS,
  PRODUCT_IMAGE_ROOT,
  UPLOADED_IMAGE_IDS,
  resolveProductImageFile,
  resolveProductImageUrl,
} = require('./productImagePaths');

function extractModel(details) {
  if (details.model) return details.model;
  if (details.specifications?.Modèle) return details.specifications.Modèle;
  const identity = details.name.split(' — ')[0];
  return identity.slice(details.expectedBrand.length).trim();
}

const APPROVED_PRODUCT_MODELS = Object.freeze(Object.fromEntries(
  Object.entries(VERIFIED_PRODUCT_DETAILS)
    .filter(([, details]) => details.expectedCategory !== 'Aspirateur')
    .map(([rawId, details]) => [Number(rawId), Object.freeze({
      category: details.expectedCategory,
      brand: details.expectedBrand,
      model: extractModel(details),
    })]),
));

function mappingForId(id, source) {
  const approved = APPROVED_PRODUCT_MODELS[id];
  const relativePath = PRODUCT_IMAGE_PATHS[id];
  if (!approved || !relativePath) {
    throw new Error(`Image principale sans modèle approuvé ou chemin final : #${id}`);
  }
  return Object.freeze({
    filename: `product_${id}.png`,
    category: approved.category,
    detectedBrand: approved.brand,
    likelyModel: approved.model,
    sqlId: id,
    confidence: 'HIGH',
    status: 'MAIN',
    source,
    relativePath,
  });
}

const uploadedIds = new Set(UPLOADED_IMAGE_IDS);
const retiredProductIds = new Set([15]);
const PRODUCT_IMAGE_INTAKE = Object.freeze(
  UPLOADED_IMAGE_IDS.map((id) => mappingForId(id, 'UPLOADED_ZIP')),
);
const CONNECTED_PRODUCT_IMAGES = Object.freeze(
  Object.keys(PRODUCT_IMAGE_PATHS)
    .map(Number)
    .filter((id) => !retiredProductIds.has(id))
    .sort((a, b) => a - b)
    .map((id) => mappingForId(id, uploadedIds.has(id) ? 'UPLOADED_ZIP' : 'RETAINED_APPROVED')),
);

module.exports = {
  APPROVED_PRODUCT_MODELS,
  CONNECTED_PRODUCT_IMAGES,
  PRODUCT_IMAGE_INTAKE,
  PRODUCT_IMAGE_ROOT,
  resolveProductImageFile,
  resolveProductImageUrl,
};
