const DEFAULT_API_BASE_URL = 'http://localhost:3000';

export function normalizeApiBaseUrl(raw?: string): string {
  const value = (raw ?? '').trim();
  const base = value.length > 0 ? value : DEFAULT_API_BASE_URL;
  return base.replace(/\/+$/, '');
}

export const API_BASE_URL = normalizeApiBaseUrl(process.env.EXPO_PUBLIC_API_BASE_URL);
