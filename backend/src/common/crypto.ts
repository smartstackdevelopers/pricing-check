import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';
import { env } from '../config/env';

export const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

/** URL-safe random token, e.g. for email verification links and refresh tokens. */
export const randomToken = (bytes = 32) => randomBytes(bytes).toString('base64url');

const key = () => createHash('sha256').update(env().ENCRYPTION_KEY).digest();

/** AES-256-GCM encryption for small secrets at rest (2FA secrets). Output: iv.tag.ciphertext (base64url). */
export function encrypt(plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64url')).join('.');
}

export function decrypt(payload: string) {
  const [iv, tag, enc] = payload.split('.').map((p) => Buffer.from(p, 'base64url'));
  const d = createDecipheriv('aes-256-gcm', key(), iv!);
  d.setAuthTag(tag!);
  return Buffer.concat([d.update(enc!), d.final()]).toString('utf8');
}
