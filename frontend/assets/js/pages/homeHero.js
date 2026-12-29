/* Homepage-only GSAP choreography. The scrubbed timeline reverses naturally. */

const hero = document.querySelector('[data-home-hero]');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function waitForGsap(attempt = 0) {
  if (!hero || reducedMotion) return;
  if (window.gsap && window.ScrollTrigger) {
    initHomeMotion();
    return;
  }
  if (attempt < 120) requestAnimationFrame(() => waitForGsap(attempt + 1));
}

function initHomeMotion() {
  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);

  const copy = hero.querySelector('[data-home-hero-copy]');
  const trust = hero.querySelector('[data-home-hero-trust]');
  const media = hero.querySelector('[data-home-hero-media]');
  const scrollCue = hero.querySelector('.sv-home-hero__scroll');
  const discovery = document.querySelector('.sv-home-discovery');

  const context = gsap.context(() => {
    ScrollTrigger.matchMedia({
      '(min-width: 621px)': () => {
        gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: hero,
            start: 'top top',
            end: 'bottom top+=18%',
            scrub: 0.7,
            invalidateOnRefresh: true,
          },
        })
          .to(copy, { y: -88, scale: 0.94, autoAlpha: 0 }, 0)
          .to(trust, { x: -34, y: -58, scale: 0.91, autoAlpha: 0 }, 0.04)
          .to(scrollCue, { y: -22, autoAlpha: 0 }, 0)
          .to(media, { yPercent: -2.5, scale: 1.075 }, 0)
          .fromTo(discovery, { y: 26 }, { y: -24 }, 0.12);
      },
      '(max-width: 620px)': () => {
        gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: hero,
            start: 'top top',
            end: 'bottom top+=24%',
            scrub: 0.5,
          },
        })
          .to(copy, { y: -42, autoAlpha: 0 }, 0)
          .to(trust, { y: -30, autoAlpha: 0 }, 0.08)
          .to(media, { scale: 1.035 }, 0);
      },
    });

    gsap.utils.toArray('[data-home-section]').forEach((section) => {
      gsap.fromTo(
        section.children,
        { y: 24, autoAlpha: 0 },
        {
          y: 0,
          autoAlpha: 1,
          duration: 0.7,
          stagger: 0.07,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: section,
            start: 'top 86%',
            toggleActions: 'play none none reverse',
          },
        },
      );
    });
  }, document.body);

  window.addEventListener('pagehide', () => context.revert(), { once: true });
}

waitForGsap();
