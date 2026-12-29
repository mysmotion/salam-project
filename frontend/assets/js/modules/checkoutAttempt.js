const STORAGE_KEY = 'salamvision_checkout_attempt';
export const cartSignature = items => JSON.stringify(items.map(({ id, slug, quantity }) => ({ id, slug, quantity })));
// A high-entropy recovery credential, never a card credential. Session scoped;
// contains no customer address and never appears in an URL or request log.
export function loadAttempt() {
  const value = sessionStorage.getItem(STORAGE_KEY);
  if (!value) return null;
  const attempt = JSON.parse(value);
  if (!/^[a-f0-9]{64}$/.test(attempt.key)) throw Error('Impossible de retrouver cette commande. Contactez Salam Vision.');
  return attempt;
}
export function beginAttempt(items) {
  const existing = loadAttempt();
  if (existing) return existing;
  const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
  const attempt = { key, cart: cartSignature(items) };
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(attempt));
  return attempt;
}
export function forgetAttempt() { sessionStorage.removeItem(STORAGE_KEY); }
