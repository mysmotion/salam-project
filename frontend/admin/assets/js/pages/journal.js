/*
  SCRIPT DE PAGE : journal.js (admin)
  ----------------------------------
  Affiche le journal d'audit (GET /api/audit-logs) en lecture seule,
  avec pagination "precedent/suivant". Chaque action a un libelle
  humain lisible (ACTION_LABELS) plutot que d'afficher le code brut
  ("order.archive") stocke en base.
*/

import api from '../api.js';
import { requireAuth } from '../authGuard.js';
import { escapeHtml } from '../../../../assets/js/utils/escapeHtml.js';

const ACTION_LABELS = {
  'auth.login': 'Connexion',
  'order.status_update': 'Changement de statut de commande',
  'order.archive': 'Commande archivée (suppression douce)',
  'order.restore': 'Commande restaurée',
  'contact_message.archive': 'Message de contact archivé',
  'contact_message.delete': 'Message de contact supprimé',
  'message.send': 'Message envoyé à un client',
  'customer.update': 'Informations client modifiées',
  'product.create': 'Produit ajouté',
  'product.update': 'Produit modifié',
  'product.delete': 'Produit supprimé',
  'category.create': 'Catégorie ajoutée',
  'category.update': 'Catégorie modifiée',
  'category.delete': 'Catégorie supprimée',
  'brand.create': 'Marque ajoutée',
  'brand.update': 'Marque modifiée',
  'brand.delete': 'Marque supprimée',
  'settings.update': 'Paramètres du site modifiés',
};

const ENTITY_LABELS = {
  order: 'Commande',
  contact_message: 'Message de contact',
  customer: 'Client',
  user: 'Utilisateur',
  product: 'Produit',
  category: 'Catégorie',
  brand: 'Marque',
  settings: 'Paramètres',
};

let currentPage = 1;

function formatDetails(detailsJson) {
  if (!detailsJson) return '—';
  try {
    const details = typeof detailsJson === 'string' ? JSON.parse(detailsJson) : detailsJson;
    return Object.entries(details)
      .filter(([, value]) => value !== null && value !== undefined && value !== '')
      .map(([key, value]) => `${escapeHtml(key)}: ${escapeHtml(value)}`)
      .join(', ') || '—';
  } catch {
    return '—';
  }
}

function renderRow(entry) {
  return `
    <tr>
      <td>${new Date(entry.created_at).toLocaleString('fr-FR')}</td>
      <td>${escapeHtml(entry.admin_name || '—')}</td>
      <td>${escapeHtml(ACTION_LABELS[entry.action] || entry.action)}</td>
      <td>${escapeHtml(ENTITY_LABELS[entry.entity_type] || entry.entity_type)}${entry.entity_id ? ` #${entry.entity_id}` : ''}</td>
      <td style="font-size: 0.8rem; color: var(--color-text-secondary);">${formatDetails(entry.details)}</td>
    </tr>
  `;
}

async function loadPage(page) {
  const result = await api.get(`/audit-logs?page=${page}&taille=20`);
  currentPage = result.page;

  document.getElementById('auditLogTableBody').innerHTML = result.items.length
    ? result.items.map(renderRow).join('')
    : '<tr><td colspan="5" class="empty-state">Aucune action enregistrée pour le moment.</td></tr>';

  document.getElementById('auditPageLabel').textContent = `Page ${result.page} / ${result.totalPages}`;
  document.getElementById('auditPrevPage').disabled = result.page <= 1;
  document.getElementById('auditNextPage').disabled = result.page >= result.totalPages;
}

document.addEventListener('DOMContentLoaded', async () => {
  await requireAuth();

  document.getElementById('auditPrevPage').addEventListener('click', () => loadPage(currentPage - 1));
  document.getElementById('auditNextPage').addEventListener('click', () => loadPage(currentPage + 1));

  try {
    await loadPage(1);
  } catch (error) {
    document.getElementById('auditLogTableBody').innerHTML =
      `<tr><td colspan="5" class="empty-state">Erreur de chargement : ${escapeHtml(error.message)}</td></tr>`;
  }
});
