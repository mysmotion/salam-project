const { query } = require('express-validator');
const validate = require('./validate');

// Reject malformed pagination before it reaches MySQL LIMIT/OFFSET.
const pagination = [
  query('page').optional().isInt({ min: 1, max: 100000 }).toInt(),
  query('taille').optional().isInt({ min: 1, max: 200 }).toInt(),
];
const catalog = [
  ...pagination,
  ...['categorie', 'marque'].map(key => query(key).optional().isString().bail()
    .matches(/^[a-zA-Z0-9_-]+(?:,[a-zA-Z0-9_-]+)*$/)),
  query('recherche').optional().isString().isLength({ max: 200 }),
  ...['prixMin', 'prixMax'].map(key => query(key).optional().isFloat({ min: 0, max: 99999999.99 })),
  query('enStock').optional().isIn(['true', 'false']),
  query('tri').optional().isIn(['prix-asc', 'prix-desc', 'note', 'nouveaute', 'popularite']),
  validate,
];
module.exports = { pagination: [...pagination, validate], catalog };
