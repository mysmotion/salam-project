/*
  MODULE : counters.js
  ----------------------------------
  Anime les chiffres cles du Hero (ex: "100+ magasins") en comptant
  de 0 jusqu'a la valeur cible des que le bloc devient visible.

  Detail technique : on utilise requestAnimationFrame plutot que
  setInterval. requestAnimationFrame synchronise l'animation avec le
  taux de rafraichissement de l'ecran (~60fps), ce qui donne un
  mouvement plus fluide et economise de la batterie/CPU quand l'onglet
  n'est pas visible.
*/

const ANIMATION_DURATION_MS = 1400;

function animateCounter(element) {
  const target = parseInt(element.dataset.count, 10);
  const startTime = performance.now();

  function step(now) {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / ANIMATION_DURATION_MS, 1);

    // "easeOutCubic" : demarre vite puis ralentit en fin de course,
    // plus agreable a l'oeil qu'une progression lineaire.
    const eased = 1 - Math.pow(1 - progress, 3);
    const currentValue = Math.floor(eased * target);

    element.textContent = currentValue.toLocaleString('fr-FR');

    if (progress < 1) {
      requestAnimationFrame(step);
    } else {
      element.textContent = target.toLocaleString('fr-FR');
    }
  }

  requestAnimationFrame(step);
}

export function initCounters() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const registered = new WeakSet();

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          if (reducedMotion) {
            entry.target.textContent = Number(entry.target.dataset.count || 0).toLocaleString('fr-FR');
          } else {
            animateCounter(entry.target);
          }
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.6 }
  );

  const register = (counter) => {
    if (registered.has(counter) || !counter.dataset.count) return;
    registered.add(counter);
    observer.observe(counter);
  };

  document.querySelectorAll('[data-count]').forEach(register);

  const mutationObserver = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      if (mutation.type === 'attributes' && mutation.target instanceof HTMLElement) register(mutation.target);
      mutation.addedNodes.forEach((node) => {
        if (!(node instanceof Element)) return;
        if (node.matches('[data-count]')) register(node);
        node.querySelectorAll('[data-count]').forEach(register);
      });
    });
  });

  mutationObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-count'] });
}
