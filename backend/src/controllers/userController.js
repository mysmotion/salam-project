/*
  CONTROLLER : userController.js
  ----------------------------------
  Gestion des comptes administrateurs eux-memes (pas les clients). Un
  admin peut consulter la liste des comptes et en creer de nouveaux
  (ex: ajouter un "manager" avec des droits reduits — utile pour une
  vraie equipe, meme si Phase 9 ne distingue pas encore finement les
  permissions par role).
*/

const bcrypt = require('bcryptjs');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const userModel = require('../models/userModel');

const getUsers = asyncHandler(async (req, res) => {
  const users = await userModel.findAll();
  res.json({ success: true, data: users });
});

const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;

  const existing = await userModel.findByEmail(email);
  if (existing) throw new ApiError(409, 'Un compte existe déjà avec cet email.');

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await userModel.create({ name, email, passwordHash, role });

  res.status(201).json({ success: true, data: user });
});

module.exports = { getUsers, createUser };
