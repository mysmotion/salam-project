/*
  SCRIPT DE PAGE : messages.js (admin)
  ----------------------------------
  Messages recus via le formulaire de contact public (recherche/filtres,
  changement de statut, suppression douce avec motif). "Répondre" ouvre
  un lien mailto: pre-rempli plutot que le systeme de messagerie interne
  (customer_messages) : un contact du formulaire public n'est pas
  forcement un client existant en base (pas de compte, pas de commande),
  donc on ne peut pas toujours le relier a une fiche client.
*/

import api from '../api.js';
import { requireAuth } from '../authGuard.js';
import { showToast } from '../../../../assets/js/modules/toast.js';
import { openConfirmDialog } from '../confirmDialog.js';
import { escapeHtml } from '../../../../assets/js/utils/escapeHtml.js';

const STATUS_OPTIONS = ['nouveau', 'lu', 'traite'];
const STATUS_LABELS = { nouveau: 'Nouveau', lu: 'Lu', traite: 'Traité' };
const DELETE_REASONS = ['Spam', 'Doublon', 'Résolu / plus nécessaire', 'Erreur de saisie'];

let messagesCache = [];

function openMessageDialog(message) {
  let overlay = document.getElementById('messageViewModal');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'messageViewModal';
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <section class="modal message-view" role="dialog" aria-modal="true" aria-labelledby="messageViewSubject">
        <div class="modal__header">
          <h3 id="messageViewSubject"></h3>
          <button type="button" class="modal__close" aria-label="Fermer">×</button>
        </div>
        <p class="message-view__sender" id="messageViewSender"></p>
        <p class="message-view__date" id="messageViewDate"></p>
        <div class="message-view__body" id="messageViewBody"></div>
      </section>`;
    document.body.appendChild(overlay);
    const close = () => overlay.classList.remove('is-open');
    overlay.querySelector('.modal__close').addEventListener('click', close);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
  }

  overlay.querySelector('#messageViewSubject').textContent = message.sujet;
  overlay.querySelector('#messageViewSender').textContent = `${message.nom} · ${message.email}`;
  overlay.querySelector('#messageViewDate').textContent = new Date(message.created_at).toLocaleString('fr-FR');
  overlay.querySelector('#messageViewBody').textContent = message.message;
  overlay.classList.add('is-open');
  overlay.querySelector('.modal__close').focus();
}

function renderRow(message) {
  const isArchived = Boolean(message.archived_at);
  const options = STATUS_OPTIONS.map(
    (status) => `<option value="${status}" ${status === message.status ? 'selected' : ''}>${STATUS_LABELS[status]}</option>`
  ).join('');

  return `
    <tr class="${isArchived ? 'is-archived' : ''}">
      <td>${escapeHtml(message.nom)}<br /><span style="color:var(--color-text-secondary); font-size:0.8rem;">${escapeHtml(message.email)}</span></td>
      <td>${escapeHtml(message.sujet)}</td>
      <td style="max-width:320px;">${escapeHtml(message.message)}</td>
      <td>${new Date(message.created_at).toLocaleDateString('fr-FR')}</td>
      <td><select data-status-for="${message.id}" ${isArchived ? 'disabled' : ''}>${options}</select></td>
      <td class="data-table__actions">
        <button data-view="${message.id}" title="Ouvrir le message" aria-label="Ouvrir le message">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
        </button>
        <button data-reply="${message.id}" title="Répondre par email">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 6l10 7 10-7"/></svg>
        </button>
        ${isArchived
          ? `<button data-restore="${message.id}" title="Restaurer"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg></button>`
          : `<button data-archive="${message.id}" title="Archiver (suppression douce)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 8v13H3V8"/><path d="M1 3h22v5H1z"/><path d="M10 12h4"/></svg></button>`}
        <button data-delete="${message.id}" class="danger" title="Supprimer définitivement">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg>
        </button>
      </td>
    </tr>
  `;
}

function buildQuery() {
  const params = new URLSearchParams();
  const search = document.getElementById('messageSearch').value.trim();
  const status = document.getElementById('messageStatusFilter').value;
  const dateFrom = document.getElementById('messageDateFrom').value;
  const dateTo = document.getElementById('messageDateTo').value;
  const showArchived = document.getElementById('messageShowArchived').checked;

  if (search) params.set('recherche', search);
  if (status) params.set('statut', status);
  if (dateFrom) params.set('dateDebut', dateFrom);
  if (dateTo) params.set('dateFin', dateTo);
  if (showArchived) params.set('archivees', 'true');

  return params.toString();
}

async function loadMessages() {
  const messages = await api.get(`/contact?${buildQuery()}`);
  messagesCache = messages;
  document.getElementById('messagesTableBody').innerHTML = messages.length
    ? messages.map(renderRow).join('')
    : '<tr><td colspan="6" class="empty-state">Aucun message ne correspond à ces filtres.</td></tr>';
}

document.addEventListener('DOMContentLoaded', async () => {
  await requireAuth();

  ['messageStatusFilter', 'messageDateFrom', 'messageDateTo', 'messageShowArchived'].forEach((id) => {
    document.getElementById(id).addEventListener('change', loadMessages);
  });

  let searchTimer;
  document.getElementById('messageSearch').addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadMessages, 350);
  });

  document.getElementById('messagesTableBody').addEventListener('change', async (event) => {
    const select = event.target.closest('[data-status-for]');
    if (!select) return;
    await api.put(`/contact/${select.dataset.statusFor}/status`, { status: select.value });
    showToast('Statut mis à jour.');
  });

  document.getElementById('messagesTableBody').addEventListener('click', (event) => {
    const viewBtn = event.target.closest('[data-view]');
    if (viewBtn) {
      const message = messagesCache.find((item) => item.id === Number(viewBtn.dataset.view));
      if (!message) return;
      openMessageDialog(message);
      if (message.status === 'nouveau') {
        api.put(`/contact/${message.id}/status`, { status: 'lu' })
          .then(() => {
            message.status = 'lu';
            return loadMessages();
          })
          .catch((error) => showToast(error.message));
      }
      return;
    }

    const replyBtn = event.target.closest('[data-reply]');
    if (replyBtn) {
      const message = messagesCache.find((m) => m.id === Number(replyBtn.dataset.reply));
      if (!message) return;
      const subject = encodeURIComponent(`Re: ${message.sujet}`);
      const body = encodeURIComponent(`Bonjour ${message.nom},\n\n\n\n---\nVotre message original :\n"${message.message}"`);
      window.location.href = `mailto:${message.email}?subject=${subject}&body=${body}`;
      return;
    }

    const restoreBtn = event.target.closest('[data-restore]');
    if (restoreBtn) {
      return api.put(`/contact/${restoreBtn.dataset.restore}/restore`, {}).then(() => {
        showToast('Message restauré.');
        loadMessages();
      });
    }

    const archiveBtn = event.target.closest('[data-archive]');
    if (archiveBtn) {
      const message = messagesCache.find((m) => m.id === Number(archiveBtn.dataset.archive));
      return openConfirmDialog({
        title: 'Archiver ce message ?',
        message: 'Le message disparaît des listes actives mais reste consultable et peut être restauré.',
        targetLabel: `${message?.nom} — ${message?.sujet}`,
        reasonOptions: DELETE_REASONS,
        onConfirm: async (reason) => {
          await api.put(`/contact/${archiveBtn.dataset.archive}/archive`, { reason });
          showToast('Message archivé.');
          await loadMessages();
        },
      });
    }

    const deleteBtn = event.target.closest('[data-delete]');
    if (deleteBtn) {
      const message = messagesCache.find((m) => m.id === Number(deleteBtn.dataset.delete));
      return openConfirmDialog({
        title: 'Supprimer définitivement ce message ?',
        message: 'Cette action est irréversible (contrairement à "Archiver"). Le message sera effacé de la base de données.',
        targetLabel: `${message?.nom} — ${message?.sujet}`,
        onConfirm: async () => {
          await api.delete(`/contact/${deleteBtn.dataset.delete}`);
          showToast('Message supprimé.');
          await loadMessages();
        },
      });
    }
  });

  try {
    await loadMessages();
  } catch (error) {
    document.getElementById('messagesTableBody').innerHTML =
      `<tr><td colspan="6" class="empty-state">Erreur de chargement : ${escapeHtml(error.message)}</td></tr>`;
  }
});
