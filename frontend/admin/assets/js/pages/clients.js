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

let customersCache = [];

function formatPrice(value) {
  return `${Number(value).toLocaleString('fr-FR')} DH`;
}

function renderRow(customer) {
  return `
    <tr>
      <td>${customer.prenom} ${customer.nom}</td>
      <td>${customer.email}</td>
      <td>${customer.telephone}</td>
      <td>${customer.ville}</td>
      <td>${customer.order_count}</td>
      <td>${formatPrice(customer.total_spent)}</td>
      <td><a href="customer-detail.html?id=${customer.id}" class="btn btn--ghost" style="padding: var(--space-1) var(--space-3); font-size: 0.8rem;">Voir la fiche</a></td>
    </tr>
  `;
}

function renderList(customers) {
  document.getElementById('customersTableBody').innerHTML = customers.length
    ? customers.map(renderRow).join('')
    : '<tr><td colspan="7" class="empty-state">Aucun client ne correspond à cette recherche.</td></tr>';
}

document.addEventListener('DOMContentLoaded', async () => {
  await requireAuth();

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
      `<tr><td colspan="7" class="empty-state">Erreur de chargement : ${error.message}</td></tr>`;
  }
});
