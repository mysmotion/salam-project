/*
  MODULE : themeToggle.js
  ----------------------------------
  Bascule le site entre theme clair et sombre. Le CHOIX INITIAL (avant
  meme que ce module ne s'execute) est deja applique par un petit script
  inline place tout en haut de <head> sur chaque page (voir index.html) :
  sans lui, la page s'afficherait brievement en theme clair avant que ce
  module (charge en <script type="module">, donc differe) ne corrige
  l'attribut — un "flash" desagreable au chargement. Ce module se
  contente donc de brancher le bouton et de persister le choix.
*/

const STORAGE_KEY = 'salamvision_theme';

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(STORAGE_KEY, theme);
  document.querySelectorAll('.theme-toggle').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(theme === 'dark'));
  });
}

export function initThemeToggle() {
  const buttons = document.querySelectorAll('.theme-toggle');
  if (!buttons.length) return;

  const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  buttons.forEach((btn) => btn.setAttribute('aria-pressed', String(current === 'dark')));

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
    });
  });
}
