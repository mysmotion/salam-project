export function paymentLabel(order) {
  if (order.payment_method === 'livraison') return 'Paiement à la livraison';
  if (order.payment_status === 'simulated' || order.payment_environment === 'simulation') return 'Carte bancaire — simulation (aucun débit réel)';
  const labels = { legacy_unknown: 'Ancien paiement non vérifié', unpaid: 'À régler à la livraison',
    initializing: 'Préparation du paiement', pending: 'Paiement en attente', paid: 'Paiement confirmé',
    declined: 'Paiement refusé', cancelled: 'Paiement annulé', expired: 'Paiement expiré', review: 'Paiement à vérifier — ne pas expédier' };
  const status = labels[order.payment_status] || 'Paiement non vérifié';
  const label = order.payment_method === 'carte' ? `Carte bancaire — ${status}` : status;
  return order.payment_environment === 'sandbox' ? `TEST — ${label}` : label;
}
