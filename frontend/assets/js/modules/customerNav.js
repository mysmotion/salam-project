import api from '../services/api.js';
const pageUrl = name => new URL(`../../../pages/${name}.html`, import.meta.url).href;

export function initCustomerNav() {
  const actions = document.querySelector('.navbar__actions');
  if (!actions || actions.querySelector('.customer-nav')) return;
  const menu = document.createElement('details');
  menu.className = 'customer-nav';
  menu.innerHTML = `<summary class="icon-btn" aria-label="Espace client" aria-controls="customerNavLinks" aria-expanded="false" title="Espace client">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <circle cx="12" cy="8" r="4"></circle><path d="M5 21v-2a7 7 0 0 1 14 0v2"></path>
    </svg></summary><nav id="customerNavLinks" aria-label="Espace client"></nav>`;
  actions.prepend(menu);
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('../../css/components/customer-nav.css', import.meta.url).href;
  document.head.append(style);
  const trigger = menu.querySelector('summary');
  const links = menu.querySelector('nav');
  let signedIn;
  let refreshing = false;

  function alignDropdown() {
    if (!menu.open) return;
    links.style.transform = '';
    const bounds = links.getBoundingClientRect();
    const shift = Math.max(0, 12 - bounds.left) - Math.max(0, bounds.right - window.innerWidth + 12);
    links.style.transform = `translateX(${shift}px)`;
  }
  function render(authenticated) {
    if (signedIn === authenticated) return;
    signedIn = authenticated;
    links.innerHTML = authenticated
      ? `<a href="${pageUrl('compte')}">Mon compte</a>
         <a href="${pageUrl('compte')}#section=commandes">Mes commandes</a>
         <a href="${pageUrl('compte')}#section=messages">Mes messages</a>
         <button type="button">Déconnexion</button>`
      : `<a href="${pageUrl('connexion')}">Se connecter</a><a href="${pageUrl('inscription')}">Créer un compte</a>`;
    const logout = links.querySelector('button');
    if (logout) logout.onclick = async () => {
      logout.disabled = true;
      try { await api.post('/account/logout', {}); render(false); location.href = pageUrl('connexion'); }
      catch (error) {
        if (error.status === 401) { render(false); location.href = pageUrl('connexion'); }
        else { logout.textContent = 'Réessayer la déconnexion'; logout.disabled = false; }
      }
    };
    alignDropdown();
  }
  async function refresh() {
    if (refreshing) return;
    refreshing = true;
    try { render(Boolean((await api.get('/account/session')).authenticated)); }
    catch { render(false); }
    finally { refreshing = false; }
  }
  render(false);
  refresh();
  style.addEventListener('load', alignDropdown);
  menu.addEventListener('toggle', () => {
    trigger.setAttribute('aria-expanded', String(menu.open));
    if (menu.open) { alignDropdown(); refresh(); }
  });
  window.addEventListener('focus', refresh);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('resize', alignDropdown, { passive: true });
  document.addEventListener('click', e => { if (!menu.contains(e.target)) menu.open = false; });
  menu.addEventListener('focusout', () => {
    requestAnimationFrame(() => { if (!menu.contains(document.activeElement)) menu.open = false; });
  });
  menu.addEventListener('keydown', e => {
    if (e.key === 'Escape') { menu.open = false; trigger.focus(); }
  });
}
