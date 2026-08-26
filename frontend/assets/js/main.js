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

import { initNavbar } from './modules/navbar.js';
import { initProductActions } from './modules/productActions.js';
import { initSiteEnhancements } from './modules/siteEnhancements.js';
import { initScrollAnimations } from './modules/scrollAnimations.js';
import { initCounters } from './modules/counters.js';
import { initPageTransitions } from './modules/pageTransitions.js';
import { initPremiumInteractions } from './modules/premiumInteractions.js';

// ES modules are deferred and this entry point is loaded at the end of every
// page, so every global interaction can initialise immediately without a
// second DOM-ready pass.
initNavbar();
initProductActions();
initSiteEnhancements();
initScrollAnimations();
initCounters();
initPageTransitions();
initPremiumInteractions();
