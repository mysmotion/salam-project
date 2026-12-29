import { trashIcon } from '../deleteControl.js';
import { openConfirmDialog } from '../confirmDialog.js';
/*
  SCRIPT DE PAGE : clients.js (admin)
  ----------------------------------
  Liste en lecture seule : les clients sont crees automatiquement a la
  premiere commande (voir customerModel.findOrCreate cote backend), il
  n'y a donc pas de formulaire de creation ici. Chaque ligne renvoie
  vers customer-detail.html pour la fiche complete (profil + historique
  commandes + historique messages).
*/

import api from '../api.js';
import { requireAuth } from '../authGuard.js';
import { escapeHtml } from '../../../../assets/js/utils/escapeHtml.js';
import { showToast } from '../../../../assets/js/modules/toast.js';

let customersCache = [];

const profileIcon = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3.7-7 10-7 10 7 10 7-3.7 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';

function formatPrice(value) {
  return `${Number(value).toLocaleString('fr-FR')} DH`;
}

function renderRow(customer) {
  return `
    <tr>
      <td data-label="Nom">${escapeHtml(customer.prenom)} ${escapeHtml(customer.nom)}</td>
      <td data-label="Email">${escapeHtml(customer.email)}</td>
      <td data-label="Téléphone">${escapeHtml(customer.telephone)}</td>
      <td data-label="Ville">${escapeHtml(customer.ville)}</td>
      <td data-label="Client depuis">${new Date(customer.created_at).toLocaleDateString('fr-FR')}</td>
      <td data-label="Commandes">${customer.order_count}</td>
      <td data-label="Total dépensé">${formatPrice(customer.total_spent)}</td>
      <td class="data-table__actions client-row-actions" data-label="Fiche">
        <a href="customer-detail.html?id=${customer.id}" class="client-action-button" aria-label="Voir la fiche" title="Voir la fiche">${profileIcon}</a>
        <button type="button" class="danger client-action-button" data-delete="${customer.id}" aria-label="Supprimer le client" title="Supprimer">${trashIcon}</button>
      </td>
    </tr>
  `;
}

function renderList(customers) {
  document.getElementById('customersTableBody').innerHTML = customers.length
    ? customers.map(renderRow).join('')
    : '<tr><td colspan="8" class="empty-state">Aucun client ne correspond à cette recherche.</td></tr>';
}

document.addEventListener('DOMContentLoaded', async () => {
  await requireAuth();
  document.getElementById('customersTableBody').addEventListener('click', async event => {
    const button = event.target.closest('[data-delete]'); if (!button) return;
    const customer = customersCache.find(c => c.id === Number(button.dataset.delete));
    if (!customer) return;
    const label = `${customer.prenom} ${customer.nom} (${customer.email})`;
    let impact;
    try {
      impact = await api.get(`/customers/${customer.id}/deletion-impact`);
    } catch (error) {
      showToast(error.message);
      return;
    }
    if (impact.orderCount || impact.messageCount) {
      openConfirmDialog({
        title: 'Suppression impossible',
        message: `Ce client possède ${impact.orderCount} commande${impact.orderCount > 1 ? 's' : ''} liée${impact.orderCount > 1 ? 's' : ''} et ${impact.messageCount} message${impact.messageCount > 1 ? 's' : ''} lié${impact.messageCount > 1 ? 's' : ''}. Son historique doit être conservé.`,
        targetLabel: label,
        confirmLabel: 'Compris',
        cancelLabel: null,
        destructive: false,
        onConfirm: async () => {},
      });
      return;
    }
    openConfirmDialog({
      title: 'Supprimer le client',
      message: 'Ce client ne possède aucune commande ni aucun message lié.',
      targetLabel: label,
      onConfirm: async () => {
        await api.delete('/customers/' + customer.id);
        customersCache = await api.get('/customers');
        document.getElementById('customerSearch').dispatchEvent(new Event('input'));
      },
    });
  });

  document.getElementById('customerSearch').addEventListener('input', (event) => {
    const term = event.target.value.trim().toLowerCase();
    if (!term) return renderList(customersCache);

    const filtered = customersCache.filter((c) =>
      `${c.prenom} ${c.nom}`.toLowerCase().includes(term) ||
      c.email.toLowerCase().includes(term) ||
      c.ville.toLowerCase().includes(term)
    );
    renderList(filtered);
  });

  try {
    customersCache = await api.get('/customers');
    renderList(customersCache);
  } catch (error) {
    document.getElementById('customersTableBody').innerHTML =
      `<tr><td colspan="8" class="empty-state">Erreur de chargement : ${escapeHtml(error.message)}</td></tr>`;
  }
});
