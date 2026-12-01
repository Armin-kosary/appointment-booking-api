import { createHash, randomBytes } from 'node:crypto';

/**
 * Refresh tokens are opaque random strings; only their SHA-256 hash is stored.
 * A leaked database therefore does not hand out usable sessions.
 */
export function generateRefreshToken(): string {
  return randomBytes(48).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
