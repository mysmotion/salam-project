/*
  MODULE : toast.js
  ----------------------------------
  Petites notifications temporaires ("Produit ajoute au panier") qui
  apparaissent en bas de l'ecran puis disparaissent seules. Un seul
  conteneur est cree et reutilise pour toutes les notifications, quel
  que soit l'endroit du code qui appelle showToast().
*/

let container = null;

function getContainer() {
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    container.setAttribute('role', 'status');
    container.setAttribute('aria-live', 'polite');
    container.setAttribute('aria-atomic', 'true');
    document.body.appendChild(container);
  }
  return container;
}

export function showToast(message, { duration = 2600 } = {}) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  getContainer().appendChild(toast);

  // Le decalage via requestAnimationFrame permet a la transition CSS de
  // se declencher (l'element doit exister dans le DOM AVANT qu'on lui
  // ajoute la classe qui l'anime, sinon le navigateur saute l'animation).
  requestAnimationFrame(() => toast.classList.add('is-visible'));

  setTimeout(() => {
    toast.classList.remove('is-visible');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}
