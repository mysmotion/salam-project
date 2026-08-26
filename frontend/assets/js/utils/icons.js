/*
  UTILITAIRE : icons.js
  ----------------------------------
  Petite bibliotheque d'icones SVG maison (style "trait fin", memes
  codes que les icones de la navbar) pour representer chaque categorie
  de produits sans dependre d'une librairie externe (coherent avec la
  contrainte "JavaScript vanilla, pas de dependances").
*/

const ICONS = {
  fridge: '<rect x="6" y="2" width="12" height="20" rx="2"/><line x1="6" y1="10" x2="18" y2="10"/><line x1="9" y1="5" x2="9" y2="7"/><line x1="9" y1="13" x2="9" y2="15"/>',
  washer: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="13" r="5"/><circle cx="7" cy="6" r="0.8" fill="currentColor"/><circle cx="10" cy="6" r="0.8" fill="currentColor"/>',
  ac: '<rect x="2" y="7" width="20" height="8" rx="2"/><line x1="5" y1="10" x2="5" y2="12"/><line x1="9" y1="10" x2="9" y2="12"/><line x1="13" y1="10" x2="13" y2="12"/><path d="M17 15c0 2-2 3-2 5"/>',
  tv: '<rect x="3" y="4" width="18" height="12" rx="2"/><line x1="8" y1="20" x2="16" y2="20"/><line x1="12" y1="16" x2="12" y2="20"/>',
  microwave: '<rect x="2" y="5" width="20" height="14" rx="2"/><rect x="4" y="7" width="12" height="10" rx="1"/><circle cx="19" cy="10" r="1" fill="currentColor"/><line x1="17" y1="14" x2="21" y2="14"/>',
  oven: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><rect x="6" y="12" width="12" height="6" rx="1"/><circle cx="7" cy="6" r="1" fill="currentColor"/><circle cx="10" cy="6" r="1" fill="currentColor"/>',
  vacuum: '<circle cx="12" cy="13" r="7"/><circle cx="12" cy="13" r="2"/><line x1="12" y1="6" x2="12" y2="3"/>',
  dishwasher: '<rect x="4" y="2" width="16" height="20" rx="2"/><rect x="7" y="6" width="10" height="10" rx="1"/><circle cx="8" cy="19" r="0.8" fill="currentColor"/><circle cx="11" cy="19" r="0.8" fill="currentColor"/>',
  coffee: '<path d="M4 8h13a3 3 0 010 6h-1"/><path d="M4 8v7a4 4 0 004 4h4a4 4 0 004-4v-1"/><line x1="6" y1="3" x2="6" y2="5"/><line x1="9" y1="3" x2="9" y2="5"/>',
  fan: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="7" r="1.4" fill="currentColor"/><circle cx="16" cy="14" r="1.4" fill="currentColor"/><circle cx="8" cy="14" r="1.4" fill="currentColor"/>',
  blender: '<path d="M8 3h8l-1 6H9z"/><path d="M8 9h8l-1 10a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/><line x1="10" y1="12" x2="10" y2="17"/><line x1="14" y1="12" x2="14" y2="17"/>',
  speaker: '<rect x="6" y="2" width="12" height="20" rx="3"/><circle cx="12" cy="8" r="2"/><circle cx="12" cy="16" r="3"/>',
  star: '<path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.9-6.2 3.9 1.6-7L2 9.2l7.1-.6z"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  truck: '<rect x="1" y="6" width="14" height="10" rx="1"/><path d="M15 10h4l3 3v3h-7z"/><circle cx="6" cy="18" r="1.6"/><circle cx="17.5" cy="18" r="1.6"/>',
  shield: '<path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',
  cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><line x1="6" y1="10" x2="6" y2="10"/><line x1="18" y1="14" x2="18" y2="14"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>',
  mapPin: '<path d="M12 22s7-6.5 7-12a7 7 0 10-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 6l10 7 10-7"/>',
  phone: '<path d="M22 16.9v2a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h2a2 2 0 012 1.7c.1.9.3 1.8.6 2.7a2 2 0 01-.4 2.1L7.1 9.7a16 16 0 006 6l1.2-1.2a2 2 0 012.1-.4c.9.3 1.8.5 2.7.6a2 2 0 011.9 2.2z"/>',
  cart: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
};

export function renderIcon(key, { size = 24, strokeWidth = 1.7, className = '' } = {}) {
  const paths = ICONS[key] || ICONS.fridge;
  return `<svg class="${className}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}
