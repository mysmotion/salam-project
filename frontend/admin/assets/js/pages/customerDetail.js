import { trashIcon, confirmDelete } from '../deleteControl.js';
/*
  SCRIPT DE PAGE : customerDetail.js (admin)
  ----------------------------------
  Fiche client complete : profil, historique de commandes, historique
  de messages, et edition des informations. Le client est identifie
  par ?id=... dans l'URL (voir clients.js pour le lien qui amene ici).
*/

import api from '../api.js';
import { requireAuth } from '../authGuard.js';
import { showToast } from '../../../../assets/js/modules/toast.js';
import { openMessageComposer } from '../messageComposer.js';
import { escapeHtml } from '../../../../assets/js/utils/escapeHtml.js';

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

function formatPrice(value) {
  return `${Number(value).toLocaleString('fr-FR')} DH`;
}

function initials(customer) {
  return `${customer.prenom?.[0] || ''}${customer.nom?.[0] || ''}`.toUpperCase();
}

function renderOrderRow(order) {
  return `
    <tr>
      <td>${order.order_number}</td>
      <td>${new Date(order.created_at).toLocaleDateString('fr-FR')}</td>
      <td>${formatPrice(order.total)}</td>
      <td>${order.payment_method === 'carte' ? 'Carte bancaire' : 'Livraison'}</td>
      <td><span class="badge ${STATUS_BADGES[order.status]}">${STATUS_LABELS[order.status]}</span>${order.archived_at ? ' <span class="badge badge--gray">Archivée</span>' : ''}</td>
    </tr>
  `;
}

function renderMessage(message) {
  return `
    <div class="message-thread__item">
      <div class="message-thread__item-header">
        <span>De : ${escapeHtml(message.admin_name)} (admin) · ${message.is_read ? 'Lu par le client' : 'Non lu'}</span>
        <span>${new Date(message.created_at).toLocaleString('fr-FR')}</span>
      </div>
      <button class="danger" data-delete-message="${message.id}" aria-label="Supprimer le message">${trashIcon}</button><div class="message-thread__item-subject">${escapeHtml(message.subject)}</div>
      <div class="message-thread__item-body">${escapeHtml(message.body)}</div>
      ${message.attachment_name ? `<p style="margin-top: var(--space-2); font-size: 0.78rem; color: var(--color-text-secondary);">📎 ${escapeHtml(message.attachment_name)}</p>` : ''}
    </div>
  `;
}

document.addEventListener('DOMContentLoaded', async () => {
  await requireAuth();

  const customerId = new URLSearchParams(window.location.search).get('id');
  if (!customerId) {
    document.querySelector('.admin-main').innerHTML = '<p class="empty-state">Aucun client sélectionné.</p>';
    return;
  }

  let profileData;
  try {
    profileData = await api.get(`/customers/${customerId}/profile`);
  } catch (error) {
    document.querySelector('.admin-main').innerHTML = `<p class="empty-state">${escapeHtml(error.message)}</p>`;
    return;
  }

  const { customer, orders, messages } = profileData;

  function renderProfile() {
    document.getElementById('profileAvatar').textContent = initials(customer);
    document.getElementById('profileName').textContent = `${customer.prenom} ${customer.nom}`;
    document.getElementById('profileContact').textContent = `${customer.email} — ${customer.telephone}`;
    document.getElementById('profileAddress').textContent = `${customer.adresse}, ${customer.ville} ${customer.code_postal}`;
  }

  function renderStats() {
    document.getElementById('profileOrderCount').textContent = orders.length;
    const totalSpent = orders.filter((o) => !o.archived_at && o.status !== 'annulee').reduce((sum, o) => sum + Number(o.total), 0);
    document.getElementById('profileTotalSpent').textContent = formatPrice(totalSpent);
  }

  function renderOrders() {
    document.getElementById('ordersHistoryBody').innerHTML = orders.length
      ? orders.map(renderOrderRow).join('')
      : '<tr><td colspan="5" class="empty-state">Aucune commande.</td></tr>';
  }

  function renderMessages() {
    document.getElementById('messageThread').innerHTML = messages.length
      ? messages.map(renderMessage).join('')
      : '<p class="empty-state">Aucun message envoyé à ce client.</p>';
  }

  document.getElementById('messageThread').addEventListener('click', event => {
    const button = event.target.closest('[data-delete-message]'); if (!button) return;
    const message = messages.find(m => m.id === Number(button.dataset.deleteMessage));
    confirmDelete('/customer-messages/' + message.id, message.subject, async () => {
      const refreshed = await api.get('/customers/' + customerId + '/profile');
      messages.splice(0, messages.length, ...refreshed.messages); renderMessages();
    });
  });
  renderProfile();
  renderStats();
  renderOrders();
  renderMessages();

  document.getElementById('sendMessageBtn').addEventListener('click', () => {
    openMessageComposer({
      customerId: customer.id,
      customerName: `${customer.prenom} ${customer.nom}`,
      onSent: async () => {
        const refreshed = await api.get(`/customers/${customerId}/profile`);
        messages.length = 0;
        messages.push(...refreshed.messages);
        renderMessages();
      },
    });
  });

  const editModal = document.getElementById('editCustomerModal');
  document.getElementById('editCustomerBtn').addEventListener('click', () => {
    document.getElementById('editNom').value = customer.nom;
    document.getElementById('editPrenom').value = customer.prenom;
    document.getElementById('editTelephone').value = customer.telephone;
    document.getElementById('editVille').value = customer.ville;
    document.getElementById('editAdresse').value = customer.adresse;
    document.getElementById('editCodePostal').value = customer.code_postal;
    editModal.classList.add('is-open');
  });
  document.getElementById('closeEditModalBtn').addEventListener('click', () => editModal.classList.remove('is-open'));
  document.getElementById('cancelEditBtn').addEventListener('click', () => editModal.classList.remove('is-open'));

  document.getElementById('editCustomerForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const updated = await api.put(`/customers/${customerId}`, {
      nom: document.getElementById('editNom').value,
      prenom: document.getElementById('editPrenom').value,
      telephone: document.getElementById('editTelephone').value,
      adresse: document.getElementById('editAdresse').value,
      ville: document.getElementById('editVille').value,
      codePostal: document.getElementById('editCodePostal').value,
    });
    Object.assign(customer, updated);
    renderProfile();
    editModal.classList.remove('is-open');
    showToast('Informations client mises à jour.');
  });
});
