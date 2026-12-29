const express = require('express');
const path = require('node:path');
const fs = require('node:fs/promises');
const { randomUUID } = require('node:crypto');
const ApiError = require('../utils/ApiError');

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const IMAGE_DIRECTORY = path.resolve(__dirname, '../../../frontend/assets/images/products/uploads');
const TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
const parseImage = express.raw({ type: Object.keys(TYPES), limit: MAX_IMAGE_SIZE, inflate: false });

// The file is sent as the request body. Authentication runs before this parser.
function receiveImage(req, res, next) {
  const origin = req.headers.origin;
  if (origin && !req.app.locals.isAllowedOrigin(origin)) {
    return next(new ApiError(403, 'Origine non autorisée.'));
  }
  if (!TYPES[req.get('content-type')?.split(';')[0].trim().toLowerCase()]) {
    return next(new ApiError(415, 'Format d’image non pris en charge. Choisissez un fichier PNG, JPG ou WEBP.'));
  }
  parseImage(req, res, error => {
    if (error) return next(new ApiError(error.status === 413 ? 413 : 400,
      error.status === 413 ? 'L’image dépasse la taille maximale autorisée de 5 Mo.' : 'Impossible de lire l’image envoyée.'));
    next();
  });
}

function imageExtension(buffer) {
  if (!Buffer.isBuffer(buffer)) return null;
  if (buffer.length >= 33 && buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
      && buffer.toString('ascii', 12, 16) === 'IHDR'
      && buffer.readUInt32BE(16) > 0 && buffer.readUInt32BE(20) > 0) return 'png';
  if (buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
      && buffer[buffer.length - 2] === 0xff && buffer[buffer.length - 1] === 0xd9) return 'jpg';
  if (buffer.length >= 20 && buffer.toString('ascii', 0, 4) === 'RIFF'
      && buffer.toString('ascii', 8, 12) === 'WEBP'
      && ['VP8 ', 'VP8L', 'VP8X'].includes(buffer.toString('ascii', 12, 16))
      && buffer.readUInt32LE(4) + 8 === buffer.length) return 'webp';
  return null;
}

async function uploadImage(req, res, next) {
  try {
    const extension = imageExtension(req.body);
    const declared = TYPES[req.get('content-type').split(';')[0].trim().toLowerCase()];
    if (!extension || extension !== declared) throw new ApiError(415, 'Format d’image non pris en charge ou fichier image invalide.');
    const filename = `${randomUUID()}.${extension}`;
    await fs.mkdir(IMAGE_DIRECTORY, { recursive: true });
    await fs.writeFile(path.join(IMAGE_DIRECTORY, filename), req.body, { flag: 'wx' });
    res.status(201).json({ success: true, data: { imageUrl: `/images/products/uploads/${filename}` } });
  } catch (error) {
    next(error instanceof ApiError ? error : new ApiError(503, 'Impossible d’enregistrer l’image. Réessayez.'));
  }
}

module.exports = { receiveImage, uploadImage, IMAGE_DIRECTORY, MAX_IMAGE_SIZE };
