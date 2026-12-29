/*
  SCRIPT DE PAGE : categories.js (admin)
  ----------------------------------
  CRUD simple (pas de relation a resoudre comme pour les produits).
*/

import api from '../api.js';
import { requireAuth } from '../authGuard.js';
import { openConfirmDialog } from '../confirmDialog.js';
import { showToast } from '../../../../assets/js/modules/toast.js';
import { escapeHtml } from '../../../../assets/js/utils/escapeHtml.js';

let categories = [];
let editingId = null;

function renderRow(category) {
  return `
    <tr>
      <td>${escapeHtml(category.label)}</td>
      <td><code>${escapeHtml(category.slug)}</code></td>
      <td>${category.product_count}</td>
      <td>
        <div class="data-table__actions">
          <button data-edit="${category.id}" aria-label="Modifier"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg></button>
          <button data-delete="${category.id}" class="danger" aria-label="Supprimer"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg></button>
        </div>
      </td>
    </tr>
  `;
}

async function loadCategories() {
  categories = await api.get('/categories');
  document.getElementById('categoriesTableBody').innerHTML = categories.length
    ? categories.map(renderRow).join('')
    : '<tr><td colspan="4" class="empty-state">Aucune catégorie.</td></tr>';
}

function openModal(category = null) {
  editingId = category?.id || null;
  document.getElementById('modalTitle').textContent = category ? 'Modifier la catégorie' : 'Ajouter une catégorie';

  const form = document.getElementById('categoryForm');
  form.reset();
  if (category) {
    form.label.value = category.label;
    form.slug.value = category.slug;
    form.description.value = category.description || '';
    form.icon.value = category.icon || '';
  }

  document.getElementById('categoryModal').classList.add('is-open');
}

function closeModal() {
  document.getElementById('categoryModal').classList.remove('is-open');
  editingId = null;
}

async function handleSubmit(event) {
  event.preventDefault();
  const formData = new FormData(event.target);
  const payload = {
    label: formData.get('label'),
    slug: formData.get('slug'),
    description: formData.get('description'),
    icon: formData.get('icon'),
  };

  try {
    const wasEditing = Boolean(editingId);
    if (editingId) {
      await api.put(`/categories/${editingId}`, payload);
    } else {
      await api.post('/categories', payload);
    }
    closeModal();
    await loadCategories();
    showToast(wasEditing ? 'Catégorie mise à jour.' : 'Catégorie ajoutée.');
  } catch (error) {
    showToast(error.message);
  }
}

function handleDelete(id) {
  const category = categories.find((item) => item.id === id);
  openConfirmDialog({
    title: 'Supprimer la catégorie',
    message: 'Les produits associés doivent être réaffectés avant la suppression.',
    targetLabel: category?.label || '',
    onConfirm: async () => {
      try {
        await api.delete(`/categories/${id}`);
        await loadCategories();
        showToast('Catégorie supprimée.');
      } catch (error) {
        showToast(error.message);
      }
    },
  });
}

function bindEvents() {
  document.getElementById('addCategoryBtn').addEventListener('click', () => openModal());
  document.getElementById('closeModalBtn').addEventListener('click', closeModal);
  document.getElementById('cancelModalBtn').addEventListener('click', closeModal);
  document.getElementById('categoryForm').addEventListener('submit', handleSubmit);

  document.getElementById('categoriesTableBody').addEventListener('click', (event) => {
    const editBtn = event.target.closest('[data-edit]');
    const deleteBtn = event.target.closest('[data-delete]');
    if (editBtn) openModal(categories.find((c) => c.id === Number(editBtn.dataset.edit)));
    if (deleteBtn) handleDelete(Number(deleteBtn.dataset.delete));
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  await requireAuth();

  // bindEvents() est independant du chargement des donnees : un echec
  // de loadCategories() (reseau, erreur serveur...) ne doit pas rendre
  // le bouton "Ajouter une catégorie" inerte.
  bindEvents();

  try {
    await loadCategories();
  } catch (error) {
    document.getElementById('categoriesTableBody').innerHTML =
      `<tr><td colspan="4" class="empty-state">Erreur de chargement : ${escapeHtml(error.message)}</td></tr>`;
  }
});
