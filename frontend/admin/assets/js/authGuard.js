/*
  MODULE : authGuard.js
  ----------------------------------
  Protege les pages du dashboard cote CLIENT : verifie qu'un utilisateur
  est bien connecte (en appelant GET /api/auth/me) avant d'afficher
  quoi que ce soit. Si non connecte, l'API repond 401 et api.js
  redirige automatiquement vers login.html.

  IMPORTANT (pedagogie) : cette protection cote client est un CONFORT
  D'INTERFACE, pas une securite en soi — n'importe qui pourrait
  desactiver ce script. La VRAIE protection est cote serveur, dans
  middleware/authMiddleware.js (Phase 9), qui verifie le JWT sur
  chaque requete d'API et renvoie 401/403 si besoin. Meme si ce script
  etait contourne, aucune donnee ne serait accessible sans un token
  valide.
*/

import api from './api.js';
import { startSessionTimeout } from './sessionTimeout.js';
import { mountTopbarWidgets } from './topbarWidgets.js';
import { initAdminShell } from './adminShell.js';

export async function requireAuth() {
  initAdminShell();
  const user = await api.get('/auth/me');

  const nameEl = document.getElementById('adminUserName');
  if (nameEl) nameEl.textContent = user.name;

  const logoutBtn = document.getElementById('logoutBtn');
  logoutBtn?.addEventListener('click', async () => {
    try {
      await api.post('/auth/logout', {});
    } catch (error) {
      console.error('Erreur lors de la déconnexion :', error);
    } finally {
      // Le redirect doit se produire meme si l'appel API echoue (perte
      // reseau, etc.) : rester bloque sur une page admin est pire
      // qu'une deconnexion "best effort" cote client.
      window.location.href = 'login.html';
    }
  });

  // mountTopbarWidgets()/startSessionTimeout() sont des ameliorations
  // NON essentielles (horloge, cloche, timeout d'inactivite). Une
  // erreur ici ne doit JAMAIS empecher le reste de la page (chargement
  // des donnees, formulaires...) de fonctionner : d'ou le try/catch,
  // qui isole ces widgets du flux d'authentification critique.
  try {
    mountTopbarWidgets();
  } catch (error) {
    console.error('Erreur lors du montage des widgets de la barre supérieure :', error);
  }

  try {
    startSessionTimeout();
  } catch (error) {
    console.error("Erreur lors du démarrage du minuteur d'inactivité :", error);
  }

  return user;
}
