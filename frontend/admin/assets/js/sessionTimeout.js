/*
  MODULE : sessionTimeout.js
  ----------------------------------
  Deconnexion automatique apres une periode d'inactivite, une mesure de
  securite classique pour un dashboard admin (si l'ordinateur reste
  ouvert et sans surveillance, la session ne reste pas valide indefiniment).

  Principe : on ecoute les evenements d'activite utilisateur (souris,
  clavier, defilement, tactile) et on reinitialise un minuteur a chaque
  fois. Si aucune activite n'est detectee pendant IDLE_LIMIT_MS, on
  deconnecte automatiquement. Un avertissement s'affiche WARNING_BEFORE_MS
  avant l'echeance pour laisser une chance a l'utilisateur de rester connecte.
*/

import api from './api.js';
import { showToast } from '../../../assets/js/modules/toast.js';
import { redirectToAdminPage } from './adminRoutes.js?v=1';

const IDLE_LIMIT_MS = 20 * 60 * 1000; // 20 minutes d'inactivite -> deconnexion
const WARNING_BEFORE_MS = 2 * 60 * 1000; // avertir 2 minutes avant

const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];

export function startSessionTimeout() {
  let warningTimer = null;
  let logoutTimer = null;

  function scheduleTimers() {
    clearTimeout(warningTimer);
    clearTimeout(logoutTimer);

    warningTimer = setTimeout(() => {
      showToast('Inactivité détectée : vous serez déconnecté dans 2 minutes.', { duration: 6000 });
    }, IDLE_LIMIT_MS - WARNING_BEFORE_MS);

    logoutTimer = setTimeout(async () => {
      await api.post('/auth/logout', {}).catch(() => {});
      redirectToAdminPage('login.html', { search: '?expired=1' });
    }, IDLE_LIMIT_MS);
  }

  ACTIVITY_EVENTS.forEach((eventName) => {
    document.addEventListener(eventName, scheduleTimers, { passive: true });
  });

  scheduleTimers();
}
