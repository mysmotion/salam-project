import { escapeHtml } from './escapeHtml.js';

export function loadingState(label = 'Chargement en cours…') {
  return `<div class="loading-state" role="status" aria-live="polite">${escapeHtml(label)}</div>`;
}

export function errorState(message) {
  return `
    <div class="fetch-error" role="alert">
      <p>${escapeHtml(message)}</p>
      <div class="state-actions">
        <button type="button" class="btn btn--secondary" data-retry-page>Réessayer</button>
      </div>
    </div>
  `;
}

export function bindPageRetry(container = document) {
  container.querySelectorAll('[data-retry-page]').forEach((button) => {
    button.addEventListener('click', () => window.location.reload());
  });
}
