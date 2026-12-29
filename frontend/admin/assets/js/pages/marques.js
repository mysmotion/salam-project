/*
  SCRIPT DE PAGE : marques.js (admin)
  ----------------------------------
  CRUD des marques, meme principe que categories.js.
*/

import api from '../api.js';
import { requireAuth } from '../authGuard.js';
import { openConfirmDialog } from '../confirmDialog.js';
import { showToast } from '../../../../assets/js/modules/toast.js';
import { escapeHtml } from '../../../../assets/js/utils/escapeHtml.js';

let brands = [];
let editingId = null;

function renderRow(brand) {
  return `
    <tr>
      <td>${escapeHtml(brand.name)}</td>
      <td><code>${escapeHtml(brand.slug)}</code></td>
      <td>${brand.product_count}</td>
      <td>
        <div class="data-table__actions">
          <button data-edit="${brand.id}" aria-label="Modifier"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg></button>
          <button data-delete="${brand.id}" class="danger" aria-label="Supprimer"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg></button>
        </div>
      </td>
    </tr>
  `;
}

async function loadBrands() {
  brands = await api.get('/brands');
  document.getElementById('brandsTableBody').innerHTML = brands.length
    ? brands.map(renderRow).join('')
    : '<tr><td colspan="4" class="empty-state">Aucune marque.</td></tr>';
}

function openModal(brand = null) {
  editingId = brand?.id || null;
  document.getElementById('modalTitle').textContent = brand ? 'Modifier la marque' : 'Ajouter une marque';

  const form = document.getElementById('brandForm');
  form.reset();
  if (brand) {
    form.name.value = brand.name;
    form.slug.value = brand.slug;
    form.description.value = brand.description || '';
  }

  document.getElementById('brandModal').classList.add('is-open');
}

function closeModal() {
  document.getElementById('brandModal').classList.remove('is-open');
  editingId = null;
}

async function handleSubmit(event) {
  event.preventDefault();
  const formData = new FormData(event.target);
  const payload = {
    name: formData.get('name'),
    slug: formData.get('slug'),
    description: formData.get('description'),
  };

  try {
    const wasEditing = Boolean(editingId);
    if (editingId) {
      await api.put(`/brands/${editingId}`, payload);
    } else {
      await api.post('/brands', payload);
    }
    closeModal();
    await loadBrands();
    showToast(wasEditing ? 'Marque mise à jour.' : 'Marque ajoutée.');
  } catch (error) {
    showToast(error.message);
  }
}

function handleDelete(id) {
  const brand = brands.find((item) => item.id === id);
  openConfirmDialog({
    title: 'Supprimer la marque',
    message: 'Les produits associés doivent être réaffectés avant la suppression.',
    targetLabel: brand?.name || '',
    onConfirm: async () => {
      try {
        await api.delete(`/brands/${id}`);
        await loadBrands();
        showToast('Marque supprimée.');
      } catch (error) {
        showToast(error.message);
      }
    },
  });
}

function bindEvents() {
  document.getElementById('addBrandBtn').addEventListener('click', () => openModal());
  document.getElementById('closeModalBtn').addEventListener('click', closeModal);
  document.getElementById('cancelModalBtn').addEventListener('click', closeModal);
  document.getElementById('brandForm').addEventListener('submit', handleSubmit);

  document.getElementById('brandsTableBody').addEventListener('click', (event) => {
    const editBtn = event.target.closest('[data-edit]');
    const deleteBtn = event.target.closest('[data-delete]');
    if (editBtn) openModal(brands.find((b) => b.id === Number(editBtn.dataset.edit)));
    if (deleteBtn) handleDelete(Number(deleteBtn.dataset.delete));
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  await requireAuth();

  // bindEvents() est independant du chargement des donnees : un echec
  // de loadBrands() ne doit pas rendre le bouton "Ajouter une marque" inerte.
  bindEvents();

  try {
    await loadBrands();
  } catch (error) {
    document.getElementById('brandsTableBody').innerHTML =
      `<tr><td colspan="4" class="empty-state">Erreur de chargement : ${escapeHtml(error.message)}</td></tr>`;
  }
});
