/*
  DONNEES : settings.js — PHASE 12
  ----------------------------------
  Recupere les parametres du site (seuil de livraison gratuite, frais
  de port...) depuis GET /api/settings. Ces valeurs sont modifiables
  par l'administrateur (Phase 11, parametres.html) : les pages panier
  et checkout doivent donc les lire en temps reel plutot que d'utiliser
  des constantes codees en dur.
*/

import api from '../services/api.js?v=3';

export async function fetchSettings() {
  return api.get('/settings');
}

export function computeShippingCost(subtotal, settings) {
  if (subtotal === 0) return 0;
  return subtotal >= Number(settings.free_shipping_threshold) ? 0 : Number(settings.flat_shipping_cost);
}

export function cityKey(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[’'`-]/g, ' ').replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ')
    .trim().replace(/\s+/g, ' ');
}

export function canonicalDeliveryCity(value, settings) {
  const aliases = new Map([
    ['casa', 'Casablanca'], ['dar el beida', 'Casablanca'], ['dar al beida', 'Casablanca'],
    ['ad dar al bayda', 'Casablanca'], ['الدار البيضاء', 'Casablanca'],
  ]);
  const key = cityKey(value);
  const alias = aliases.get(key);
  if (alias) return alias;
  return (settings?.delivery_cities || []).find(city => cityKey(city) === key) || null;
}

export function computeCityShippingCost(city, settings) {
  const canonical = canonicalDeliveryCity(city, settings);
  if (!canonical) return null;
  return canonical === 'Casablanca' ? 0 : 50;
}
