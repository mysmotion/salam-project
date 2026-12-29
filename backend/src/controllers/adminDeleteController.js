const { pool } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

async function getCustomerDeletionImpact(db, customerId) {
  const [[impact]] = await db.query(
    `SELECT
       (SELECT COUNT(*) FROM orders WHERE customer_id = ?) AS orderCount,
       (SELECT COUNT(*) FROM customer_messages WHERE customer_id = ?) AS messageCount`,
    [customerId, customerId]
  );
  return {
    orderCount: Number(impact.orderCount),
    messageCount: Number(impact.messageCount),
  };
}

exports.customerImpact = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT id FROM customers WHERE id = ?', [req.params.id]);
  if (!rows.length) throw new ApiError(404, 'Client introuvable.');
  res.json({ success: true, data: await getCustomerDeletionImpact(pool, req.params.id) });
});
// Parent row locks prevent new foreign-key references during the checks.
function remove(table, references = []) {
  return asyncHandler(async (req, res) => {
    const db = await pool.getConnection();
    try {
      await db.beginTransaction();
      const [rows] = await db.query('SELECT id FROM ?? WHERE id = ? FOR UPDATE', [table, req.params.id]);
      if (!rows.length) throw new ApiError(404, 'Enregistrement introuvable.');
      if (table === 'orders') {
        const [[order]] = await db.query('SELECT payment_method, payment_status, payment_environment FROM orders WHERE id=?', [req.params.id]);
        if (order.payment_method === 'carte' && !(order.payment_status === 'simulated' && order.payment_environment === 'simulation')) throw new ApiError(409, 'Conservez la commande et son historique de paiement. Utilisez l’archivage.');
      }
      if (table === 'customers') {
        const impact = await getCustomerDeletionImpact(db, req.params.id);
        if (impact.orderCount || impact.messageCount) {
          throw new ApiError(
            409,
            'Ce client ne peut pas être supprimé tant que son historique est lié.',
            impact
          );
        }
      }
      for (const [child, column] of references) {
        const [linked] = await db.query('SELECT id FROM ?? WHERE ?? = ? LIMIT 1', [child, column, req.params.id]);
        if (linked.length) throw new ApiError(409, 'Suppression impossible : des commandes ou messages sont liés à cet enregistrement. Supprimez les enregistrements de test liés au préalable.');
      }
      await db.query('DELETE FROM ?? WHERE id = ?', [table, req.params.id]);
      await db.commit();
      await require('../utils/auditLog')(req, { action: ({products:'product',customers:'customer',orders:'order',customer_messages:'customer_message'}[table]) + '.delete', entityType: table, entityId: Number(req.params.id), details: { permanent: true } });
      res.json({ success: true, message: 'Supprimé avec succès.' });
    } catch (error) { await db.rollback(); throw error; }
    finally { db.release(); }
  });
}
exports.customer = remove('customers');
exports.order = remove('orders');
exports.message = remove('customer_messages');
exports.product = remove('products', [['order_items','product_id']]);
