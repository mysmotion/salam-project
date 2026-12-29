import { showToast } from './toast.js';
import { fetchSettings } from '../data/settings.js?v=3';

const NEWSLETTER_STORAGE_KEY = 'salamvision_newsletter_email';

function productsUrl() {
  return window.location.pathname.includes('/pages/') ? 'produits.html' : 'pages/produits.html';
}

function contactUrl() {
  return window.location.pathname.includes('/pages/') ? 'contact.html' : 'pages/contact.html';
}

function searchIcon() {
  return `
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7"></circle>
      <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
    </svg>
  `;
}

function initHeaderActions() {
  const actions = document.querySelector('.navbar__actions');
  if (!actions) return;

  let contactLink = actions.querySelector('.navbar__contact, .home-navbar__cta');

  if (!contactLink) {
    contactLink = document.createElement('a');
    contactLink.href = contactUrl();
    contactLink.textContent = 'Nous contacter';
    const burger = actions.querySelector('.navbar__burger');
    actions.insertBefore(contactLink, burger || null);
  }

  contactLink.classList.add('navbar__contact');
}

function initSearch() {
  const actions = document.querySelector('.navbar__actions');
  if (!actions) return;

  let trigger = Array.from(actions.querySelectorAll('button')).find((button) =>
    button.getAttribute('aria-label')?.toLowerCase().includes('rechercher')
  );

  if (!trigger) {
    trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'icon-btn';
    trigger.setAttribute('aria-label', 'Rechercher un produit');
    trigger.innerHTML = searchIcon();
    const cartLink = actions.querySelector('.icon-btn--cart');
    actions.insertBefore(trigger, cartLink || actions.querySelector('.navbar__burger'));
  }

  trigger.type = 'button';
  trigger.dataset.searchTrigger = '';
  trigger.setAttribute('aria-controls', 'siteSearch');
  trigger.setAttribute('aria-expanded', 'false');

  const overlay = document.createElement('div');
  overlay.className = 'site-search';
  overlay.id = 'siteSearch';
  overlay.hidden = true;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'siteSearchTitle');
  overlay.innerHTML = `
    <div class="site-search__panel">
      <div class="site-search__header">
        <h2 id="siteSearchTitle">Rechercher dans le catalogue</h2>
        <button type="button" class="site-search__close" aria-label="Fermer la recherche">&times;</button>
      </div>
      <form class="site-search__form" role="search">
        <input type="search" name="recherche" autocomplete="off" placeholder="Nom, marque ou type d'appareil" aria-label="Votre recherche" required />
        <button type="submit" class="btn btn--primary">Rechercher</button>
      </form>
      <p class="site-search__hint">La recherche ouvre le catalogue avec les résultats correspondants.</p>
    </div>
  `;
  document.body.appendChild(overlay);

  const input = overlay.querySelector('input');
  const closeButton = overlay.querySelector('.site-search__close');

  function openSearch() {
    overlay.hidden = false;
    requestAnimationFrame(() => overlay.classList.add('is-open'));
    document.body.classList.add('is-search-open');
    trigger.setAttribute('aria-expanded', 'true');
    setTimeout(() => input.focus(), 0);
  }

  function closeSearch() {
    overlay.classList.remove('is-open');
    document.body.classList.remove('is-search-open');
    trigger.setAttribute('aria-expanded', 'false');
    overlay.hidden = true;
    trigger.focus();
  }

  trigger.addEventListener('click', openSearch);
  closeButton.addEventListener('click', closeSearch);
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closeSearch();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !overlay.hidden) closeSearch();
  });
  overlay.querySelector('form').addEventListener('submit', (event) => {
    event.preventDefault();
    const query = input.value.trim();
    if (!query) return;
    window.location.href = `${productsUrl()}?recherche=${encodeURIComponent(query)}`;
  });
}

function initNewsletterForms() {
  document.querySelectorAll('.footer__newsletter, .newsletter-band form').forEach((form) => {
    const input = form.querySelector('input[type="email"]');
    if (!input) return;

    const feedback = document.createElement('p');
    feedback.className = 'newsletter-feedback';
    feedback.setAttribute('role', 'status');
    feedback.setAttribute('aria-live', 'polite');
    form.appendChild(feedback);

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!input.checkValidity()) {
        input.reportValidity();
        return;
      }

      try {
        localStorage.setItem(NEWSLETTER_STORAGE_KEY, input.value.trim());
      } catch {
        // The confirmation still gives useful feedback when storage is blocked.
      }

      feedback.textContent = 'Inscription enregistrée sur cet appareil.';
      form.reset();
      showToast('Préférence newsletter enregistrée.');
    });
  });
}

function normalizeFooterCopy() {
  document.querySelectorAll('.footer__newsletter-title').forEach((title) => {
    title.textContent = 'Actualités du catalogue';
  });
  document.querySelectorAll('.footer__brand-text').forEach((text) => {
    text.textContent = 'Produits, catégories et informations de contact réunis au même endroit.';
  });
}

async function initFooterBusinessInfo() {
  const footerBrands = document.querySelectorAll('.site-footer .footer__brand');
  if (!footerBrands.length) return;

  try {
    const settings = await fetchSettings();
    footerBrands.forEach((brand) => {
      if (brand.querySelector('.footer__business')) return;

      const details = document.createElement('address');
      details.className = 'footer__business';

      if (settings.contact_phone) {
        const phone = document.createElement('a');
        const phoneDigits = String(settings.contact_phone).replace(/\D/g, '');
        phone.href = `tel:${phoneDigits.startsWith('0') ? `+212${phoneDigits.slice(1)}` : `+${phoneDigits}`}`;
        phone.textContent = settings.contact_phone;
        details.appendChild(phone);
      }

      if (settings.contact_email) {
        const email = document.createElement('a');
        email.href = `mailto:${settings.contact_email}`;
        email.textContent = settings.contact_email;
        details.appendChild(email);
      }

      if (settings.address) {
        const address = document.createElement('span');
        address.textContent = settings.address;
        details.appendChild(address);
      }

      const newsletter = brand.querySelector('.footer__newsletter');
      brand.insertBefore(details, newsletter || null);
    });
  } catch {
    // The footer navigation remains usable when public settings are unavailable.
  }
}

export function initSiteEnhancements() {
  initHeaderActions();
  initSearch();
  normalizeFooterCopy();
  initNewsletterForms();
  initFooterBusinessInfo();
}
