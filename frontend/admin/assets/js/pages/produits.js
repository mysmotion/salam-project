/*
  SCRIPT DE PAGE : produits.js (admin)
  ----------------------------------
  CRUD complet sur le catalogue : liste, creation, edition, suppression.
  Le formulaire (dans une modale reutilisee pour creer ET modifier)
  est rempli dynamiquement avec les categories/marques existantes, afin
  que l'admin ne puisse choisir qu'une categorie/marque qui existe
  reellement en base (coherent avec les cles etrangeres du schema SQL).
*/

import api from '../api.js';
import { requireAuth } from '../authGuard.js';
import { openConfirmDialog } from '../confirmDialog.js';
import { showToast } from '../../../../assets/js/modules/toast.js';
import { escapeHtml, safeUrl } from '../../../../assets/js/utils/escapeHtml.js';
import { createProductImagePicker } from '../productImagePicker.js';

let categories = [];
let brands = [];
let products = [];
let editingProductId = null;
let imagePicker;
let savingProduct = false;

function formatPrice(value) {
  return `${Number(value).toLocaleString('fr-FR')} DH`;
}

function renderOptions(list, labelKey) {
  return list.map((item) => `<option value="${item.id}">${item[labelKey]}</option>`).join('');
}

async function loadReferenceData() {
  [categories, brands] = await Promise.all([api.get('/categories'), api.get('/brands')]);
  document.getElementById('productCategory').innerHTML = renderOptions(categories, 'label');
  document.getElementById('productBrand').innerHTML = renderOptions(brands, 'name');
}

function renderRow(product) {
  const imageUrl = safeUrl(product.image_url, '../assets/images/product-placeholder.svg');
  return `
    <tr>
      <td><img class="data-table__thumb" src="${imageUrl}" alt="${escapeHtml(product.name)}" /></td>
      <td>${escapeHtml(product.name)}</td>
      <td>${escapeHtml(product.category_label)}</td>
      <td>${escapeHtml(product.brand_name)}</td>
      <td>${formatPrice(product.price)}</td>
      <td>${product.stock}</td>
      <td><span class="badge ${product.stock > 0 ? 'badge--green' : 'badge--red'}">${product.stock > 0 ? 'En stock' : 'Rupture'}</span></td>
      <td>
        <div class="data-table__actions">
          <a href="../pages/produit.html?id=${product.id}" target="_blank" rel="noopener" aria-label="Voir le produit" title="Voir sur le site">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          </a>
          <button data-edit="${product.id}" aria-label="Modifier">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>
          </button>
          <button data-delete="${product.id}" class="danger" aria-label="Supprimer">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg>
          </button>
        </div>
      </td>
    </tr>
  `;
}

async function loadProducts() {
  const result = await api.get('/products?taille=200');
  products = result.items;
  renderTable(products);
}

function renderTable(list) {
  const tbody = document.getElementById('productsTableBody');
  tbody.innerHTML = list.length
    ? list.map(renderRow).join('')
    : '<tr><td colspan="8" class="empty-state">Aucun produit trouvé.</td></tr>';
}

function openModal(product = null) {
  editingProductId = product?.id || null;
  document.getElementById('modalTitle').textContent = product ? 'Modifier le produit' : 'Ajouter un produit';

  const form = document.getElementById('productForm');
  form.reset();
  imagePicker.reset(product?.image_url || '');
  document.getElementById('saveProductBtn').textContent = product ? 'Enregistrer les modifications' : 'Ajouter le produit';

  if (product) {
    form.name.value = product.name;
    form.categoryId.value = product.category_id;
    form.brandId.value = product.brand_id;
    form.price.value = product.price;
    form.discountPercent.value = product.discount_percent;
    form.stock.value = product.stock;
    form.shortDescription.value = product.short_description || '';
    form.description.value = product.description || '';
    form.specifications.value = JSON.stringify(product.specifications || {}, null, 2);
    form.isNew.checked = Boolean(product.is_new);
    form.isFeatured.checked = Boolean(product.is_featured);
  } else {
    form.specifications.value = '{\n  "Garantie": "2 ans"\n}';
  }

  document.getElementById('productModal').classList.add('is-open');
}

function closeModal() {
  if (savingProduct) return;
  document.getElementById('productModal').classList.remove('is-open');
  imagePicker.reset();
  editingProductId = null;
}

async function handleSubmit(event) {
  event.preventDefault();
  if (savingProduct) return;
  const form = event.target;
  const formData = new FormData(form);

  let specifications;
  try {
    specifications = JSON.parse(formData.get('specifications') || '{}');
  } catch (error) {
    showToast('Les spécifications doivent être un JSON valide, ex. {"Capacité": "450 L"}.');
    return;
  }

  const payload = {
    name: formData.get('name'),
    categoryId: Number(formData.get('categoryId')),
    brandId: Number(formData.get('brandId')),
    price: Number(formData.get('price')),
    discountPercent: Number(formData.get('discountPercent') || 0),
    stock: Number(formData.get('stock')),
    shortDescription: formData.get('shortDescription'),
    description: formData.get('description'),
    specifications,
    isNew: formData.get('isNew') === 'on',
    isFeatured: formData.get('isFeatured') === 'on',
  };

  try {
    savingProduct = true;
    imagePicker.setBusy(true);
    document.getElementById('saveProductBtn').disabled = true;
    document.getElementById('saveProductBtn').textContent = 'Enregistrement…';
    document.getElementById('cancelModalBtn').disabled = true;
    document.getElementById('closeModalBtn').disabled = true;
    payload.imageUrl = await imagePicker.imageUrl(api);
    const wasEditing = Boolean(editingProductId);
    if (editingProductId) {
      await api.put(`/products/${editingProductId}`, payload);
    } else {
      await api.post('/products', payload);
    }
    savingProduct = false;
    closeModal();
    await loadProducts();
    showToast(wasEditing ? 'Produit mis à jour.' : 'Produit ajouté au catalogue.');
  } catch (error) {
    showToast(error.message);
  } finally {
    savingProduct = false;
    imagePicker.setBusy(false);
    document.getElementById('saveProductBtn').disabled = false;
    document.getElementById('saveProductBtn').textContent = editingProductId ? 'Enregistrer les modifications' : 'Ajouter le produit';
    document.getElementById('cancelModalBtn').disabled = false;
    document.getElementById('closeModalBtn').disabled = false;
  }
}

function handleDelete(id) {
  const product = products.find((item) => item.id === id);
  openConfirmDialog({
    title: 'Supprimer le produit',
    message: 'Cette suppression est définitive et retire le produit du catalogue.',
    targetLabel: product?.name || '',
    onConfirm: async () => {
      try {
        await api.delete(`/products/${id}`);
        await loadProducts();
        showToast('Produit supprimé.');
      } catch (error) {
        showToast(error.message);
      }
    },
  });
}

function bindEvents() {
  imagePicker = createProductImagePicker();
  document.getElementById('addProductBtn').addEventListener('click', () => openModal());
  document.getElementById('closeModalBtn').addEventListener('click', closeModal);
  document.getElementById('cancelModalBtn').addEventListener('click', closeModal);
  document.getElementById('productForm').addEventListener('submit', handleSubmit);

  document.getElementById('productsTableBody').addEventListener('click', (event) => {
    const editBtn = event.target.closest('[data-edit]');
    const deleteBtn = event.target.closest('[data-delete]');

    if (editBtn) {
      const product = products.find((p) => p.id === Number(editBtn.dataset.edit));
      openModal(product);
    }
    if (deleteBtn) {
      handleDelete(Number(deleteBtn.dataset.delete));
    }
  });

  document.getElementById('productSearch').addEventListener('input', (event) => {
    const term = event.target.value.trim().toLocaleLowerCase('fr');
    renderTable(products.filter((product) =>
      [product.name, product.category_label, product.brand_name]
        .some((value) => String(value || '').toLocaleLowerCase('fr').includes(term))
    ));
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  await requireAuth();

  // bindEvents() est attache EN PREMIER, independamment du chargement
  // des donnees : si loadReferenceData()/loadProducts() echoue (reseau,
  // erreur serveur...), les boutons (dont "Ajouter un produit") restent
  // fonctionnels au lieu de rester silencieusement inertes.
  bindEvents();

  try {
    await loadReferenceData();
    await loadProducts();
  } catch (error) {
    document.getElementById('productsTableBody').innerHTML =
      `<tr><td colspan="8" class="empty-state">Erreur de chargement : ${error.message}</td></tr>`;
  }
});
