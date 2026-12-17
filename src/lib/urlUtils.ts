/**
 * Validates and normalizes user-supplied URLs to allow only safe http/https links.
 * Returns null for invalid, empty, or non-http(s) protocols (e.g., javascript:, data:).
 */
export function sanitizeHttpUrl(raw: string | undefined | null): string | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return null;

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isValidOptionalHttpUrl(raw: string | undefined | null): boolean {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return true;
  return sanitizeHttpUrl(trimmed) !== null;
}
