/*
  CONTROLLER : statsController.js
  ----------------------------------
  Agrege les chiffres affiches sur la page d'accueil du dashboard
  admin (Phase 11) : total produits, commandes, clients, revenu. On
  lance les 4 requetes en parallele avec Promise.all plutot qu'en
  sequence, puisqu'elles sont independantes les unes des autres —
  ca divise le temps de reponse par ~4.
*/

const asyncHandler = require('../utils/asyncHandler');
const productModel = require('../models/productModel');
const categoryModel = require('../models/categoryModel');
const brandModel = require('../models/brandModel');
const orderModel = require('../models/orderModel');
const customerModel = require('../models/customerModel');
const contactMessageModel = require('../models/contactMessageModel');
const customerMessageModel = require('../models/customerMessageModel');

const getDashboardStats = asyncHandler(async (req, res) => {
  const [
    totalProducts,
    totalOrders,
    totalCustomers,
    revenue,
    newMessages,
    ordersThisMonth,
    pendingOrders,
    unreadCustomerMessages,
    totalCategories,
    totalBrands,
    lowStockProducts,
    totalAccounts,
  ] = await Promise.all([
    productModel.countAll(),
    orderModel.countAll(),
    customerModel.countAll(),
    orderModel.sumRevenue(),
    contactMessageModel.countNew(),
    orderModel.countThisMonth(),
    orderModel.countPending(),
    customerMessageModel.countUnread(),
    categoryModel.countAll(),
    brandModel.countAll(),
    productModel.countLowStock(),
    require('../config/db').pool.query('SELECT COUNT(*) AS total FROM customers WHERE password_hash IS NOT NULL').then(([rows]) => rows[0].total),
  ]);

  res.json({
    success: true,
    data: {
      totalProducts,
      totalOrders,
      totalCustomers,
      revenue,
      newMessages,
      ordersThisMonth,
      pendingOrders,
      unreadCustomerMessages,
      totalCategories,
      totalBrands,
      lowStockProducts,
      totalAccounts,
    },
  });
});

const getRecentOrdersChart = asyncHandler(async (req, res) => {
  const days = Number(req.query.jours) || 7;
  const rows = await orderModel.countByDayLastNDays(days);

  // Complete les jours sans commande a 0 pour que le graphique ait
  // toujours "days" points, meme si aucune commande n'a ete passee
  // un jour donne (sinon la barre correspondante manquerait juste).
  // NOTE : la connexion MySQL est configuree avec "dateStrings: true"
  // (voir config/db.js), donc r.day est deja une chaine "AAAA-MM-JJ"
  // et non un objet Date — pas besoin/possible d'appeler toISOString().
  const byDay = new Map(rows.map((r) => [r.day, r.total]));
  const series = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const key = date.toISOString().slice(0, 10);
    series.push({ date: key, total: byDay.get(key) || 0 });
  }

  res.json({ success: true, data: series });
});

module.exports = { getDashboardStats, getRecentOrdersChart };
