/*
  MODULE : scrollAnimations.js
  ----------------------------------
  Objectif : reveler des elements (fondu + glissement vers le haut)
  au fur et a mesure qu'ils entrent dans l'ecran, sans jamais bloquer
  le scroll ni recalculer les positions manuellement.

  On utilise l'API native "IntersectionObserver" : le navigateur nous
  previent automatiquement quand un element marque [data-reveal]
  devient visible. C'est beaucoup plus performant qu'un ecouteur
  "scroll" classique qui recalculerait tout a chaque pixel defile.
*/

export function initScrollAnimations() {
  const selector = '[data-reveal], .product-card, .category-tile, .category-card, .brand-card, .service-dock__item, .home-stats__item';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Functional destinations must not depend on observer callbacks to render.
  if (document.body.classList.contains('inner-public-page') || reducedMotion || !('IntersectionObserver' in window)) {
    document.querySelectorAll(selector).forEach(element => element.classList.add('is-visible'));
    return;
  }
  const registered = new WeakSet();

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target); // l'animation ne joue qu'une fois
        }
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -5% 0px' }
  );

  const register = (element) => {
    if (registered.has(element)) return;
    registered.add(element);

    const siblings = element.parentElement ? [...element.parentElement.children] : [];
    element.style.setProperty('--reveal-index', String(Math.max(0, siblings.indexOf(element)) % 8));
    element.classList.add('motion-reveal');

    if (reducedMotion) {
      element.classList.add('is-visible');
      return;
    }

    observer.observe(element);
  };

  const scan = (root) => {
    if (root instanceof Element && root.matches(selector)) register(root);
    root.querySelectorAll?.(selector).forEach(register);
  };

  scan(document);

  const mutationObserver = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => mutation.addedNodes.forEach((node) => {
      if (node instanceof Element) scan(node);
    }));
  });

  mutationObserver.observe(document.body, { childList: true, subtree: true });
}
