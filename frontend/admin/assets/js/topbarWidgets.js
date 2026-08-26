/*
  MODULE : topbarWidgets.js
  ----------------------------------
  Injecte les petits widgets partages par toutes les pages admin dans
  la barre superieure (.admin-topbar) : l'horloge en temps reel, le
  bouton clair/sombre et la cloche de notifications (messages non lus
  + commandes en attente).

  On les injecte depuis JS plutot que de dupliquer le HTML sur les 10
  pages admin (meme logique que authGuard.js, deja partage) : un seul
  endroit a maintenir si le comportement doit changer.
*/

import api from './api.js';
import { showToast } from '../../../assets/js/modules/toast.js';
import { initThemeToggle } from '../../../assets/js/modules/themeToggle.js';

const POLL_INTERVAL_MS = 20000; // verifie les nouvelles commandes/messages toutes les 20s
let previousNotificationTotal = null;

function formatClock(date) {
  return date.toLocaleString('fr-FR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function mountTopbarWidgets() {
  const topbar = document.querySelector('.admin-topbar');
  if (!topbar || document.getElementById('topbarWidgets')) return;

  const wrapper = document.createElement('div');
  wrapper.id = 'topbarWidgets';
  wrapper.className = 'topbar-widgets';
  wrapper.innerHTML = `
    <span class="topbar-clock" id="topbarClock"></span>
    <button class="icon-btn theme-toggle" id="themeToggle" aria-label="Basculer le mode sombre" aria-pressed="false">
      <svg class="theme-toggle__icon theme-toggle__icon--sun" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="5"/>
        <line x1="12" y1="1" x2="12" y2="3"/>
        <line x1="12" y1="21" x2="12" y2="23"/>
        <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
        <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
        <line x1="1" y1="12" x2="3" y2="12"/>
        <line x1="21" y1="12" x2="23" y2="12"/>
        <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
        <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
      </svg>
      <svg class="theme-toggle__icon theme-toggle__icon--moon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/>
      </svg>
    </button>
    <a href="messages.html" class="topbar-bell" id="topbarBell" title="Messages non lus et commandes en attente">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
        <path d="M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 01-3.46 0" />
      </svg>
      <span class="topbar-bell__badge" id="topbarBellBadge" hidden>0</span>
    </a>
  `;
  topbar.appendChild(wrapper);

  try {
    initThemeToggle();
  } catch (error) {
    console.error('Erreur lors du branchement du bouton de theme :', error);
  }

  const clockEl = document.getElementById('topbarClock');
  const updateClock = () => { clockEl.textContent = formatClock(new Date()); };
  updateClock();
  setInterval(updateClock, 30000);

  loadNotificationCount();
  // Sondage periodique : sans backend temps reel (WebSocket/SSE), c'est
  // le seul moyen pour l'admin de voir apparaitre une nouvelle commande
  // ou un nouveau message sans recharger la page manuellement.
  setInterval(loadNotificationCount, POLL_INTERVAL_MS);
}

async function loadNotificationCount() {
  try {
    const stats = await api.get('/stats/dashboard');
    const total = (stats.newMessages || 0) + (stats.pendingOrders || 0);
    const badge = document.getElementById('topbarBellBadge');

    // Notifie uniquement quand le total AUGMENTE par rapport au dernier
    // releve (pas au premier chargement, ou on afficherait un toast
    // pour chaque commande deja existante a l'ouverture de la page).
    if (previousNotificationTotal !== null && total > previousNotificationTotal) {
      const delta = total - previousNotificationTotal;
      showToast(delta === 1 ? 'Nouvelle activité : 1 commande ou message à traiter.' : `Nouvelle activité : ${delta} commandes/messages à traiter.`, { duration: 5000 });
    }
    previousNotificationTotal = total;

    if (!badge) return;
    if (total > 0) {
      badge.textContent = total > 99 ? '99+' : String(total);
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }
  } catch {
    // Silencieux : l'absence de badge n'empeche pas d'utiliser le dashboard.
  }
}
