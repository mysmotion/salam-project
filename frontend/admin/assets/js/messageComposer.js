import { trashIcon, confirmDelete } from './deleteControl.js';
/*
  MODULE : messageComposer.js
  ----------------------------------
  Fenetre de redaction de message admin -> client, partagee par les
  pages Commandes, Messages et Fiche client (voir aussi confirmDialog.js
  pour le meme principe d'injection unique dans le DOM).

  Flux : choisir un modele (optionnel, pre-remplit sujet/corps) ->
  rediger -> "Envoyer" declenche une boite de confirmation recapitulant
  le sujet et le destinataire (repond aux exigences "Preview before
  sending" / "Confirmation before sending" du cahier des charges) ->
  a la confirmation, POST /api/customer-messages puis toast de succes.

  NOTE : il n'y a pas de piece jointe reelle (pas de stockage fichier
  configure pour ce projet) — le champ "piece jointe" enregistre juste
  un NOM de fichier a titre indicatif/historique.
*/

import api from './api.js';
import { showToast } from '../../../assets/js/modules/toast.js';
import { openConfirmDialog } from './confirmDialog.js';

let overlay = null;
let templatesCache = null;

async function loadTemplates() {
  if (templatesCache) return templatesCache;
  templatesCache = await api.get('/customer-messages/templates');
  return templatesCache;
}

function ensureComposer() {
  if (overlay) return overlay;

  overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'messageComposerOverlay';
  overlay.innerHTML = `
    <div class="modal" style="max-width: 560px;">
      <div class="modal__header">
        <h3>Envoyer un message au client</h3>
        <button type="button" class="modal__close" id="composerClose">✕</button>
      </div>
      <p id="composerRecipient" style="font-size: 0.85rem; color: var(--color-text-secondary); margin-bottom: var(--space-4);"></p>
      <p>Boîte de réception interne Salam Vision. Aucun email ni SMS n'est envoyé. Un dossier invité ne dispose pas encore d'un accès client.</p>
      <form id="composerForm">
        <div class="form-grid">
          <div class="form-field form-field--full">
            <label for="composerTemplate">Modèle (optionnel)</label>
            <select id="composerTemplate"><option value="">— Aucun —</option></select>
          </div>
          <div class="form-field form-field--full">
            <label for="composerSubject">Sujet</label>
            <input type="text" id="composerSubject" required />
          </div>
          <div class="form-field form-field--full">
            <label for="composerBody">Message</label>
            <textarea id="composerBody" rows="6" required></textarea>
          </div>
          <div class="form-field form-field--full">
            <label for="composerAttachment">Pièce jointe (nom du fichier, optionnel)</label>
            <input type="text" id="composerAttachment" placeholder="ex: facture-SV-123.pdf" />
          </div>
          <div class="form-field form-field--full">
            <label class="filter-checkbox" style="font-weight:600; color:var(--color-text);">
              <input type="checkbox" id="composerSaveTemplate" /> Enregistrer ce message comme modèle réutilisable
            </label>
          </div>
          <div class="form-field form-field--full" id="composerTemplateNameWrap" hidden>
            <label for="composerTemplateName">Nom du modèle</label>
            <input type="text" id="composerTemplateName" />
          </div>
        </div>
        <div class="modal__actions">
          <button type="button" class="btn btn--ghost" id="composerCancel">Annuler</button>
          <button type="submit" class="btn btn--primary">Envoyer</button>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(overlay);

  const close = () => overlay.classList.remove('is-open');
  overlay.querySelector('#composerClose').addEventListener('click', close);
  overlay.querySelector('#composerCancel').addEventListener('click', close);
  overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });

  overlay.querySelector('#composerSaveTemplate').addEventListener('change', (event) => {
    overlay.querySelector('#composerTemplateNameWrap').hidden = !event.target.checked;
  });

  overlay.querySelector('#composerTemplate').addEventListener('change', (event) => {
    const template = templatesCache?.find((t) => String(t.id) === event.target.value);
    if (template) {
      overlay.querySelector('#composerSubject').value = template.subject;
      overlay.querySelector('#composerBody').value = template.body;
    }
  });

  return overlay;
}

export async function openMessageComposer({ customerId, customerName, orderId, orderNumber, onSent }) {
  const dialog = ensureComposer();
  const form = dialog.querySelector('#composerForm');
  form.reset();
  dialog.querySelector('#composerTemplateNameWrap').hidden = true;

  dialog.querySelector('#composerRecipient').textContent = orderNumber
    ? `Destinataire : ${customerName} — au sujet de la commande ${orderNumber}`
    : `Destinataire : ${customerName}`;

  const templateSelect = dialog.querySelector('#composerTemplate');
  const templates = await loadTemplates();
  templateSelect.innerHTML = '<option value="">— Aucun —</option>' +
    templates.map((t) => `<option value="${t.id}">${t.name}</option>`).join('');

  const freshForm = form.cloneNode(true);
  form.replaceWith(freshForm);
  // Le clonage perd les listeners inline ajoutes dans ensureComposer() sur
  // les enfants du formulaire (template/checkbox) : on les rebranche ici.
  freshForm.querySelector('#composerSaveTemplate').addEventListener('change', (event) => {
    dialog.querySelector('#composerTemplateNameWrap').hidden = !event.target.checked;
  });
  freshForm.querySelector('#composerTemplate').addEventListener('change', (event) => {
    const template = templates.find((t) => String(t.id) === event.target.value);
    if (template) {
      freshForm.querySelector('#composerSubject').value = template.subject;
      freshForm.querySelector('#composerBody').value = template.body;
    }
  });

  freshForm.querySelector('#composerDeleteTemplate')?.remove();
  const removeTemplate = document.createElement('button');
  removeTemplate.id = 'composerDeleteTemplate';
  removeTemplate.type = 'button'; removeTemplate.className = 'danger';
  removeTemplate.setAttribute('aria-label', 'Supprimer le modèle sélectionné');
  removeTemplate.innerHTML = trashIcon;
  const select = freshForm.querySelector('#composerTemplate');
  select.after(removeTemplate); removeTemplate.disabled = !select.value;
  select.addEventListener('change', () => { removeTemplate.disabled = !select.value; });
  removeTemplate.onclick = () => {
    const template = templates.find(t => String(t.id) === select.value); if (!template) return;
    confirmDelete('/customer-messages/templates/' + template.id, template.name, async () => {
      templatesCache = null;
      select.querySelector('option[value="' + template.id + '"]').remove();
      select.value = ''; removeTemplate.disabled = true;
    });
  };
  freshForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const subject = freshForm.querySelector('#composerSubject').value.trim();
    const body = freshForm.querySelector('#composerBody').value.trim();
    const attachmentName = freshForm.querySelector('#composerAttachment').value.trim();
    const saveAsTemplate = freshForm.querySelector('#composerSaveTemplate').checked;
    const templateName = freshForm.querySelector('#composerTemplateName').value.trim();

    openConfirmDialog({
      title: 'Confirmer l\'envoi',
      message: `Envoyer ce message à ${customerName} ?`,
      targetLabel: `Sujet : "${subject}"`,
      onConfirm: async () => {
        await api.post('/customer-messages', { customerId, orderId, subject, body, attachmentName: attachmentName || undefined });

        if (saveAsTemplate && templateName) {
          await api.post('/customer-messages/templates', { name: templateName, subject, body });
          templatesCache = null; // Force un rechargement au prochain envoi.
        }

        showToast('Message envoyé au client.');
        dialog.classList.remove('is-open');
        onSent?.();
      },
    });
  });

  dialog.classList.add('is-open');
}
