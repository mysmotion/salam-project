import { initCustomerNav } from './customerNav.js';
/*
  MODULE : navbar.js
  ----------------------------------
  Responsabilite unique : gerer le comportement interactif de la navbar.
  - Conserve un rendu statique : aucun etat visuel n'est lie au scroll.
  - Ouvre/ferme le menu mobile au clic sur le bouton burger.

  On exporte une fonction "initNavbar" pour que main.js puisse
  l'appeler explicitement : chaque module ne s'auto-execute pas tout
  seul, ce qui rend le code plus previsible et plus facile a tester.
  - Elle met aussi a jour le badge du panier (nombre d'articles) au
    chargement de chaque page, et ecoute l'evenement "cart:updated"
    (emis par cart.js) pour se rafraichir en temps reel.
*/

import { getCartCount } from './cart.js?v=2';

export function initNavbar() {
  const navbar = document.getElementById('navbar');
  const burgerBtn = document.getElementById('burgerBtn');
  const nav = document.getElementById('navbarNav');
  const cartBadge = document.getElementById('cartBadge');
  const container = navbar?.querySelector('.navbar__container');

  if (!navbar) return;
  initCustomerNav();

  // Nettoie un eventuel etat herite d'une ancienne version mise en cache.
  // Le header garde ensuite exactement la meme apparence pendant le scroll.
  navbar.classList.remove('navbar--scrolled');

  const refreshCartBadge = () => {
    if (cartBadge) cartBadge.textContent = String(getCartCount());
  };

  refreshCartBadge();
  window.addEventListener('cart:updated', refreshCartBadge);

  if (nav) {
    const links = [...nav.querySelectorAll('.navbar__links a')];
    const activeLink = links.find((link) => link.classList.contains('active')) || links[0];
    let indicatorFrame = 0;

    const moveIndicator = (link = activeLink) => {
      if (!link || window.innerWidth <= 900) {
        nav.classList.remove('has-indicator');
        return;
      }

      const navBounds = nav.getBoundingClientRect();
      const linkBounds = link.getBoundingClientRect();
      nav.style.setProperty('--nav-indicator-x', `${linkBounds.left - navBounds.left}px`);
      nav.style.setProperty('--nav-indicator-width', `${linkBounds.width}px`);
      nav.classList.add('has-indicator');
    };

    const requestIndicatorUpdate = (link = activeLink) => {
      cancelAnimationFrame(indicatorFrame);
      indicatorFrame = requestAnimationFrame(() => moveIndicator(link));
    };

    links.forEach((link) => {
      link.addEventListener('pointerenter', () => requestIndicatorUpdate(link));
      link.addEventListener('focus', () => requestIndicatorUpdate(link));
    });
    nav.addEventListener('pointerleave', () => requestIndicatorUpdate());
    nav.addEventListener('focusout', () => {
      requestAnimationFrame(() => {
        if (!nav.contains(document.activeElement)) requestIndicatorUpdate();
      });
    });
    window.addEventListener('resize', () => requestIndicatorUpdate(), { passive: true });
    window.addEventListener('load', () => requestIndicatorUpdate(), { once: true });
    requestIndicatorUpdate();
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const precisePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  if (container && precisePointer && !reducedMotion) {
    let pointerFrame = 0;
    let pointerX = 0;
    let pointerY = 0;

    const paintSpotlight = () => {
      pointerFrame = 0;
      container.style.setProperty('--nav-pointer-x', `${pointerX}px`);
      container.style.setProperty('--nav-pointer-y', `${pointerY}px`);
    };

    container.addEventListener('pointermove', (event) => {
      const bounds = container.getBoundingClientRect();
      pointerX = event.clientX - bounds.left;
      pointerY = event.clientY - bounds.top;
      navbar.classList.add('is-pointer-active');
      if (!pointerFrame) pointerFrame = requestAnimationFrame(paintSpotlight);
    }, { passive: true });

    container.addEventListener('pointerleave', () => {
      navbar.classList.remove('is-pointer-active');
    });
  }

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
