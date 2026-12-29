import { showToast } from '../../../assets/js/modules/toast.js';
/*
  MODULE : confirmDialog.js
  ----------------------------------
  Boite de confirmation generique reutilisee partout ou une action est
  destructive ou difficile a annuler (suppression, archivage). Injectee
  une seule fois dans le DOM et reconfiguree a chaque appel de
  openConfirmDialog(), plutot que de dupliquer un <div class="modal">
  dans chaque page HTML (voir aussi messageComposer.js, meme logique).

  reasonOptions (optionnel) affiche un <select> "Raison" avant de
  confirmer — utile pour tracer POURQUOI une commande/un message a ete
  supprime (voir cahier des charges : "Reason for deletion dropdown").
*/

let overlay = null;

function ensureDialog() {
  if (overlay) return overlay;

  overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'confirmDialogOverlay';
  overlay.innerHTML = `
    <div class="modal confirm-dialog" style="max-width: 440px;">
      <div class="modal__header">
        <h3 id="confirmDialogTitle">Confirmer</h3>
        <button type="button" class="modal__close" id="confirmDialogClose">✕</button>
      </div>
      <p id="confirmDialogMessage"></p>
      <p class="confirm-dialog__target" id="confirmDialogTarget"></p>
      <select id="confirmDialogReason" hidden></select>
      <textarea id="confirmDialogCustomReason" placeholder="Précisez la raison..." rows="2" hidden></textarea>
      <div class="modal__actions">
        <button type="button" class="btn btn--ghost" id="confirmDialogCancel">Annuler</button>
        <button type="button" class="btn btn--primary" id="confirmDialogConfirm" style="background-color: var(--color-danger); border-color: var(--color-danger);">Confirmer</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  overlay.querySelector('#confirmDialogClose').addEventListener('click', closeConfirmDialog);
  overlay.querySelector('#confirmDialogCancel').addEventListener('click', closeConfirmDialog);
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closeConfirmDialog();
  });

  return overlay;
}

function closeConfirmDialog() {
  overlay?.classList.remove('is-open');
}

export function openConfirmDialog({ title = 'Confirmer', message, targetLabel, reasonOptions, onConfirm, confirmLabel, cancelLabel = 'Annuler', destructive }) {
  const dialog = ensureDialog();

  dialog.querySelector('#confirmDialogTitle').textContent = title;
  const deleting = destructive ?? /^supprimer/i.test(title);
  const confirmationLabel = confirmLabel || (deleting ? 'Supprimer' : 'Confirmer');
  dialog.querySelector('#confirmDialogMessage').textContent = (message || '') + (deleting ? ' Cette action est irréversible.' : '');
  const targetEl = dialog.querySelector('#confirmDialogTarget');
  targetEl.textContent = targetLabel || '';
  targetEl.hidden = !targetLabel;

  const reasonSelect = dialog.querySelector('#confirmDialogReason');
  const customReasonInput = dialog.querySelector('#confirmDialogCustomReason');
  reasonSelect.hidden = !reasonOptions;
  customReasonInput.hidden = true;

  if (reasonOptions) {
    reasonSelect.innerHTML = reasonOptions.map((opt) => `<option value="${opt}">${opt}</option>`).join('') + '<option value="__autre__">Autre (préciser)</option>';
    reasonSelect.onchange = () => {
      customReasonInput.hidden = reasonSelect.value !== '__autre__';
    };
    reasonSelect.value = reasonOptions[0];
    customReasonInput.hidden = true;
  }

  const confirmBtn = dialog.querySelector('#confirmDialogConfirm');
  const freshBtn = confirmBtn.cloneNode(true); // Retire les anciens listeners d'un appel precedent.
  confirmBtn.replaceWith(freshBtn);
  freshBtn.textContent = confirmationLabel;
  freshBtn.style.backgroundColor = deleting ? 'var(--color-danger)' : '';
  freshBtn.style.borderColor = deleting ? 'var(--color-danger)' : '';
  const cancelBtn = dialog.querySelector('#confirmDialogCancel');
  cancelBtn.hidden = !cancelLabel;
  cancelBtn.textContent = cancelLabel || '';

  freshBtn.addEventListener('click', async () => {
    const reason = reasonOptions
      ? (reasonSelect.value === '__autre__' ? customReasonInput.value.trim() : reasonSelect.value)
      : undefined;

    freshBtn.disabled = true;
    freshBtn.textContent = 'Confirmation...';
    try {
      await onConfirm(reason);
      closeConfirmDialog();
    } catch (error) {
      showToast(error.message);
    } finally {
      freshBtn.disabled = false;
      freshBtn.textContent = confirmationLabel;
    }
  });

  dialog.classList.add('is-open');
}
