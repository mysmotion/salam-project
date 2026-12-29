import { trashIcon, confirmDelete } from '../deleteControl.js';
import { paymentLabel } from '../../../../assets/js/utils/paymentStatus.js';
/*
  SCRIPT DE PAGE : commandes.js (admin)
  ----------------------------------
  Liste des commandes avec recherche/filtres, changement de statut en
  ligne, confirmation rapide, envoi de message au client et suppression
  douce (archivage) avec motif. Le detail complet (articles commandes +
  chronologie) s'affiche dans une modale en lecture seule.
*/

import api from '../api.js';
import { requireAuth } from '../authGuard.js';
import { showToast } from '../../../../assets/js/modules/toast.js';
import { openConfirmDialog } from '../confirmDialog.js';
import { openMessageComposer } from '../messageComposer.js';
import { escapeHtml } from '../../../../assets/js/utils/escapeHtml.js';

const STATUS_OPTIONS = ['en_attente', 'confirmee', 'expediee', 'livree', 'annulee'];
const STATUS_LABELS = {
  en_attente: 'En attente',
  confirmee: 'Confirmée',
  expediee: 'Expédiée',
  livree: 'Livrée',
  annulee: 'Annulée',
};
const STATUS_BADGES = {
  en_attente: 'badge--orange',
  confirmee: 'badge--blue',
  expediee: 'badge--blue',
  livree: 'badge--green',
  annulee: 'badge--red',
};

const DELETE_REASONS = ['Doublon', 'Demande du client', 'Fraude suspectée', 'Erreur de saisie'];

let ordersCache = [];

function formatPrice(value) {
  return `${Number(value).toLocaleString('fr-FR')} DH`;
}

function renderStatusSelect(order) {
  const options = STATUS_OPTIONS.map(
    (status) => `<option value="${status}" ${status === order.status ? 'selected' : ''}>${STATUS_LABELS[status]}</option>`
  ).join('');
  return `<select data-status-for="${order.id}" ${order.archived_at ? 'disabled' : ''}>${options}</select>`;
}

function renderRow(order) {
  const isArchived = Boolean(order.archived_at);
  const canConfirm = !isArchived && order.status === 'en_attente' && (order.payment_method !== 'carte' || ['paid', 'simulated'].includes(order.payment_status));

  return `
    <tr class="${isArchived ? 'is-archived' : ''}" data-order-row="${order.id}">
      <td>${escapeHtml(order.order_number)}</td>
      <td>${escapeHtml(order.prenom)} ${escapeHtml(order.nom)}<br /><span style="color:var(--color-text-secondary); font-size:0.78rem;">${escapeHtml(order.email || '')}${order.email && order.telephone ? ' — ' : ''}${escapeHtml(order.telephone || '')}</span></td>
      <td>${new Date(order.created_at).toLocaleDateString('fr-FR')}</td>
      <td>${formatPrice(order.total)}</td>
      <td><span class="badge badge--blue">${escapeHtml(paymentLabel(order))}</span></td>
      <td>${renderStatusSelect(order)}</td>
      <td class="data-table__actions">
        <button data-view="${order.id}" title="Voir le détail"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg></button>
        ${canConfirm ? `<button data-confirm="${order.id}" title="Confirmer la commande"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 6L9 17l-5-5"/></svg></button>` : ''}
        <button data-message="${order.id}" title="Envoyer un message au client"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 6l10 7 10-7"/></svg></button>
        ${isArchived
          ? `<button data-restore="${order.id}" title="Restaurer"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg></button>`
          : `<button class="danger" data-archive="${order.id}" title="Archiver"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v13h14V8M10 12h4"/></svg></button>`}
        <button class="danger" data-delete="${order.id}" aria-label="Supprimer">${trashIcon}</button>
      </td>
    </tr>
  `;
}

function buildQuery() {
  const params = new URLSearchParams();
  params.set('taille', '100');

  const search = document.getElementById('orderSearch').value.trim();
  const status = document.getElementById('orderStatusFilter').value;
  const dateFrom = document.getElementById('orderDateFrom').value;
  const dateTo = document.getElementById('orderDateTo').value;
  const showArchived = document.getElementById('orderShowArchived').checked;

  if (search) params.set('recherche', search);
  if (status) params.set('statut', status);
  if (dateFrom) params.set('dateDebut', dateFrom);
  if (dateTo) params.set('dateFin', dateTo);
  if (showArchived) params.set('archivees', 'true');

  return params.toString();
}

async function loadOrders() {
  const { items } = await api.get(`/orders?${buildQuery()}`);
  ordersCache = items;
  document.getElementById('ordersTableBody').innerHTML = items.length
    ? items.map(renderRow).join('')
    : '<tr><td colspan="7" class="empty-state">Aucune commande ne correspond à ces filtres.</td></tr>';
}

async function viewOrderDetail(id) {
  const order = await api.get(`/orders/${id}`);
  const itemsHtml = order.items
    .map((item) => `<tr><td>${escapeHtml(item.product_name)}</td><td>${item.quantity}</td><td>${formatPrice(item.unit_price)}</td><td>${formatPrice(item.unit_price * item.quantity)}</td></tr>`)
    .join('');

  document.getElementById('orderDetailBody').innerHTML = `
    <p><span class="badge ${STATUS_BADGES[order.status]}">${STATUS_LABELS[order.status]}</span>${order.archived_at ? ' <span class="badge badge--red">Archivée</span>' : ''}</p>
    <p style="margin-top: var(--space-3);"><strong>Client :</strong> ${escapeHtml(order.prenom)} ${escapeHtml(order.nom)} — ${escapeHtml(order.email)} — ${escapeHtml(order.telephone)}</p>
    <p><strong>Adresse :</strong> ${escapeHtml(order.adresse)}, ${escapeHtml(order.ville)} ${escapeHtml(order.code_postal)}</p>
    <p><strong>Passée le :</strong> ${new Date(order.created_at).toLocaleString('fr-FR')}</p>
    <p><strong>Paiement :</strong> ${escapeHtml(paymentLabel(order))}</p>
    ${order.archived_at ? `<p><strong>Archivée le :</strong> ${new Date(order.archived_at).toLocaleString('fr-FR')} — Motif : ${escapeHtml(order.archive_reason || 'non précisé')}</p>` : ''}
    <table class="data-table" style="margin-top: var(--space-4);">
      <thead><tr><th>Produit</th><th>Qté</th><th>Prix unit.</th><th>Total</th></tr></thead>
      <tbody>${itemsHtml}</tbody>
    </table>
    <p style="margin-top: var(--space-4); text-align:right;">
      Sous-total : ${formatPrice(order.subtotal)}<br />
      Livraison : ${formatPrice(order.shipping_cost)}<br />
      <strong>Total : ${formatPrice(order.total)}</strong>
    </p>
  `;
  document.getElementById('orderDetailModal').classList.add('is-open');
}

async function confirmOrder(id, button) {
  const order = ordersCache.find((o) => o.id === Number(id));
  if (!order) return;

  button.disabled = true;
  const originalHtml = button.innerHTML;
  button.innerHTML = '…';

  try {
    await api.put(`/orders/${id}/status`, { status: 'confirmee' });

    // Message automatique au client (voir cahier des charges : "Automatic
    // email sent to customer" — simule ici via le systeme de messagerie
    // interne, aucun SMTP n'etant configure pour ce projet).
    await api.post('/customer-messages', {
      customerId: order.customer_id,
      orderId: order.id,
      subject: `Votre commande ${order.order_number} a été confirmée`,
      body: `Bonjour ${order.prenom},\n\nNous vous confirmons que votre commande ${order.order_number} a bien été prise en charge et est en cours de préparation.\n\nMerci de votre confiance,\nL'équipe Salam Vision`,
    }).catch(() => {}); // Le message est un bonus : une erreur ici ne doit pas annuler la confirmation.

    showToast(`Commande ${order.order_number} confirmée.`);
    const row = document.querySelector(`[data-order-row="${id}"]`);
    row?.classList.add('is-archived'); // reutilise le style attenue le temps du refresh
    await loadOrders();
  } catch (error) {
    showToast(error.message);
    button.disabled = false;
    button.innerHTML = originalHtml;
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  await requireAuth();

  // Tous les listeners sont attaches AVANT le premier chargement des
  // commandes : si loadOrders() echoue (reseau, erreur serveur...),
  // les filtres et actions restent utilisables des que l'admin corrige
  // le probleme, au lieu de laisser la page totalement inerte.
  ['orderStatusFilter', 'orderDateFrom', 'orderDateTo', 'orderShowArchived'].forEach((id) => {
    document.getElementById(id).addEventListener('change', loadOrders);
  });

  let searchTimer;
  document.getElementById('orderSearch').addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadOrders, 350);
  });

  document.getElementById('ordersTableBody').addEventListener('change', async (event) => {
    const select = event.target.closest('[data-status-for]');
    if (!select) return;
    const order = ordersCache.find((o) => o.id === Number(select.dataset.statusFor));
    await api.put(`/orders/${select.dataset.statusFor}/status`, { status: select.value });
    showToast(`Statut de la commande ${order?.order_number || ''} mis à jour.`);
  });

  document.getElementById('ordersTableBody').addEventListener('click', (event) => {
    const viewBtn = event.target.closest('[data-view]');
    if (viewBtn) return viewOrderDetail(viewBtn.dataset.view);

    const confirmBtn = event.target.closest('[data-confirm]');
    if (confirmBtn) return confirmOrder(confirmBtn.dataset.confirm, confirmBtn);

    const messageBtn = event.target.closest('[data-message]');
    if (messageBtn) {
      const order = ordersCache.find((o) => o.id === Number(messageBtn.dataset.message));
      if (!order) return;
      return openMessageComposer({
        customerId: order.customer_id,
        customerName: `${order.prenom} ${order.nom}`,
        orderId: order.id,
        orderNumber: order.order_number,
        onSent: loadOrders,
      });
    }

    const restoreBtn = event.target.closest('[data-restore]');
    if (restoreBtn) {
      return api.put(`/orders/${restoreBtn.dataset.restore}/restore`, {}).then(() => {
        showToast('Commande restaurée.');
        loadOrders();
      });
    }

    const permanent = event.target.closest('[data-delete]');
    if (permanent) {
      const order = ordersCache.find(o => o.id === Number(permanent.dataset.delete));
      return confirmDelete('/orders/' + order.id, order.order_number, loadOrders);
    }
    const deleteBtn = event.target.closest('[data-archive]');
    if (deleteBtn) {
      const order = ordersCache.find((o) => o.id === Number(deleteBtn.dataset.archive));
      return openConfirmDialog({
        title: 'Archiver cette commande ?',
        message: 'La commande sera archivée (suppression douce) : elle disparaît des listes actives mais reste consultable et peut être restaurée.',
        targetLabel: `${order?.order_number} — ${order?.prenom} ${order?.nom}`,
        reasonOptions: DELETE_REASONS,
        onConfirm: async (reason) => {
          await api.put(`/orders/${deleteBtn.dataset.archive}/archive`, { reason });
          showToast('Commande archivée.');
          await loadOrders();
        },
      });
    }
  });

  document.getElementById('closeDetailModalBtn').addEventListener('click', () => {
    document.getElementById('orderDetailModal').classList.remove('is-open');
  });

  try {
    await loadOrders();
  } catch (error) {
    document.getElementById('ordersTableBody').innerHTML =
      `<tr><td colspan="7" class="empty-state">Erreur de chargement : ${escapeHtml(error.message)}</td></tr>`;
  }
});
