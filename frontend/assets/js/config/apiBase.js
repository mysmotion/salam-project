/*
  Shared API endpoint resolution for the public storefront and admin area.

  Runtime overrides (set before application modules load):
    window.SALAM_API_BASE_URL = 'https://api.example.test/api';
    window.SALAM_API_PORT = '5050';
*/

const DEFAULT_LOCAL_API_PORT = '5050';

function normalizeBaseUrl(value) {
  return String(value || '').trim().replace(/\/+$/, '');
}

function resolveBackendPort(value) {
  const candidate = String(value || DEFAULT_LOCAL_API_PORT).trim();
  const port = Number(candidate);
  return Number.isInteger(port) && port > 0 && port <= 65535
    ? String(port)
    : DEFAULT_LOCAL_API_PORT;
}

export function resolveApiBaseUrl(location = window.location, runtime = window) {
  const explicitBaseUrl = normalizeBaseUrl(runtime.SALAM_API_BASE_URL);
  if (explicitBaseUrl) return explicitBaseUrl;

  const hostname = location.hostname || 'localhost';
  const configuredPort = resolveBackendPort(runtime.SALAM_API_PORT);
  const protocol = location.protocol === 'https:' ? 'https:' : 'http:';
  return `${protocol}//${hostname}:${configuredPort}/api`;
}

export const API_BASE_URL = resolveApiBaseUrl();

const API_ORIGIN = new URL(API_BASE_URL, window.location.origin).origin;

export function resolveApiAssetUrl(value) {
  const candidate = String(value || '').trim();
  if (!candidate) return candidate;

  try {
    const parsed = new URL(candidate, API_ORIGIN);
    if (parsed.pathname.startsWith('/images/products/')) {
      return `${API_ORIGIN}${parsed.pathname}${parsed.search}`;
    }
    return candidate;
  } catch {
    return candidate;
  }
}

export function normalizeApiAssetUrls(value) {
  if (Array.isArray(value)) return value.map(normalizeApiAssetUrls);
  if (!value || typeof value !== 'object') return value;

  return Object.fromEntries(Object.entries(value).map(([key, entry]) => {
    if (key === 'image_url' || key === 'image') {
      return [key, resolveApiAssetUrl(entry)];
    }
    return [key, normalizeApiAssetUrls(entry)];
  }));
}
