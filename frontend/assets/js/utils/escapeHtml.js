export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

export function safeUrl(value, fallback = '') {
  const candidate = String(value ?? '').trim();
  if (!candidate) return fallback;

  try {
    const parsed = new URL(candidate, window.location.href);
    if (!['http:', 'https:'].includes(parsed.protocol)) return fallback;
    return escapeHtml(candidate);
  } catch {
    return fallback;
  }
}
