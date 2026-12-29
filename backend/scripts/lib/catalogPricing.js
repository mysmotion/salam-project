const assert = require('assert/strict');
const plan = require('../../database/pricing/catalog-prices-2026-09-06.json');

function validatePricingPlan() {
  const byId = new Map(plan.products.map((row) => [row.id, row]));
  assert.equal(byId.size, plan.products.length, 'Duplicate pricing IDs.');
  for (const row of plan.products) {
    const range = plan.rules.ranges[row.category];
    assert.ok(range && Number.isInteger(row.proposedPrice), `Invalid price #${row.id}`);
    assert.ok(row.proposedPrice >= range[0] && row.proposedPrice <= range[1], `Outlier #${row.id}`);
    assert.ok(plan.sources[row.sourceKey], `Missing evidence #${row.id}`);
    assert.ok(row.basis === 'exact-local-offer' || row.reviewRequired, `Unmarked estimate #${row.id}`);
  }
  for (const chain of plan.rules.chains) {
    for (let i = 1; i < chain.length; i += 1) {
      assert.ok(byId.get(chain[i - 1]).proposedPrice < byId.get(chain[i]).proposedPrice,
        `Inconsistent comparison: ${chain.join(' < ')}`);
    }
  }
  return byId;
}

// Called only after the final catalog has selected its retained IDs.
function applyCatalogPricing(catalog) {
  const byId = validatePricingPlan();
  assert.equal(catalog.products.length, byId.size, 'Pricing plan does not cover the catalog.');
  const products = catalog.products.map((product) => {
    const price = byId.get(product.id);
    assert.ok(price, `Missing price #${product.id}`);
    assert.equal(product.name, price.name, `Model changed #${product.id}; review its price.`);
    assert.equal(product.brand, price.brand);
    assert.equal(product.category, price.category);
    return { ...product, price: price.proposedPrice.toFixed(2) };
  });
  return { ...catalog, products };
}

module.exports = { plan, validatePricingPlan, applyCatalogPricing };
