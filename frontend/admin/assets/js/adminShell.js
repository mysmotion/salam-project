/* Shared, non-destructive dashboard enhancements: mobile navigation,
   initial loading states, and responsive labels for data tables. */

let initialized = false;

function getTableHeaders(table) {
  return [...table.querySelectorAll('thead th')].map((header) => header.textContent.trim());
}

function labelTable(table) {
  const headers = getTableHeaders(table);
  if (!headers.length) return;

  table.querySelectorAll('tbody tr').forEach((row) => {
    [...row.cells].forEach((cell, index) => {
      if (!cell.hasAttribute('colspan') && !cell.dataset.label) {
        cell.dataset.label = headers[index] || '';
      }
    });
  });
}

function prepareTables(root = document) {
  root.querySelectorAll('table.data-table').forEach((table) => {
    const tbody = table.tBodies[0];
    if (tbody && tbody.children.length === 0) {
      const columns = Math.max(1, table.querySelectorAll('thead th').length);
      tbody.innerHTML = `<tr data-admin-loading><td colspan="${columns}" class="empty-state loading-state">Chargement des données…</td></tr>`;
    }

    labelTable(table);
  });
}

function mountResponsiveTableObserver() {
  const observer = new MutationObserver((mutations) => {
    const tables = new Set();

    mutations.forEach((mutation) => {
      const table = mutation.target.closest?.('table.data-table');
      if (table) tables.add(table);

      mutation.addedNodes.forEach((node) => {
        if (!(node instanceof Element)) return;
        if (node.matches('table.data-table')) tables.add(node);
        node.querySelectorAll?.('table.data-table').forEach((nestedTable) => tables.add(nestedTable));
      });
    });

    tables.forEach(labelTable);
  });

  observer.observe(document.body, { childList: true, subtree: true });
}

function mountMobileNavigation(layout) {
  const sidebar = layout.querySelector('.admin-sidebar');
  if (!sidebar) return;

  const activeLabel = sidebar.querySelector('.admin-nav a.active')?.textContent.trim() || 'Administration';
  const mobileBar = document.createElement('header');
  mobileBar.className = 'admin-mobile-bar';
  mobileBar.innerHTML = `
    <button class="admin-mobile-bar__toggle" type="button" aria-label="Ouvrir le menu d’administration" aria-expanded="false">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
        <path d="M4 7h16M4 12h16M4 17h16" />
      </svg>
    </button>
    <span class="admin-mobile-bar__title">${activeLabel}</span>
  `;

  const scrim = document.createElement('button');
  scrim.type = 'button';
  scrim.className = 'admin-sidebar-scrim';
  scrim.setAttribute('aria-label', 'Fermer le menu d’administration');

  document.body.insertBefore(mobileBar, layout);
  document.body.appendChild(scrim);

  const toggle = mobileBar.querySelector('.admin-mobile-bar__toggle');

  const setOpen = (open) => {
    sidebar.classList.toggle('is-open', open);
    scrim.classList.toggle('is-open', open);
    document.body.classList.toggle('admin-menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Fermer le menu d’administration' : 'Ouvrir le menu d’administration');
  };

  toggle.addEventListener('click', () => setOpen(!sidebar.classList.contains('is-open')));
  scrim.addEventListener('click', () => setOpen(false));
  sidebar.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setOpen(false);
  });

  const desktopQuery = window.matchMedia('(min-width: 961px)');
  desktopQuery.addEventListener?.('change', (event) => {
    if (event.matches) setOpen(false);
  });
}

export function initAdminShell() {
  if (initialized) return;

  const layout = document.querySelector('.admin-layout');
  if (!layout) return;

  initialized = true;
  mountMobileNavigation(layout);
  prepareTables();
  mountResponsiveTableObserver();
}
