const assert = require('assert/strict');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { pool } = require('../src/config/db');
const { plan, validatePricingPlan } = require('./lib/catalogPricing');

async function main() {
  const args = process.argv.slice(2);
  assert.ok(args.length <= 1 && args.every((arg) => ['--apply', '--rollback'].includes(arg)),
    'Usage: node scripts/syncCatalogPrices.js [--apply|--rollback]. Default: read-only preview.');
  const write = args.length > 0;
  const rollback = args[0] === '--rollback';
  const byId = validatePricingPlan();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [before] = await connection.query(`SELECT * FROM products ORDER BY id${write ? ' FOR UPDATE' : ''}`);
    const [categories] = await connection.query('SELECT id, label FROM categories');
    const [brands] = await connection.query('SELECT id, name FROM brands');
    assert.deepEqual(before.map((r) => r.id), [...byId.keys()].sort((a, b) => a - b), 'Catalog IDs changed.');
    let changed = 0;
    for (const row of before) {
      const entry = byId.get(row.id);
      assert.equal(row.name, entry.name, `Model mismatch #${row.id}`);
      assert.equal(categories.find((c) => c.id === row.category_id)?.label, entry.category);
      assert.equal(brands.find((b) => b.id === row.brand_id)?.name, entry.brand);
      assert.equal(Number(row.discount_percent), 0, `Discount changed #${row.id}; re-audit final prices.`);
      const target = rollback ? entry.currentPrice : entry.proposedPrice;
      const expected = rollback ? entry.proposedPrice : entry.currentPrice;
      // Re-running is safe, but never overwrite an unrelated administrator price change.
      assert.ok(Number(row.price) === expected || Number(row.price) === target, `Price changed since audit #${row.id}`);
      if (Number(row.price) !== target) {
        changed += 1;
        if (write) await connection.execute(
          'UPDATE products SET price = ?, updated_at = updated_at WHERE id = ?',
          [target.toFixed(2), row.id],
        );
      }
    }
    if (write) {
      const [after] = await connection.query('SELECT * FROM products ORDER BY id');
      for (let i = 0; i < before.length; i += 1) {
        const { price: oldPrice, ...oldFields } = before[i];
        const { price: newPrice, ...newFields } = after[i];
        assert.deepEqual(newFields, oldFields, `Non-price field changed #${before[i].id}`);
        const entry = byId.get(before[i].id);
        assert.equal(Number(newPrice), rollback ? entry.currentPrice : entry.proposedPrice);
      }
      await connection.commit();
    } else await connection.rollback();
    const changes = plan.products.map((r) => ({ id: r.id, model: r.model, old: r.currentPrice,
      new: r.proposedPrice, delta: Math.round((r.proposedPrice - r.currentPrice) * 100) / 100 }));
    console.log(JSON.stringify({ mode: write ? (rollback ? 'rollback' : 'applied') : 'preview', rows: before.length,
      changed, averageOld: plan.products.reduce((s, r) => s + r.currentPrice, 0) / before.length,
      averageNew: plan.products.reduce((s, r) => s + r.proposedPrice, 0) / before.length,
      biggestAbsoluteCorrection: changes.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0],
      uncertainIds: plan.products.filter((r) => r.reviewRequired).map((r) => r.id),
      nonPriceFieldsChanged: 0 }, null, 2));
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => pool.end());
