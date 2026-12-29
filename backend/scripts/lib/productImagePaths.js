const path = require('path');

const PRODUCT_IMAGE_ROOT = path.join(
  __dirname,
  '..',
  '..',
  '..',
  'frontend',
  'assets',
  'images',
  'products',
);

const CATEGORY_IMAGE_IDS = Object.freeze({
  climatiseurs: Object.freeze([21, 22, 40, 67, 82, 99, 135, 138]),
  fours: Object.freeze([5, 12, 103, 118, 128, 131, 134]),
  'lave-linge': Object.freeze([17, 18, 24, 27, 46, 63, 64, 76, 110, 130]),
  'lave-vaisselle': Object.freeze([9, 13, 15, 28, 30, 55, 66, 71, 133, 139]),
  'micro-ondes': Object.freeze([2, 3, 14, 26, 37, 41, 42, 45, 59, 147]),
  'petit-electromenager': Object.freeze([32, 33, 51, 93, 98, 112, 132, 136, 141]),
  'plaques-cuisson': Object.freeze([10, 20, 72, 106, 114, 117, 123, 124, 149]),
  refrigerateurs: Object.freeze([23, 29, 48, 58, 79, 86, 109, 127]),
  televisions: Object.freeze([4, 34, 38, 60, 74, 81, 84, 88, 95, 108]),
});

const PRODUCT_IMAGE_PATHS = Object.freeze(Object.fromEntries(
  Object.entries(CATEGORY_IMAGE_IDS).flatMap(([folder, ids]) => (
    ids.map((id) => [id, `${folder}/product_${id}.png`])
  )),
));

const UPLOADED_IMAGE_IDS = Object.freeze([
  21, 22, 40, 67, 82, 99,
  17, 18, 24, 27, 46, 63, 64,
  9, 13, 15, 28, 30, 55, 66, 71, 133, 139,
  32, 33, 51, 93, 98, 112, 132, 136, 141,
  10, 20, 72, 106, 114, 117, 123, 124, 149,
  23, 29, 48, 58, 79, 86, 109, 127,
  4, 34, 38, 60, 74, 81, 84, 88, 95, 108,
].sort((a, b) => a - b));

function resolveProductImageFile(relativePath) {
  return path.join(PRODUCT_IMAGE_ROOT, ...relativePath.split('/'));
}

function resolveProductImageUrl(relativePath) {
  const publicApiUrl = (process.env.PUBLIC_API_URL
    || `http://localhost:${process.env.PORT || 5050}`)
    .replace(/\/$/, '');
  const encodedPath = relativePath.split('/').map(encodeURIComponent).join('/');
  return `${publicApiUrl}/images/products/${encodedPath}`;
}

module.exports = {
  CATEGORY_IMAGE_IDS,
  PRODUCT_IMAGE_PATHS,
  PRODUCT_IMAGE_ROOT,
  UPLOADED_IMAGE_IDS,
  resolveProductImageFile,
  resolveProductImageUrl,
};
