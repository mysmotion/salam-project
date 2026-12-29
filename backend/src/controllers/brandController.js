/*
  CONTROLLER : brandController.js
  ----------------------------------
  Meme principe que categoryController.js, applique aux marques.
*/

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const brandModel = require('../models/brandModel');
const logAction = require('../utils/auditLog');

const getBrands = asyncHandler(async (req, res) => {
  const brands = await brandModel.findAll();
  res.json({ success: true, data: brands });
});

const getBrandBySlug = asyncHandler(async (req, res) => {
  const brand = await brandModel.findBySlug(req.params.slug);
  if (!brand) throw new ApiError(404, 'Marque introuvable.');
  res.json({ success: true, data: brand });
});

const createBrand = asyncHandler(async (req, res) => {
  const brand = await brandModel.create(req.body);
  await logAction(req, {
    action: 'brand.create',
    entityType: 'brand',
    entityId: brand.id,
    details: { name: brand.name },
  });
  res.status(201).json({ success: true, data: brand });
});

const updateBrand = asyncHandler(async (req, res) => {
  const existing = await brandModel.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Marque introuvable.');

  const brand = await brandModel.update(req.params.id, req.body);
  await logAction(req, {
    action: 'brand.update',
    entityType: 'brand',
    entityId: brand.id,
    details: { name: brand.name },
  });
  res.json({ success: true, data: brand });
});

const deleteBrand = asyncHandler(async (req, res) => {
  const existing = await brandModel.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Marque introuvable.');

  try {
    await brandModel.remove(req.params.id);
  } catch (error) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2' || error.code === 'ER_ROW_IS_REFERENCED') {
      throw new ApiError(409, 'Impossible de supprimer cette marque : des produits y sont encore associés.');
    }
    throw error;
  }

  await logAction(req, {
    action: 'brand.delete',
    entityType: 'brand',
    entityId: existing.id,
    details: { name: existing.name },
  });

  res.json({ success: true, message: 'Marque supprimée.' });
});

module.exports = { getBrands, getBrandBySlug, createBrand, updateBrand, deleteBrand };
