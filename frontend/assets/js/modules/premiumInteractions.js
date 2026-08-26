export function initPremiumInteractions() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const progress = document.createElement('div');
  progress.className = 'scroll-progress';
  progress.setAttribute('aria-hidden', 'true');
  document.body.appendChild(progress);

  let scrollFrame = 0;
  const updateProgress = () => {
    scrollFrame = 0;
    const maximum = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    progress.style.transform = `scaleX(${Math.min(1, window.scrollY / maximum)})`;
  };

  window.addEventListener('scroll', () => {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateProgress);
  }, { passive: true });
  updateProgress();

  if (reducedMotion) return;

  const scene = document.querySelector('[data-hero-scene]');
  if (scene && window.matchMedia('(pointer: fine)').matches) {
    let heroFrame = 0;
    let pointerX = 0;
    let pointerY = 0;

    const paintHero = () => {
      heroFrame = 0;
      scene.style.setProperty('--hero-pointer-x', pointerX.toFixed(3));
      scene.style.setProperty('--hero-pointer-y', pointerY.toFixed(3));
    };

    scene.addEventListener('pointermove', (event) => {
      const rect = scene.getBoundingClientRect();
      pointerX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      if (!heroFrame) heroFrame = requestAnimationFrame(paintHero);
    });

    scene.addEventListener('pointerleave', () => {
      pointerX = 0;
      pointerY = 0;
      if (!heroFrame) heroFrame = requestAnimationFrame(paintHero);
    });
  }

  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  document.addEventListener('pointermove', (event) => {
    const card = event.target.closest('.product-card, .category-tile');
    if (!card || card.closest('.hero-scene')) return;
    const rect = card.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    card.style.setProperty('--tilt-x', `${(x * 5).toFixed(2)}deg`);
    card.style.setProperty('--tilt-y', `${(-y * 5).toFixed(2)}deg`);
    card.classList.add('is-tilting');
  });

  document.addEventListener('pointerout', (event) => {
    const card = event.target.closest('.product-card, .category-tile');
    if (!card || card.contains(event.relatedTarget)) return;
    card.classList.remove('is-tilting');
    card.style.removeProperty('--tilt-x');
    card.style.removeProperty('--tilt-y');
  });
}
