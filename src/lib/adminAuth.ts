import { NextRequest } from 'next/server';

export const SESSION_COOKIE_NAME = 'cms_session';
export const SESSION_MAX_AGE_MS = 8 * 60 * 60 * 1000; // 8 hours

export interface SessionUser {
  userId: string;
  email: string;
  username: string;
  fullName: string;
  role: 'admin' | 'employee';
  roleTitle: string;
}

function getSecretKey(): string | null {
  const secret =
    process.env.CMS_SESSION_SECRET?.trim() ||
    process.env.CMS_ADMIN_PASSWORD?.trim() ||
    process.env.MONGODB_URI?.trim();
  return secret || null;
}

function bufToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function encodeBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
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
 * Creates a cryptographically signed session token embedding the user identity:
 * format: `${issuedAt}.${expiresAt}.${userB64}.${signature}`
 */
export async function createSessionToken(user: SessionUser): Promise<string> {
  const secret = getSecretKey();
  if (!secret) {
    throw new Error('CMS_SESSION_SECRET or CMS_ADMIN_PASSWORD must be configured.');
  }
  const now = Date.now();
  const expiresAt = now + SESSION_MAX_AGE_MS;
  const userB64 = encodeBase64Url(JSON.stringify(user));
  const payload = `${now}.${expiresAt}.${userB64}`;
  const sig = await signPayload(payload, secret);
  return `${payload}.${sig}`;
}

/**
 * Verifies a session token string and returns the embedded SessionUser if valid,
 * or null if missing, expired, tampered, or invalid.
 */
export async function verifySessionUser(token?: string | null): Promise<SessionUser | null> {
  if (!token) return null;

  const secret = getSecretKey();
  if (!secret) return null;

  const parts = token.split('.');
  if (parts.length !== 4) return null;

  const [issuedAtStr, expiresAtStr, userB64, expectedSig] = parts;
  const now = Date.now();
  const expiresAt = parseInt(expiresAtStr, 10);

  if (isNaN(expiresAt) || now > expiresAt) {
    return null; // Expired
  }

  const payload = `${issuedAtStr}.${expiresAtStr}.${userB64}`;
  const actualSig = await signPayload(payload, secret);
  if (actualSig !== expectedSig) {
    return null;
  }

  try {
    const parsed = JSON.parse(decodeBase64Url(userB64));
    if ((!parsed?.email && !parsed?.username) || !parsed?.role) return null;
    if (!parsed.email) parsed.email = parsed.username;
    if (!parsed.username) parsed.username = parsed.email;
    return parsed as SessionUser;
  } catch {
    return null;
  }
}

export async function verifySessionToken(token?: string | null): Promise<boolean> {
  const user = await verifySessionUser(token);
  return Boolean(user);
}

/**
 * Extracts and cryptographically verifies the SessionUser from an incoming NextRequest.
 */
export async function getSessionUser(req: NextRequest): Promise<SessionUser | null> {
  const cookie = req.cookies.get(SESSION_COOKIE_NAME);
  return verifySessionUser(cookie?.value);
}

export async function isAdminAuthenticatedAsync(req: NextRequest): Promise<boolean> {
  const user = await getSessionUser(req);
  return Boolean(user);
}

export async function isMasterAdminAsync(req: NextRequest): Promise<boolean> {
  const user = await getSessionUser(req);
  return user?.role === 'admin';
}
