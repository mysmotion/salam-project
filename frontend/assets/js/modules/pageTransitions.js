/*
  MODULE : pageTransitions.js
  ----------------------------------
  Petite transition de sortie (fondu) avant de naviguer vers un lien
  interne, pour eviter le saut brutal d'une page a l'autre. L'entree
  est geree en CSS pur (voir @keyframes page-fade-in dans
  typography.css, qui joue automatiquement au chargement) ; ce module
  ne gere que la SORTIE, qui necessite du JS puisqu'il faut intercepter
  le clic avant que le navigateur ne quitte la page.

  Volontairement minimal : n'intercepte que les clics simples sur des
  liens internes de navigation normale (pas de nouvel onglet, pas
  d'ancre, pas de mailto/tel) pour ne jamais gener un usage standard du
  navigateur (clic milieu, Ctrl+clic, etc.).
*/

const FADE_OUT_MS = 180;

export function initPageTransitions() {
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0) return;

    const link = event.target.closest('a[href]');
    if (!link) return;

    const isModifiedClick = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    const isExternal = link.origin !== window.location.origin;
    const href = link.getAttribute('href') || '';
    const isSpecialLink = href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:');

    if (isModifiedClick || isExternal || isSpecialLink || link.target === '_blank' || link.hasAttribute('download')) {
      return;
    }

    event.preventDefault();
    document.body.classList.add('is-transitioning-out');
    setTimeout(() => {
      window.location.href = link.href;
    }, FADE_OUT_MS);
  });

  // Si l'utilisateur revient en arriere (bouton precedent du navigateur),
  // la page peut etre restauree depuis le cache avec la classe encore
  // presente (bfcache) : on la retire pour ne pas rester invisible.
  window.addEventListener('pageshow', () => {
    document.body.classList.remove('is-transitioning-out');
  });
}
