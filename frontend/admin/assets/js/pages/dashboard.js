/*
  SCRIPT DE PAGE : dashboard.js (admin)
  ----------------------------------
  Charge les statistiques globales (GET /api/stats/dashboard) et les
  5 dernieres commandes / derniers messages pour donner une vue
  d'ensemble rapide de l'activite du site.
*/

import api from '../api.js';
import { requireAuth } from '../authGuard.js';

function formatPrice(value) {
  return `${Number(value).toLocaleString('fr-FR')} DH`;
}

const STATUS_LABELS = {
  en_attente: { label: 'En attente', badge: 'badge--gray' },
  confirmee: { label: 'Confirmée', badge: 'badge--blue' },
  expediee: { label: 'Expédiée', badge: 'badge--orange' },
  livree: { label: 'Livrée', badge: 'badge--green' },
  annulee: { label: 'Annulée', badge: 'badge--red' },
};

async function loadStats() {
  const stats = await api.get('/stats/dashboard');

  document.getElementById('statProducts').textContent = stats.totalProducts;
  document.getElementById('statOrders').textContent = stats.totalOrders;
  document.getElementById('statCustomers').textContent = stats.totalCustomers;
  document.getElementById('statRevenue').textContent = formatPrice(stats.revenue);
  document.getElementById('statOrdersMonth').textContent = stats.ordersThisMonth;
  document.getElementById('statPending').textContent = stats.pendingOrders;
  document.getElementById('statNewMessages').textContent = stats.newMessages;
}

function formatShortDate(isoDate) {
  return new Date(`${isoDate}T00:00:00`).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
}

async function loadRecentOrdersChart() {
  const series = await api.get('/stats/recent-orders-chart?jours=7');
  const maxValue = Math.max(1, ...series.map((point) => point.total));

  document.getElementById('recentOrdersChart').innerHTML = series
    .map((point) => {
      const heightPercent = Math.round((point.total / maxValue) * 100);
      return `
        <div class="mini-chart__col" title="${point.total} commande(s) le ${formatShortDate(point.date)}">
          <div class="mini-chart__bar" style="height: ${Math.max(heightPercent, point.total > 0 ? 4 : 1)}%;"></div>
          <span class="mini-chart__label">${formatShortDate(point.date)}</span>
        </div>
      `;
    })
    .join('');
}

async function loadRecentOrders() {
  const { items } = await api.get('/orders?taille=5');
  const tbody = document.getElementById('recentOrdersBody');

  if (items.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="empty-state">Aucune commande pour le moment.</td></tr>';
    return;
  }

  tbody.innerHTML = items
    .map((order) => {
      const status = STATUS_LABELS[order.status];
      return `
        <tr>
          <td>${order.order_number}</td>
          <td>${order.prenom} ${order.nom}<br /><span style="color:var(--color-text-secondary); font-size:0.78rem;">${order.email || ''}${order.email && order.telephone ? ' — ' : ''}${order.telephone || ''}</span></td>
          <td>${formatPrice(order.total)}</td>
          <td><span class="badge ${status.badge}">${status.label}</span></td>
        </tr>
      `;
    })
    .join('');
}

async function loadRecentMessages() {
  const messages = await api.get('/contact');
  const tbody = document.getElementById('recentMessagesBody');
  const recent = messages.slice(0, 5);

  if (recent.length === 0) {
    tbody.innerHTML = '<tr><td colspan="3" class="empty-state">Aucun message pour le moment.</td></tr>';
    return;
  }

  tbody.innerHTML = recent
    .map(
      (msg) => `
        <tr>
          <td>${msg.nom}</td>
          <td>${msg.sujet}</td>
          <td><span class="badge ${msg.status === 'nouveau' ? 'badge--blue' : 'badge--gray'}">${msg.status}</span></td>
        </tr>
      `
    )
    .join('');
}

document.addEventListener('DOMContentLoaded', async () => {
  await requireAuth();

  // Promise.allSettled plutot que Promise.all : si UNE des 4 sections
  // echoue (ex: /stats/recent-orders-chart indisponible), les 3 autres
  // doivent quand meme s'afficher au lieu que tout le tableau de bord
  // reste vide a cause d'un seul appel en erreur.
  const results = await Promise.allSettled([
    loadStats(),
    loadRecentOrdersChart(),
    loadRecentOrders(),
    loadRecentMessages(),
  ]);

  results.forEach((result) => {
    if (result.status === 'rejected') console.error('Erreur de chargement du tableau de bord :', result.reason);
  });
});
