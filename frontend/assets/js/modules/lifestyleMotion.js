/*
  Lifestyle image motion
  ----------------------
  A progressive-enhancement layer for the editorial kitchen imagery.
  Product, cart and API rendering remain completely independent from it.
*/

const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const desktopQuery = window.matchMedia('(min-width: 901px)');
const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');

function initNativeFallback() {
  document.documentElement.classList.add('lifestyle-motion-fallback');

  const revealTargets = document.querySelectorAll(
    '[data-motion-reveal], [data-motion-progress-mask], [data-motion-copy], [data-motion-split], [data-motion-card]'
  );

  if (!('IntersectionObserver' in window) || reducedMotionQuery.matches) {
    revealTargets.forEach((element) => element.classList.add('is-motion-visible'));
  } else {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-motion-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -6% 0px' });

    revealTargets.forEach((element) => observer.observe(element));
  }

  document.querySelectorAll('[data-motion-crossfade]').forEach((crossfade) => {
    const images = [...crossfade.querySelectorAll('img')];
    if (images.length < 2 || reducedMotionQuery.matches) return;
    let activeIndex = 0;
    let timer = 0;

    const advance = () => {
      images[activeIndex].classList.remove('is-crossfade-active');
      activeIndex = (activeIndex + 1) % images.length;
      images[activeIndex].classList.add('is-crossfade-active');
    };

    images[0].classList.add('is-crossfade-active');
    const play = () => {
      if (!timer) timer = window.setInterval(advance, 5200);
    };
    const pause = () => {
      window.clearInterval(timer);
      timer = 0;
    };

    let isVisible = false;
    const updatePlayback = () => (document.hidden || !isVisible ? pause() : play());
    document.addEventListener('visibilitychange', updatePlayback);
    if ('IntersectionObserver' in window) {
      const visibilityObserver = new IntersectionObserver(([entry]) => {
        isVisible = entry.isIntersecting;
        updatePlayback();
      }, { rootMargin: '20% 0px' });
      visibilityObserver.observe(crossfade);
    } else {
      isVisible = true;
      updatePlayback();
    }
  });
}

function getRevealState(variation) {
  const states = {
    left: { clipPath: 'inset(0 100% 0 0)', x: -18 },
    up: { clipPath: 'inset(100% 0 0 0)', y: 22 },
    down: { clipPath: 'inset(0 0 100% 0)', y: -18 },
    center: { clipPath: 'inset(8% 48% 8% 48%)', scale: 0.985 },
  };
  return states[variation] || states.left;
}

function initHeroMotion(gsap, ScrollTrigger) {
  const hero = document.querySelector('[data-motion-hero]');
  const background = hero?.querySelector('.hero__background');
  if (!hero || !background) return;

  hero.classList.add('has-lifestyle-gsap');
  gsap.set(background, {
    '--motion-hero-x': '0px',
    '--motion-hero-y': '0px',
    '--motion-scroll-y': '0px',
    '--motion-overlay-x': '0px',
    '--motion-hero-scale': 1.08,
  });

  const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
  intro
    .to(background, { '--motion-hero-scale': 1, duration: 2.15 }, 0)
    .from(hero.querySelector('.hero__badge'), { autoAlpha: 0, y: 16, duration: 0.7 }, 0.18)
    .from(hero.querySelectorAll('.hero__title-line > span'), { yPercent: 108, duration: 0.88, stagger: 0.1 }, 0.24)
    .from(hero.querySelector('.hero__subtitle'), { autoAlpha: 0, y: 20, duration: 0.74 }, 0.62)
    .from(hero.querySelector('.hero__actions'), { autoAlpha: 0, y: 16, duration: 0.66 }, 0.75)
    .from(hero.querySelector('.hero__catalog-note'), { autoAlpha: 0, y: 12, duration: 0.62 }, 0.86)
    .from(hero.querySelector('.hero-featured'), { autoAlpha: 0, x: 24, scale: 0.975, duration: 0.9 }, 0.48);

  gsap.to(background, {
    '--motion-scroll-y': desktopQuery.matches ? '24px' : '10px',
    '--motion-overlay-x': desktopQuery.matches ? '-12px' : '-4px',
    ease: 'none',
    scrollTrigger: {
      trigger: hero,
      start: 'top top',
      end: 'bottom top',
      scrub: 1.1,
    },
  });

  if (!finePointerQuery.matches || !desktopQuery.matches) return;

  hero.addEventListener('pointermove', (event) => {
    const bounds = hero.getBoundingClientRect();
    const normalizedX = (event.clientX - bounds.left) / bounds.width - 0.5;
    const normalizedY = (event.clientY - bounds.top) / bounds.height - 0.5;
    gsap.to(background, {
      '--motion-hero-x': `${normalizedX * -10}px`,
      '--motion-hero-y': `${normalizedY * -7}px`,
      '--motion-overlay-x': `${normalizedX * 12}px`,
      duration: 0.75,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  }, { passive: true });

  hero.addEventListener('pointerleave', () => {
    gsap.to(background, {
      '--motion-hero-x': '0px',
      '--motion-hero-y': '0px',
      '--motion-overlay-x': '0px',
      duration: 0.9,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  });
}

function initMaskReveals(gsap) {
  document.querySelectorAll('[data-motion-reveal]').forEach((element) => {
    const variation = element.dataset.motionReveal;
    const state = { ...getRevealState(variation) };
    const image = element.matches('img') ? element : element.querySelector('img');
    if (element.matches('img') && element.hasAttribute('data-motion-parallax')) delete state.y;
    const timeline = gsap.timeline({
      scrollTrigger: {
        trigger: element,
        start: 'top 86%',
        once: true,
      },
    });

    timeline.fromTo(element, state, {
      clipPath: 'inset(0% 0% 0% 0%)',
      x: 0,
      y: 0,
      scale: 1,
      duration: 1.15,
      ease: 'power3.inOut',
      clearProps: 'clipPath',
    });

    if (image && image !== element && !element.hasAttribute('data-motion-parallax')) {
      timeline.fromTo(image, { scale: 1.075 }, {
        scale: 1,
        duration: 1.45,
        ease: 'power3.out',
        clearProps: 'scale',
      }, 0);
    }
  });
}

function initCopyTimelines(gsap) {
  document.querySelectorAll('[data-motion-copy]').forEach((container) => {
    const label = container.querySelector('.eyebrow, [class*="eyebrow"]');
    const heading = container.querySelector('h1, h2');
    const paragraphs = container.querySelectorAll('p');
    const points = container.querySelectorAll('li');
    const action = container.querySelector('.btn, a[class*="link"]');
    const targets = [label, heading, ...paragraphs, ...points, action].filter(Boolean);
    if (!targets.length) return;

    gsap.from(targets, {
      autoAlpha: 0,
      y: 22,
      duration: 0.72,
      stagger: 0.075,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: container,
        start: 'top 84%',
        once: true,
      },
    });
  });
}

function initSplitSections(gsap) {
  document.querySelectorAll('[data-motion-split]').forEach((section) => {
    const media = section.querySelector(':scope > img, [class*="__media"]');
    const copy = section.querySelector('[class*="__copy"]');
    if (!copy) return;

    const label = copy.querySelector('.eyebrow');
    const heading = copy.querySelector('h1, h2');
    const paragraphs = copy.querySelectorAll('p');
    const action = copy.querySelector('.btn');
    const timeline = gsap.timeline({
      scrollTrigger: {
        trigger: section,
        start: 'top 82%',
        once: true,
      },
      defaults: { ease: 'power3.out' },
    });

    if (media && !media.hasAttribute('data-motion-reveal')) {
      const mediaImage = media.matches('img') ? media : media.querySelector('img');
      timeline.fromTo(media, { clipPath: 'inset(0 100% 0 0)' }, {
        clipPath: 'inset(0 0% 0 0)',
        duration: 1.05,
        clearProps: 'clipPath',
      }, 0);
      if (mediaImage) {
        const restingScale = section.hasAttribute('data-motion-parallax') ? 1.055 : 1;
        timeline.fromTo(mediaImage, { scale: 1.09 }, { scale: restingScale, duration: 1.3 }, 0);
      }
    }

    if (label) timeline.from(label, { autoAlpha: 0, y: 14, duration: 0.52 }, 0.22);
    if (heading) timeline.from(heading, { autoAlpha: 0, y: 28, clipPath: 'inset(0 0 100% 0)', duration: 0.82 }, 0.3);
    if (paragraphs.length) timeline.from(paragraphs, { autoAlpha: 0, y: 20, duration: 0.64, stagger: 0.08 }, 0.5);
    if (action) timeline.from(action, { autoAlpha: 0, y: 14, duration: 0.55 }, 0.68);
  });
}

function initParallax(gsap) {
  document.querySelectorAll('[data-motion-parallax]').forEach((container) => {
    const image = container.matches('img') ? container : container.querySelector('img');
    if (!image) return;
    const requestedDistance = Math.min(34, Math.max(12, Number(container.dataset.motionParallax) || 24));
    const distance = desktopQuery.matches ? requestedDistance : Math.min(8, requestedDistance * 0.25);

    gsap.fromTo(image, { y: -distance, scale: 1.055 }, {
      y: distance,
      scale: 1.055,
      ease: 'none',
      scrollTrigger: {
        trigger: container,
        start: 'top bottom',
        end: 'bottom top',
        scrub: 1.2,
      },
    });
  });
}

function initProgressMasks(gsap) {
  document.querySelectorAll('[data-motion-progress-mask]').forEach((element) => {
    gsap.fromTo(element, { clipPath: 'inset(0 34% 0 0)' }, {
      clipPath: 'inset(0 0% 0 0)',
      ease: 'none',
      scrollTrigger: {
        trigger: element,
        start: 'top 92%',
        end: 'center 52%',
        scrub: 1.1,
      },
    });
  });
}

function initDepthStack(gsap) {
  const stack = document.querySelector('[data-motion-stack]');
  if (!stack) return;
  const main = stack.querySelector('.category-lifestyle-panel__main');
  const back = stack.querySelector('.category-lifestyle-panel__back');
  const floating = stack.querySelector('.category-lifestyle-panel__float');
  if (!desktopQuery.matches) return;

  gsap.from([back, floating], {
    autoAlpha: 0,
    x: 28,
    scale: 0.94,
    duration: 1,
    stagger: 0.12,
    ease: 'power3.out',
    scrollTrigger: { trigger: stack, start: 'top 78%', once: true },
  });

  gsap.to(main, {
    y: -16,
    ease: 'none',
    scrollTrigger: { trigger: stack, start: 'top bottom', end: 'bottom top', scrub: 1.2 },
  });
  gsap.to(back, {
    y: 22,
    ease: 'none',
    scrollTrigger: { trigger: stack, start: 'top bottom', end: 'bottom top', scrub: 1.35 },
  });
  gsap.to(floating, {
    y: -28,
    ease: 'none',
    scrollTrigger: { trigger: stack, start: 'top bottom', end: 'bottom top', scrub: 1.45 },
  });

  gsap.to(stack, {
    borderRadius: '12px',
    ease: 'none',
    scrollTrigger: { trigger: stack, start: 'top 86%', end: 'bottom 18%', scrub: 1.1 },
  });
}

function initHorizontalShowcase(gsap) {
  const section = document.querySelector('[data-motion-horizontal]');
  if (!section) return;
  const inner = section.querySelector('.lifestyle-showcase__inner');
  const viewport = section.querySelector('.lifestyle-showcase__viewport');
  const track = section.querySelector('.lifestyle-showcase__track');
  const cards = [...section.querySelectorAll('[data-motion-card]')];
  const progress = section.querySelector('.lifestyle-showcase__progress span');
  if (!inner || !viewport || !track || !cards.length) return;

  const distance = () => Math.max(0, track.scrollWidth - viewport.clientWidth);
  const horizontalTween = gsap.to(track, {
    x: () => -distance(),
    ease: 'none',
    scrollTrigger: {
      trigger: section,
      start: 'top top+=70',
      end: () => `+=${Math.max(760, distance() * 0.78)}`,
      pin: inner,
      scrub: 1.15,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate(self) {
        if (progress) progress.style.transform = `scaleX(${self.progress})`;
      },
    },
  });

  cards.forEach((card) => {
    gsap.fromTo(card, { autoAlpha: 0.58, scale: 0.965 }, {
      autoAlpha: 1,
      scale: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: card,
        containerAnimation: horizontalTween,
        start: 'left 90%',
        end: 'center 62%',
        scrub: true,
      },
    });
  });
}

function initCrossfades(gsap, ScrollTrigger) {
  document.querySelectorAll('[data-motion-crossfade]').forEach((crossfade) => {
    const images = [...crossfade.querySelectorAll('img')];
    if (images.length < 2) return;

    gsap.set(images, { autoAlpha: 0, scale: 1.045 });
    gsap.set(images[0], { autoAlpha: 1, scale: 1 });
    const timeline = gsap.timeline({ repeat: -1, paused: true });

    for (let index = 1; index <= images.length; index += 1) {
      const previous = images[(index - 1) % images.length];
      const next = images[index % images.length];
      const position = index === 1 ? 4.2 : '+=4.2';
      timeline
        .to(previous, { autoAlpha: 0, scale: 1.025, duration: 1.35, ease: 'power2.inOut' }, position)
        .fromTo(next, { autoAlpha: 0, scale: 1.045 }, {
          autoAlpha: 1,
          scale: 1,
          duration: 1.35,
          ease: 'power2.inOut',
        }, '<');
    }

    let isVisible = false;
    const updatePlayback = () => timeline.paused(document.hidden || !isVisible);
    document.addEventListener('visibilitychange', updatePlayback);
    ScrollTrigger.create({
      trigger: crossfade,
      start: 'top bottom+=20%',
      end: 'bottom top-=20%',
      onEnter() { isVisible = true; updatePlayback(); },
      onEnterBack() { isVisible = true; updatePlayback(); },
      onLeave() { isVisible = false; updatePlayback(); },
      onLeaveBack() { isVisible = false; updatePlayback(); },
    });
    updatePlayback();
  });
}

function initHoverDepth(gsap) {
  if (!finePointerQuery.matches || !desktopQuery.matches) return;

  document.querySelectorAll('[data-motion-hover]').forEach((container) => {
    const image = container.querySelector('img');
    if (!image) return;
    container.classList.add('motion-tilt-surface');

    container.addEventListener('pointermove', (event) => {
      const bounds = container.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - 0.5;
      const y = (event.clientY - bounds.top) / bounds.height - 0.5;
      gsap.to(container, {
        rotationX: y * -2,
        rotationY: x * 3,
        transformPerspective: 1000,
        duration: 0.5,
        ease: 'power3.out',
        overwrite: 'auto',
      });
      const hoverScale = container.hasAttribute('data-motion-parallax') ? 1.07 : 1.025;
      gsap.to(image, { x: x * 7, scale: hoverScale, duration: 0.65, ease: 'power3.out', overwrite: 'auto' });
      container.style.setProperty('--motion-overlay-shift', `${(x * 10).toFixed(2)}px`);
    }, { passive: true });

    container.addEventListener('pointerleave', () => {
      gsap.to(container, { rotationX: 0, rotationY: 0, duration: 0.75, ease: 'power3.out', overwrite: 'auto' });
      const restingScale = container.hasAttribute('data-motion-parallax') ? 1.055 : 1;
      gsap.to(image, { x: 0, scale: restingScale, duration: 0.75, ease: 'power3.out', overwrite: 'auto' });
      container.style.setProperty('--motion-overlay-shift', '0px');
    });
  });
}

function initRadiusTransitions(gsap) {
  document.querySelectorAll('[data-motion-radius]').forEach((section) => {
    gsap.to(section, {
      borderRadius: '12px',
      ease: 'none',
      scrollTrigger: {
        trigger: section,
        start: 'top bottom',
        end: 'bottom 22%',
        scrub: 1.2,
      },
    });
  });
}

let motionInitialized = false;

function initialize() {
  if (motionInitialized) return;

  // Inner pages must render without depending on a CDN animation runtime or
  // a ScrollTrigger callback. Their HTML/CSS content stays visible and fully
  // usable when GSAP is slow, blocked, or unavailable.
  if (document.body.classList.contains('inner-public-page')) {
    motionInitialized = true;
    return;
  }

  if (!reducedMotionQuery.matches && (!window.gsap || !window.ScrollTrigger) && document.readyState !== 'complete') {
    window.addEventListener('load', initialize, { once: true });
    return;
  }

  motionInitialized = true;
  if (reducedMotionQuery.matches) {
    document.documentElement.classList.add('lifestyle-motion-reduced');
    return;
  }

  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  if (!gsap || !ScrollTrigger) {
    initNativeFallback();
    return;
  }

  document.documentElement.classList.add('lifestyle-motion-enhanced');
  gsap.registerPlugin(ScrollTrigger);
  gsap.config({ nullTargetWarn: false });

  initHeroMotion(gsap, ScrollTrigger);
  initMaskReveals(gsap);
  initCopyTimelines(gsap);
  initSplitSections(gsap);
  initParallax(gsap);
  initProgressMasks(gsap);
  initDepthStack(gsap);
  initCrossfades(gsap, ScrollTrigger);
  initHoverDepth(gsap);
  initRadiusTransitions(gsap);
  if (desktopQuery.matches) initHorizontalShowcase(gsap);
  else document.documentElement.classList.add('lifestyle-motion-native-scroll');

  window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initialize, { once: true });
} else {
  initialize();
}
