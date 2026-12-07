import crypto from 'node:crypto';
import { getSessionSecret } from './auth.js';

export async function getDropEncryptionKey(): Promise<Buffer> {
  const masterSecret = await getSessionSecret();
  const derived = crypto.hkdfSync(
    'sha256',
    Buffer.from(masterSecret, 'utf8'),
    Buffer.from('myhub-drop-salt-v1', 'utf8'),
    Buffer.from('myhub-drop-aes-256-gcm', 'utf8'),
    32
  );
  return Buffer.from(derived);
}

export function encryptBuffer(
  plaintext: Buffer,
  key: Buffer
): { ciphertext: Buffer; ivHex: string; authTagHex: string } {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    ciphertext,
    ivHex: iv.toString('hex'),
    authTagHex: authTag.toString('hex'),
  };
}

export function decryptBuffer(
  ciphertext: Buffer,
  key: Buffer,
  ivHex: string,
  authTagHex: string
): Buffer {
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function sanitizeDownloadFilename(rawName: string): string {
  // Strip path separators, null bytes, control chars, and header-breaking quotes
  const base = rawName
    .replace(/[/\\]/g, '_')
    .replace(/[\r\n\t\0"]/g, '')
    .trim();
  if (!base || base === '.' || base === '..') {
    return 'download.bin';
  }
  return base.slice(0, 180);
}
