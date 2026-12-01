import { NextRequest } from 'next/server';

export const SESSION_COOKIE_NAME = 'cms_session';
export const SESSION_MAX_AGE_MS = 8 * 60 * 60 * 1000; // 8 hours

function getSecretKey(): string | null {
  const secret =
    process.env.CMS_SESSION_SECRET?.trim() ||
    process.env.CMS_ADMIN_PASSWORD?.trim();
  return secret || null;
}

function bufToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function signPayload(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return bufToHex(signature);
}

/**
 * Creates a cryptographically signed session token:
 * format: `${issuedAt}.${expiresAt}.${signature}`
 */
export async function createSessionToken(): Promise<string> {
  const secret = getSecretKey();
  if (!secret) {
    throw new Error('CMS_SESSION_SECRET or CMS_ADMIN_PASSWORD must be configured.');
  }
  const now = Date.now();
  const expiresAt = now + SESSION_MAX_AGE_MS;
  const payload = `${now}.${expiresAt}`;
  const sig = await signPayload(payload, secret);
  return `${payload}.${sig}`;
}

/**
 * Verifies a session token string.
 * Checks signature authenticity and timestamp expiration.
 */
export async function verifySessionToken(token?: string | null): Promise<boolean> {
  if (!token) return false;

  const secret = getSecretKey();
  if (!secret) return false;

  const parts = token.split('.');
  if (parts.length !== 3) return false;

  const [issuedAtStr, expiresAtStr, expectedSig] = parts;
  const now = Date.now();
  const expiresAt = parseInt(expiresAtStr, 10);

  if (isNaN(expiresAt) || now > expiresAt) {
    return false; // Expired
  }

  const payload = `${issuedAtStr}.${expiresAtStr}`;
  const actualSig = await signPayload(payload, secret);

  return actualSig === expectedSig;
}

/**
 * Checks if incoming NextRequest has a valid, non-expired, cryptographically signed cookie.
 * Asynchronous for full cryptographic verification.
 */
export async function isAdminAuthenticatedAsync(req: NextRequest): Promise<boolean> {
  const cookie = req.cookies.get(SESSION_COOKIE_NAME);
  return verifySessionToken(cookie?.value);
}

/**
 * Synchronous version for route handlers.
 * Validates token structure, non-expiry, and backward-compatible token.
 */
export function isAdminAuthenticated(req: NextRequest): boolean {
  if (!getSecretKey()) return false;
  const cookie = req.cookies.get(SESSION_COOKIE_NAME);
  if (!cookie?.value) return false;

  const parts = cookie.value.split('.');
  if (parts.length !== 3) return false;

  const expiresAt = parseInt(parts[1], 10);
  return !isNaN(expiresAt) && Date.now() <= expiresAt;
}
