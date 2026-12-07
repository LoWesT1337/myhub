import { Router } from 'express';
import {
  clearFailedAttempts,
  clearSessionCookie,
  getClientIp,
  getSessionExpiryMs,
  getSessionSecret,
  hashPassword,
  isAuthenticatedRequest,
  isRateLimited,
  recordFailedAttempt,
  requireAuth,
  setSessionCookie,
  signSessionToken,
  verifyEnvPassword,
  verifyPasswordHash,
} from '../auth.js';
import { pool } from '../db.js';

export const authRouter = Router();

function getEnvPassword(): string | null {
  const val = process.env.MYHUB_PASSWORD?.trim();
  return val && val.length > 0 ? val : null;
}

async function getAuthConfigState() {
  const envPassword = getEnvPassword();
  if (envPassword) {
    return { needsSetup: false, envManaged: true, passwordHash: null as string | null, envPassword };
  }
  const res = await pool.query<{ password_hash: string | null }>(
    'SELECT password_hash FROM hub_auth WHERE id = 1'
  );
  const passwordHash = res.rows[0]?.password_hash ?? null;
  return {
    needsSetup: !passwordHash,
    envManaged: false,
    passwordHash,
    envPassword: null as string | null,
  };
}

authRouter.get('/status', async (req, res) => {
  try {
    const [authenticated, cfg] = await Promise.all([
      isAuthenticatedRequest(req),
      getAuthConfigState(),
    ]);
    res.json({
      authenticated,
      needsSetup: cfg.needsSetup,
      envManaged: cfg.envManaged,
    });
  } catch (err) {
    console.error('Failed to check auth status:', err);
    res.status(500).json({ error: 'Failed to check auth status' });
  }
});

authRouter.post('/setup', async (req, res) => {
  const { password } = req.body ?? {};
  if (typeof password !== 'string' || password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }

  try {
    const cfg = await getAuthConfigState();
    if (!cfg.needsSetup) {
      res.status(403).json({ error: 'Password is already configured.' });
      return;
    }

    const hash = hashPassword(password);
    await pool.query(
      'UPDATE hub_auth SET password_hash = $1, updated_at = NOW() WHERE id = 1',
      [hash]
    );

    const secret = await getSessionSecret();
    const token = signSessionToken(secret, getSessionExpiryMs());
    setSessionCookie(req, res, token);

    res.status(201).json({ authenticated: true, needsSetup: false, envManaged: false });
  } catch (err) {
    console.error('Setup password error:', err);
    res.status(500).json({ error: 'Failed to configure password' });
  }
});

authRouter.post('/login', async (req, res) => {
  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    res.status(429).json({
      error: 'Too many failed login attempts. Please wait 15 minutes and try again.',
    });
    return;
  }

  const { password } = req.body ?? {};
  if (typeof password !== 'string' || password.length === 0) {
    res.status(400).json({ error: 'Password is required.' });
    return;
  }

  try {
    const cfg = await getAuthConfigState();
    if (cfg.needsSetup) {
      res.status(400).json({ error: 'Initial password setup is required first.' });
      return;
    }

    const valid = cfg.envPassword
      ? verifyEnvPassword(password, cfg.envPassword)
      : Boolean(cfg.passwordHash && verifyPasswordHash(password, cfg.passwordHash));

    if (!valid) {
      recordFailedAttempt(ip);
      res.status(401).json({ error: 'Invalid password.' });
      return;
    }

    clearFailedAttempts(ip);
    const secret = await getSessionSecret();
    const token = signSessionToken(secret, getSessionExpiryMs());
    setSessionCookie(req, res, token);

    res.json({ authenticated: true, needsSetup: false, envManaged: cfg.envManaged });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

authRouter.post('/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ authenticated: false });
});

authRouter.post('/change-password', requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body ?? {};
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || newPassword.length < 8) {
    res.status(400).json({ error: 'New password must be at least 8 characters long.' });
    return;
  }

  try {
    const cfg = await getAuthConfigState();
    if (cfg.envManaged) {
      res.status(400).json({
        error: 'Password is managed by MYHUB_PASSWORD in your server .env file.',
      });
      return;
    }
    if (!cfg.passwordHash || !verifyPasswordHash(currentPassword, cfg.passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const nextHash = hashPassword(newPassword);
    await pool.query(
      'UPDATE hub_auth SET password_hash = $1, updated_at = NOW() WHERE id = 1',
      [nextHash]
    );

    const secret = await getSessionSecret();
    const token = signSessionToken(secret, getSessionExpiryMs());
    setSessionCookie(req, res, token);

    res.json({ updated: true });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(500).json({ error: 'Failed to update password' });
  }
});
