/*
  CONTROLLER : categoryController.js
  ----------------------------------
  Un controller recoit la requete HTTP (req), appelle le modele pour
  parler a la base de donnees, puis renvoie une reponse JSON (res).
  Il ne contient JAMAIS de SQL directement : c'est le role du modele.
*/

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const categoryModel = require('../models/categoryModel');
const logAction = require('../utils/auditLog');

const getCategories = asyncHandler(async (req, res) => {
  const categories = await categoryModel.findAll();
  res.json({ success: true, data: categories });
});

const getCategoryBySlug = asyncHandler(async (req, res) => {
  const category = await categoryModel.findBySlug(req.params.slug);
  if (!category) throw new ApiError(404, 'Catégorie introuvable.');
  res.json({ success: true, data: category });
});

const createCategory = asyncHandler(async (req, res) => {
  const category = await categoryModel.create(req.body);
  await logAction(req, {
    action: 'category.create',
    entityType: 'category',
    entityId: category.id,
    details: { label: category.label },
  });
  res.status(201).json({ success: true, data: category });
});

const updateCategory = asyncHandler(async (req, res) => {
  const existing = await categoryModel.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Catégorie introuvable.');

  const category = await categoryModel.update(req.params.id, req.body);
  await logAction(req, {
    action: 'category.update',
    entityType: 'category',
    entityId: category.id,
    details: { label: category.label },
  });
  res.json({ success: true, data: category });
});

const deleteCategory = asyncHandler(async (req, res) => {
  const existing = await categoryModel.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Catégorie introuvable.');

  try {
    await categoryModel.remove(req.params.id);
  } catch (error) {
    // Code MySQL/MariaDB renvoyé quand une cle etrangere (ici products.category_id)
    // empeche la suppression : on le transforme en message clair plutot que de
    // laisser remonter l'erreur SQL brute au client.
    if (error.code === 'ER_ROW_IS_REFERENCED_2' || error.code === 'ER_ROW_IS_REFERENCED') {
      throw new ApiError(409, 'Impossible de supprimer cette catégorie : des produits y sont encore associés.');
    }
    throw error;
  }

  await logAction(req, {
    action: 'category.delete',
    entityType: 'category',
    entityId: existing.id,
    details: { label: existing.label },
  });

  res.json({ success: true, message: 'Catégorie supprimée.' });
});

module.exports = { getCategories, getCategoryBySlug, createCategory, updateCategory, deleteCategory };
