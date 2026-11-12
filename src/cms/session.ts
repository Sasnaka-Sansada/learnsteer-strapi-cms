import { createHmac, randomInt, timingSafeEqual } from 'crypto';

/**
 * Signed session tokens for the LearnSteer dashboard (dashboard/), which talks
 * to /api/cms/*. Same format as the old CMS: base64url(payload).base64url(HMAC).
 * The token only carries the admin user id; the user, its roles and isActive
 * are loaded fresh on every request, so role changes and deactivation apply
 * immediately.
 */
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

function secret(): string {
  const s = process.env.CMS_SESSION_SECRET || process.env.ADMIN_JWT_SECRET;
  if (!s || s.length < 16) throw new Error('CMS_SESSION_SECRET (or ADMIN_JWT_SECRET) is missing.');
  return s;
}

const b64 = (buf: Buffer) => buf.toString('base64url');

export function signSession(uid: number): string {
  const body = b64(
    Buffer.from(JSON.stringify({ uid, exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS }))
  );
  const sig = b64(createHmac('sha256', secret()).update(body).digest());
  return `${body}.${sig}`;
}

export function verifySession(token: string | undefined | null): { uid: number; exp: number } | null {
  if (!token) return null;
  const [body, sig, extra] = token.split('.');
  if (!body || !sig || extra !== undefined) return null;
  const expected = createHmac('sha256', secret()).update(body).digest();
  const given = Buffer.from(sig, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (typeof payload.uid !== 'number' || typeof payload.exp !== 'number') return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function generateTempPassword(length = 12): string {
  // Always include upper, lower and a digit so it also passes Strapi's admin password rules.
  const upper = 'ABCDEFGHJKMNPQRSTUVWXYZ';
  const lower = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const all = upper + lower + digits + '@#!';
  const pick = (set: string) => set[randomInt(set.length)];
  const chars = [pick(upper), pick(lower), pick(digits)];
  while (chars.length < length) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}
