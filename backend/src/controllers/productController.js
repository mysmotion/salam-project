/*
  CONTROLLER : productController.js
  ----------------------------------
  Le controller le plus riche de l'API : liste filtree/triee/paginee
  (equivalent serveur du catalogue Phase 3), fiche produit + produits
  similaires (Phase 4), et CRUD complet pour le dashboard admin
  (Phase 10).
*/

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const productModel = require('../models/productModel');
const categoryModel = require('../models/categoryModel');
const brandModel = require('../models/brandModel');
const slugify = require('../utils/slugify');
const logAction = require('../utils/auditLog');

const getProducts = asyncHandler(async (req, res) => {
  const { categorie, marque, recherche, prixMin, prixMax, enStock, tri, page, taille } = req.query;

  const result = await productModel.findAll({
    category: categorie,
    brand: marque,
    search: recherche,
    minPrice: prixMin ? Number(prixMin) : null,
    maxPrice: prixMax ? Number(prixMax) : null,
    inStock: enStock === 'true',
    sort: tri,
    page: page || 1,
    pageSize: taille || 12,
  });

  res.json({ success: true, data: result });
});

const getFeaturedProducts = asyncHandler(async (req, res) => {
  const products = await productModel.findFeatured();
  res.json({ success: true, data: products });
});

const getDiscountedProducts = asyncHandler(async (req, res) => {
  const products = await productModel.findDiscounted();
  res.json({ success: true, data: products });
});

const getProductBySlug = asyncHandler(async (req, res) => {
  const product = await productModel.findBySlug(req.params.slug);
  if (!product) throw new ApiError(404, 'Produit introuvable.');

  const related = await productModel.findRelated(product.category_id, product.id);
  res.json({ success: true, data: { ...product, related } });
});

const getProductById = asyncHandler(async (req, res) => {
  const product = await productModel.findById(req.params.id);
  if (!product) throw new ApiError(404, 'Produit introuvable.');

  const related = await productModel.findRelated(product.category_id, product.id);
  res.json({ success: true, data: { ...product, related } });
});

async function resolveCategoryAndBrand({ categoryId, brandId }) {
  const [category, brand] = await Promise.all([
    categoryModel.findById(categoryId),
    brandModel.findById(brandId),
  ]);
  if (!category) throw new ApiError(422, "La catégorie sélectionnée n'existe pas.");
  if (!brand) throw new ApiError(422, "La marque sélectionnée n'existe pas.");
}

const createProduct = asyncHandler(async (req, res) => {
  await resolveCategoryAndBrand(req.body);

  const slug = req.body.slug?.trim() || slugify(req.body.name);
  const product = await productModel.create({ ...req.body, slug });
  await logAction(req, {
    action: 'product.create',
    entityType: 'product',
    entityId: product.id,
    details: { name: product.name },
  });
  res.status(201).json({ success: true, data: product });
});

const updateProduct = asyncHandler(async (req, res) => {
  const existing = await productModel.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Produit introuvable.');

  await resolveCategoryAndBrand(req.body);

  const slug = req.body.slug?.trim() || existing.slug;
  const product = await productModel.update(req.params.id, {
    ...req.body,
    slug,
    imageUrl: req.body.imageUrl ?? existing.image_url,
    // Rating data is not editable in the current admin form. Preserve it
    // instead of silently resetting it whenever another field is changed.
    rating: req.body.rating ?? existing.rating,
    reviewCount: req.body.reviewCount ?? existing.review_count,
  });
  await logAction(req, {
    action: 'product.update',
    entityType: 'product',
    entityId: product.id,
    details: { name: product.name },
  });
  res.json({ success: true, data: product });
});

const deleteProduct = asyncHandler(async (req, res) => {
  const existing = await productModel.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Produit introuvable.');

  await productModel.remove(req.params.id);
  await logAction(req, {
    action: 'product.delete',
    entityType: 'product',
    entityId: existing.id,
    details: { name: existing.name },
  });
  res.json({ success: true, message: 'Produit supprimé.' });
});

module.exports = {
  getProducts, getFeaturedProducts, getDiscountedProducts, getProductById, getProductBySlug,
  createProduct, updateProduct, deleteProduct,
};
