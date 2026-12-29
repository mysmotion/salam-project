/*
  SCRIPT DE PAGE : produits.js (catalogue) — PHASE 12
  ----------------------------------
  Jusqu'a la Phase 3, le filtrage/tri/pagination se faisait entierement
  en JavaScript sur un tableau statique de 31 produits. Desormais, ce
  travail est delegue au BACKEND : ce script construit une requete
  (?categorie=...&marque=...&recherche=...&tri=...&page=...) envoyee a
  GET /api/products, et affiche directement la page de resultats
  renvoyee par le serveur.

  Avantage : si le catalogue passe a 10 000 produits demain, cette
  page continue de fonctionner sans ralentir — c'est la base de
  donnees (avec ses index, voir database/schema.sql) qui fait le tri
  lourd, pas le navigateur.
*/

import { fetchProducts } from '../data/products.js?v=3';
import { fetchCategories } from '../data/categories.js?v=3';
import { fetchBrands } from '../data/brands.js?v=3';
import { renderProductCard } from '../components/productCard.js?v=3';
import { escapeHtml } from '../utils/escapeHtml.js';
import { loadingState, errorState, bindPageRetry } from '../utils/states.js';

// The catalogue is intentionally rendered as one continuous grid. Keeping the
// request comfortably above the current database size prevents the API total
// from describing products that are hidden on a later page.
const CATALOG_PAGE_SIZE = 200;

const state = {
  search: '',
  categories: new Set(),
  brands: new Set(),
  minPrice: null,
  maxPrice: null,
  inStockOnly: false,
  sort: 'popularite',
  page: 1,
};

let categories = [];
let brands = [];

function readInitialStateFromUrl() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('categorie')) state.categories.add(params.get('categorie'));
  if (params.get('marque')) state.brands.add(params.get('marque'));
  if (params.get('recherche')) state.search = params.get('recherche');
}

function syncUrl() {
  const params = new URLSearchParams();
  if (state.search) params.set('recherche', state.search);
  if (state.categories.size === 1) params.set('categorie', [...state.categories][0]);
  if (state.brands.size === 1) params.set('marque', [...state.brands][0]);
  const query = params.toString();
  const newUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
  window.history.replaceState({}, '', newUrl);
}

function renderCategoryFilters() {
  document.getElementById('categoryFilters').innerHTML = categories
    .map((category) => {
      const checked = state.categories.has(category.slug) ? 'checked' : '';
      return `
        <label class="filter-checkbox">
          <input type="checkbox" value="${escapeHtml(category.slug)}" data-filter="category" ${checked} />
          <span>${escapeHtml(category.label)}</span>
          <span class="filter-checkbox__count">${Number(category.product_count) || 0}</span>
        </label>
      `;
    })
    .join('');
}

function renderBrandFilters() {
  document.getElementById('brandFilters').innerHTML = brands
    .map((brand) => {
      const checked = state.brands.has(brand.slug) ? 'checked' : '';
      return `
        <label class="filter-checkbox">
          <input type="checkbox" value="${escapeHtml(brand.slug)}" data-filter="brand" ${checked} />
          <span>${escapeHtml(brand.name)}</span>
          <span class="filter-checkbox__count">${Number(brand.product_count) || 0}</span>
        </label>
      `;
    })
    .join('');
}

function renderPagination(page, totalPages) {
  const pagination = document.getElementById('pagination');

  if (totalPages <= 1) {
    pagination.innerHTML = '';
    return;
  }

  let buttons = `<button data-page="${page - 1}" ${page === 1 ? 'disabled' : ''} aria-label="Page précédente">‹</button>`;
  for (let i = 1; i <= totalPages; i += 1) {
    buttons += `<button data-page="${i}" class="${i === page ? 'is-active' : ''}">${i}</button>`;
  }
  buttons += `<button data-page="${page + 1}" ${page === totalPages ? 'disabled' : ''} aria-label="Page suivante">›</button>`;

  pagination.innerHTML = buttons;
}

let renderVersion = 0;
async function render() {
  const version = ++renderVersion;
  const grid = document.getElementById('productsGrid');
  const emptyState = document.getElementById('shopEmptyState');
  grid.setAttribute('aria-busy', 'true');
  grid.innerHTML = loadingState('Chargement des produits…');
  emptyState.hidden = true;

  let result;
  try {
    result = await fetchProducts({
      categorie: [...state.categories].join(','),
      marque: [...state.brands].join(','),
      recherche: state.search,
      prixMin: state.minPrice,
      prixMax: state.maxPrice,
      enStock: state.inStockOnly ? 'true' : '',
      tri: state.sort,
      page: state.page,
      taille: CATALOG_PAGE_SIZE,
    });
  } catch (error) {
    if (version !== renderVersion) return;
    // Le backend est peut-etre indisponible (serveur eteint, probleme
    // reseau...) : sans ce filet, la grille resterait silencieusement
    // vide, sans aucune indication du probleme pour l'utilisateur.
    document.getElementById('resultsCount').textContent = '';
    grid.innerHTML = errorState('Impossible de charger les produits pour le moment. Vérifiez votre connexion et réessayez.');
    bindPageRetry(grid);
    document.getElementById('pagination').innerHTML = '';
    grid.setAttribute('aria-busy', 'false');
    return;
  }

  if (version !== renderVersion) return;
  state.page = result.page;

  document.getElementById('resultsCount').textContent =
    `${result.total} produit${result.total > 1 ? 's' : ''} trouvé${result.total > 1 ? 's' : ''}`;

  if (result.items.length === 0) {
    grid.innerHTML = '';
    emptyState.textContent = "Aucun produit ne correspond à votre recherche. Essayez d'ajuster vos filtres.";
    emptyState.hidden = false;
  } else {
    emptyState.hidden = true;
    grid.innerHTML = result.items.map((product) => renderProductCard(product, { basePath: '' })).join('');
  }

  renderPagination(result.page, result.totalPages);
  syncUrl();
  grid.setAttribute('aria-busy', 'false');
}

function bindEvents() {
  document.getElementById('categoryFilters').addEventListener('change', (event) => {
    const checkbox = event.target.closest('[data-filter="category"]');
    if (!checkbox) return;
    checkbox.checked ? state.categories.add(checkbox.value) : state.categories.delete(checkbox.value);
    state.page = 1;
    render();
  });

  document.getElementById('brandFilters').addEventListener('change', (event) => {
    const checkbox = event.target.closest('[data-filter="brand"]');
    if (!checkbox) return;
    checkbox.checked ? state.brands.add(checkbox.value) : state.brands.delete(checkbox.value);
    state.page = 1;
    render();
  });

  let searchTimer;
  document.getElementById('filterSearch').addEventListener('input', (event) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = event.target.value.trim();
      state.page = 1;
      render();
    }, 300);
  });

  document.getElementById('priceMin').addEventListener('input', (event) => {
    state.minPrice = event.target.value ? Number(event.target.value) : null;
    state.page = 1;
    render();
  });

  document.getElementById('priceMax').addEventListener('input', (event) => {
    state.maxPrice = event.target.value ? Number(event.target.value) : null;
    state.page = 1;
    render();
  });

  document.getElementById('filterInStock').addEventListener('change', (event) => {
    state.inStockOnly = event.target.checked;
    state.page = 1;
    render();
  });

  document.getElementById('sortSelect').addEventListener('change', (event) => {
    state.sort = event.target.value;
    render();
  });

  document.getElementById('resetFilters').addEventListener('click', () => {
    state.search = '';
    state.categories.clear();
    state.brands.clear();
    state.minPrice = null;
    state.maxPrice = null;
    state.inStockOnly = false;
    state.sort = 'popularite';
    state.page = 1;

    document.getElementById('filterSearch').value = '';
    document.getElementById('priceMin').value = '';
    document.getElementById('priceMax').value = '';
    document.getElementById('filterInStock').checked = false;
    document.getElementById('sortSelect').value = 'popularite';
    renderCategoryFilters();
    renderBrandFilters();
    render();
  });

  document.getElementById('pagination').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-page]');
    if (!button || button.disabled) return;
    state.page = Number(button.dataset.page);
    render();
    document.getElementById('productsGrid').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  const filtersPanel = document.getElementById('shopFilters');
  document.getElementById('mobileFilterToggle')?.addEventListener('click', () => {
    filtersPanel.classList.add('is-open');
  });
  document.getElementById('closeFiltersBtn')?.addEventListener('click', () => {
    filtersPanel.classList.remove('is-open');
    document.body.classList.remove('is-menu-open');
  });

  document.getElementById('mobileFilterToggle')?.addEventListener('click', () => {
    document.body.classList.add('is-menu-open');
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && filtersPanel.classList.contains('is-open')) {
      filtersPanel.classList.remove('is-open');
      document.body.classList.remove('is-menu-open');
      document.getElementById('mobileFilterToggle')?.focus();
    }
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  readInitialStateFromUrl();
  document.getElementById('filterSearch').value = state.search;

  try {
    [categories, brands] = await Promise.all([fetchCategories(), fetchBrands()]);
    renderCategoryFilters();
    renderBrandFilters();
  } catch (error) {
    // Filtres indisponibles (backend injoignable) : on continue quand
    // meme vers bindEvents()/render() ci-dessous, qui affichera son
    // propre message d'erreur clair plutot que de laisser la page
    // entiere inerte a cause d'un seul appel en echec.
    console.error('Erreur de chargement des filtres :', error);
    const filterStatus = document.createElement('p');
    filterStatus.className = 'fetch-error';
    filterStatus.textContent = 'Filtres indisponibles.';
    document.getElementById('categoryFilters').appendChild(filterStatus);
  }

  bindEvents();
  await render();
});
