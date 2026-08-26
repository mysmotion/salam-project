/* Homepage-only hero choreography and restrained product parallax. */

const hero = document.getElementById('hero');
const scene = hero?.querySelector('[data-hero-scene]');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (hero) {
  hero.classList.add('hero--motion-ready');

  if (reducedMotion) {
    hero.classList.add('hero--entered');
  } else {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => hero.classList.add('hero--entered'));
    });
  }
}

if (scene && !reducedMotion) {
  let pointerX = 0;
  let pointerY = 0;
  let scrollY = 0;
  let frame = 0;

  const paint = () => {
    frame = 0;
    scene.style.setProperty('--hero-product-x', `${pointerX.toFixed(2)}px`);
    scene.style.setProperty('--hero-product-y', `${pointerY.toFixed(2)}px`);
    scene.style.setProperty('--hero-scroll-y', `${scrollY.toFixed(2)}px`);
  };

  const requestPaint = () => {
    if (!frame) frame = requestAnimationFrame(paint);
  };

  if (window.matchMedia('(pointer: fine)').matches) {
    scene.addEventListener('pointermove', (event) => {
      const bounds = scene.getBoundingClientRect();
      pointerX = ((event.clientX - bounds.left) / bounds.width - 0.5) * 12;
      pointerY = ((event.clientY - bounds.top) / bounds.height - 0.5) * 8;
      requestPaint();
    }, { passive: true });

    scene.addEventListener('pointerleave', () => {
      pointerX = 0;
      pointerY = 0;
      requestPaint();
    });
  }

  const updateScrollParallax = () => {
    const bounds = hero.getBoundingClientRect();
    const progress = Math.min(1, Math.max(0, -bounds.top / Math.max(1, bounds.height)));
    scrollY = progress * 18;
    requestPaint();
  };

  window.addEventListener('scroll', updateScrollParallax, { passive: true });
  updateScrollParallax();
}
