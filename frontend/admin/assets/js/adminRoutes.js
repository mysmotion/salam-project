/*
  Shared admin URL resolver.

  The frontend/ directory is the static server root, so admin pages live at
  /admin/*.html. Building URLs from this module keeps redirects on the current
  hostname and frontend port, whether the site is opened through localhost or
  a LAN address.
*/

const ADMIN_ROOT_URL = new URL('../../', import.meta.url);

export function adminPageUrl(page = 'index.html', search = '') {
  const url = new URL(page, ADMIN_ROOT_URL);
  url.search = search;
  return url.href;
}

export function redirectToAdminPage(page, { replace = false, search = '' } = {}) {
  const target = adminPageUrl(page, search);
  if (replace) {
    window.location.replace(target);
  } else {
    window.location.assign(target);
  }
}
