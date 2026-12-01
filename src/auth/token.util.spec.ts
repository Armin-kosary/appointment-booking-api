import { describe, expect, it } from 'vitest';
import { generateRefreshToken, hashToken } from './token.util.js';

describe('refresh token utilities', () => {
  it('hashes tokens to a stable 64-character hex digest', () => {
    const hash = hashToken('a-refresh-token');

    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hashToken('a-refresh-token')).toBe(hash);
    expect(hashToken('another-token')).not.toBe(hash);
  });

  it('generates unique, URL-safe tokens', () => {
    const first = generateRefreshToken();
    const second = generateRefreshToken();

    expect(first).not.toBe(second);
    expect(first.length).toBeGreaterThan(60);
    expect(first).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});
