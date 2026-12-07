import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { pool } from './db.js';

export const SESSION_COOKIE_NAME = 'myhub_session';
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

let cachedSecret: string | null = null;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const actualBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function verifyEnvPassword(password: string, envPassword: string): boolean {
  const a = crypto.createHash('sha256').update(password).digest();
  const b = crypto.createHash('sha256').update(envPassword).digest();
  return crypto.timingSafeEqual(a, b);
}

export async function ensureAuthInitialized(): Promise<void> {
  const existing = await pool.query<{ session_secret: string }>(
    'SELECT session_secret FROM hub_auth WHERE id = 1'
  );
  if (existing.rowCount === 0) {
    const generatedSecret = crypto.randomBytes(32).toString('hex');
    await pool.query(
      'INSERT INTO hub_auth (id, password_hash, session_secret) VALUES (1, NULL, $1) ON CONFLICT (id) DO NOTHING',
      [generatedSecret]
    );
  }
  await getSessionSecret();
}

export async function getSessionSecret(): Promise<string> {
  const envSecret = process.env.AUTH_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (cachedSecret) {
    return cachedSecret;
  }
  const res = await pool.query<{ session_secret: string }>(
    'SELECT session_secret FROM hub_auth WHERE id = 1'
  );
  if (res.rowCount && res.rows[0]?.session_secret) {
    cachedSecret = res.rows[0].session_secret;
    return cachedSecret;
  }
  const fallback = crypto.randomBytes(32).toString('hex');
  cachedSecret = fallback;
  return fallback;
}

export function signSessionToken(secret: string, expiresAtMs: number): string {
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = `${expiresAtMs}.${nonce}`;
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string, secret: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [expStr, nonce, sigHex] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Date.now() || !nonce) return false;

  const payload = `${expStr}.${nonce}`;
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest();
  let providedSig: Buffer;
  try {
    providedSig = Buffer.from(sigHex, 'hex');
  } catch {
    return false;
  }
  if (expectedSig.length !== providedSig.length) return false;
  return crypto.timingSafeEqual(expectedSig, providedSig);
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

export function isRequestHttps(req: Request): boolean {
  if (req.secure) return true;
  const forwardedProto = req.get('x-forwarded-proto');
  if (!forwardedProto) return false;
  return forwardedProto.split(',')[0].trim().toLowerCase() === 'https';
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isRequestHttps(req),
    maxAge: SESSION_TTL_MS,
    path: '/',
  });
}

export function clearSessionCookie(req: Request, res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isRequestHttps(req),
    path: '/',
  });
}

export async function isAuthenticatedRequest(req: Request): Promise<boolean> {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return false;
  const secret = await getSessionSecret();
  return verifySessionToken(token, secret);
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const ok = await isAuthenticatedRequest(req);
    if (!ok) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    res.status(500).json({ error: 'Authentication error' });
  }
}

export function getSessionExpiryMs(): number {
  return Date.now() + SESSION_TTL_MS;
}

// Simple in-memory rate limiter for login attempts (10 tries / 15 min per IP)
const attemptsByIp = new Map<string, number[]>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

export function getClientIp(req: Request): string {
  const cfIp = req.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();
  const xff = req.get('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  return req.ip || 'unknown';
}

export function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (attemptsByIp.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  attemptsByIp.set(ip, recent);
  return recent.length >= MAX_ATTEMPTS;
}

export function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const recent = (attemptsByIp.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  attemptsByIp.set(ip, recent);
}

export function clearFailedAttempts(ip: string): void {
  attemptsByIp.delete(ip);
}
