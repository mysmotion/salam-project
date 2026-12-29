const ApiError = require('../utils/ApiError');

// Integer centimes throughout checkout. Preserve the catalogue's existing
// whole-dirham rounding for discounted prices, without floating point maths.
function minor(value) {
  const match = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(String(value));
  if (!match) throw new ApiError(422, 'Montant invalide.');
  return Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0'));
}
function finalPrice(product) {
  const price = minor(product.price);
  const discount = Number(product.discount_percent);
  if (!Number.isInteger(discount) || discount < 0 || discount > 90) throw new ApiError(422, 'Remise invalide.');
  return discount ? Math.floor((price * (100 - discount) + 5000) / 10000) * 100 : price;
}
function decimal(value) {
  if (!Number.isSafeInteger(value) || value < 0 || value > 9999999999) throw new ApiError(422, 'Montant de commande trop élevé.');
  return `${Math.floor(value / 100)}.${String(value % 100).padStart(2, '0')}`;
}
module.exports = { minor, finalPrice, decimal };
