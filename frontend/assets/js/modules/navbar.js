/*
  MODULE : navbar.js
  ----------------------------------
  Responsabilite unique : gerer le comportement interactif de la navbar.
  - Ajoute un effet "verre depoli" (glassmorphism) une fois que la page
    est scrollee, en togglant une classe CSS (on ne touche jamais au
    style directement en JS, seulement des classes : c'est le CSS qui
    decide de l'apparence).
  - Ouvre/ferme le menu mobile au clic sur le bouton burger.

  On exporte une fonction "initNavbar" pour que main.js puisse
  l'appeler explicitement : chaque module ne s'auto-execute pas tout
  seul, ce qui rend le code plus previsible et plus facile a tester.
  - Elle met aussi a jour le badge du panier (nombre d'articles) au
    chargement de chaque page, et ecoute l'evenement "cart:updated"
    (emis par cart.js) pour se rafraichir en temps reel.
*/

import { getCartCount } from './cart.js';
import { initThemeToggle } from './themeToggle.js';

export function initNavbar() {
  initThemeToggle();

  const navbar = document.getElementById('navbar');
  const burgerBtn = document.getElementById('burgerBtn');
  const nav = document.getElementById('navbarNav');
  const cartBadge = document.getElementById('cartBadge');

  if (!navbar) return;

  const refreshCartBadge = () => {
    if (cartBadge) cartBadge.textContent = String(getCartCount());
  };

  refreshCartBadge();
  window.addEventListener('cart:updated', refreshCartBadge);

  const SCROLL_THRESHOLD = 40; // pixels avant d'activer l'effet verre depoli

  const handleScroll = () => {
    navbar.classList.toggle('navbar--scrolled', window.scrollY > SCROLL_THRESHOLD);
  };

  handleScroll(); // applique l'etat correct si la page est deja scrollee au chargement
  window.addEventListener('scroll', handleScroll, { passive: true });

  if (burgerBtn && nav) {
    burgerBtn.setAttribute('aria-controls', nav.id);

    const closeMenu = () => {
      nav.classList.remove('navbar__nav--open');
      burgerBtn.classList.remove('navbar__burger--active');
      burgerBtn.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('is-menu-open');
    };

    burgerBtn.addEventListener('click', () => {
      const isOpen = nav.classList.toggle('navbar__nav--open');
      burgerBtn.classList.toggle('navbar__burger--active', isOpen);
      burgerBtn.setAttribute('aria-expanded', String(isOpen));
      document.body.classList.toggle('is-menu-open', isOpen);
    });

    // Ferme le menu mobile automatiquement si on clique sur un lien
    nav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeMenu);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && nav.classList.contains('navbar__nav--open')) {
        closeMenu();
        burgerBtn.focus();
      }
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 900) closeMenu();
    });
  }
}
