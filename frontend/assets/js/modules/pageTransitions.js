/*
  MODULE : pageTransitions.js
  ----------------------------------
  Garde-fou de visibilite pour les pages restaurees par le navigateur.
  Les liens utilisent volontairement la navigation HTML native : le
  rendu ne depend donc jamais d'un minuteur JavaScript de sortie.
*/

export function initPageTransitions() {
  // Navigation remains native. Delaying it behind a fade-out timer could
  // strand the current document at opacity 0 when a navigation was aborted,
  // restored from cache, or interrupted by browser tooling.
  const restoreVisibility = () => document.body.classList.remove('is-transitioning-out');
  restoreVisibility();
  window.addEventListener('pageshow', restoreVisibility);
}
