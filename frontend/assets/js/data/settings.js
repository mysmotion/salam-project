/*
  DONNEES : settings.js — PHASE 12
  ----------------------------------
  Recupere les parametres du site (seuil de livraison gratuite, frais
  de port...) depuis GET /api/settings. Ces valeurs sont modifiables
  par l'administrateur (Phase 11, parametres.html) : les pages panier
  et checkout doivent donc les lire en temps reel plutot que d'utiliser
  des constantes codees en dur.
*/

import api from '../services/api.js';

export async function fetchSettings() {
  return api.get('/settings');
}

export function computeShippingCost(subtotal, settings) {
  if (subtotal === 0) return 0;
  return subtotal >= Number(settings.free_shipping_threshold) ? 0 : Number(settings.flat_shipping_cost);
}
