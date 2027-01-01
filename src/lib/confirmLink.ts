/** The activation email points at "#/confirm?token_hash=...&type=email". Returns the token, or null. */
export function confirmToken(hash: string): string | null {
  if (!hash.startsWith('#/confirm?')) return null;
  return new URLSearchParams(hash.slice(hash.indexOf('?') + 1)).get('token_hash') || null;
}
