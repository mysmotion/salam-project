/*
  POINT D'ENTREE JAVASCRIPT — main.js
  ----------------------------------
  Ce fichier est le seul que index.html charge directement (voir
  <script type="module" src="assets/js/main.js">). Son unique role
  est d'importer les modules necessaires et de les initialiser au bon
  moment. Chaque module (navbar, animations, compteurs...) reste
  independant et reutilisable sur d'autres pages du site.

  "type=module" nous permet d'utiliser les instructions import/export
  nativement dans le navigateur, sans outil de build (Webpack, Vite...)
  — coherent avec la contrainte "JavaScript vanilla" du projet.
*/

import { initNavbar } from './modules/navbar.js?v=3';
import { initProductActions } from './modules/productActions.js?v=4';
import { initSiteEnhancements } from './modules/siteEnhancements.js?v=3';
import { initScrollAnimations } from './modules/scrollAnimations.js';
import { initCounters } from './modules/counters.js';
import { initPageTransitions } from './modules/pageTransitions.js';
import { initPremiumInteractions } from './modules/premiumInteractions.js';

// A decorative or optional initializer must never prevent the page content
// and the remaining controls from becoming usable.
const initializers = [
  ['scroll animations', initScrollAnimations],
  ['navbar', initNavbar],
  ['product actions', initProductActions],
  ['site enhancements', initSiteEnhancements],
  ['counters', initCounters],
  ['page navigation', initPageTransitions],
  ['premium interactions', initPremiumInteractions],
];

initializers.forEach(([name, initialize]) => {
  try {
    initialize();
  } catch (error) {
    console.error(`[Salam Vision] Unable to initialize ${name}.`, error);
  }
});
