import { safeUrl } from '../../../assets/js/utils/escapeHtml.js';

const MAX_SIZE = 5 * 1024 * 1024;
const TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export function createProductImagePicker() {
  const input = document.getElementById('productImage');
  const preview = document.getElementById('productImagePreview');
  const filename = document.getElementById('productImageFilename');
  const error = document.getElementById('productImageError');
  const resetButton = document.getElementById('resetProductImage');
  let existingUrl = '';
  let selectedFile = null;
  let objectUrl = null;
  let uploadedUrl = '';
  let validationError = '';
  let generation = 0;
  let ready = Promise.resolve();

  function showError(message = '') {
    validationError = message;
    error.textContent = message;
    error.hidden = !message;
    input.setAttribute('aria-invalid', String(Boolean(message)));
  }

  function display(url) {
    preview.hidden = !url;
    if (url) preview.src = url;
    else preview.removeAttribute('src');
  }

  function clearSelection() {
    generation++;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = null;
    selectedFile = null;
    uploadedUrl = '';
    input.value = '';
    ready = Promise.resolve();
    resetButton.hidden = true;
    filename.textContent = existingUrl ? 'Image actuelle conservée' : 'Aucune image sélectionnée';
    display(existingUrl ? safeUrl(existingUrl, '') : '');
    showError();
  }

  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (!file) return;
    clearSelection();
    if (!/\.(png|jpe?g|webp)$/i.test(file.name) || (file.type && !TYPES.includes(file.type))) {
      showError('Format d’image non pris en charge. Choisissez un fichier PNG, JPG ou WEBP.');
      resetButton.hidden = false;
      return;
    }
    if (file.size > MAX_SIZE) {
      showError('L’image dépasse la taille maximale autorisée de 5 Mo.');
      resetButton.hidden = false;
      return;
    }
    selectedFile = file;
    filename.textContent = file.name;
    resetButton.hidden = false;
    objectUrl = URL.createObjectURL(file);
    const currentGeneration = generation;
    const candidateUrl = objectUrl;
    ready = new Promise(resolve => {
      const probe = new Image();
      probe.onload = () => {
        if (generation === currentGeneration) display(candidateUrl);
        resolve();
      };
      probe.onerror = () => {
        if (generation === currentGeneration) showError('Impossible de lire cette image. Choisissez un fichier image valide.');
        resolve();
      };
      probe.src = candidateUrl;
    });
  });
  resetButton.addEventListener('click', clearSelection);

  return {
    reset(url = '') { existingUrl = url; clearSelection(); },
    setBusy(busy) { input.disabled = busy; resetButton.disabled = busy; },
    async imageUrl(api) {
      await ready;
      if (validationError) throw new Error(validationError);
      if (!selectedFile && !existingUrl) {
        showError('Choisissez une image pour le produit.');
        throw new Error(validationError);
      }
      if (selectedFile && !uploadedUrl) {
        try {
          const result = await api.uploadImage(selectedFile);
          uploadedUrl = result.imageUrl;
        } catch (failure) {
          // Network errors can be retried without selecting the file again.
          error.textContent = failure.message || 'L’import de l’image a échoué. Réessayez.';
          error.hidden = false;
          throw failure;
        }
      }
      // Omit unchanged images from PUT so the database keeps the exact original path.
      return uploadedUrl || undefined;
    },
  };
}
