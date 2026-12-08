import type { Env } from './store.ts';

const enc = new TextEncoder();
const toB64u = (b: ArrayBuffer | Uint8Array) => {
  const u = b instanceof Uint8Array ? b : new Uint8Array(b);
  let s = ''; for (const x of u) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64u = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(bin, c => c.charCodeAt(0));
};
const hex = (u: Uint8Array) => [...u].map(x => x.toString(16).padStart(2, '0')).join('');
const unhex = (h: string) => Uint8Array.from(h.match(/../g) || [], x => parseInt(x, 16));
export const sha256 = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const same = (a: Uint8Array, b: Uint8Array) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; };

async function hmacKey(env: Env) {
  const secret = env.SESSION_SECRET || (env.ADMIN_PASSWORD ? hex(await sha256('monroe-session:' + env.ADMIN_PASSWORD)) : '');
  if (!secret) throw new Error('No SESSION_SECRET or ADMIN_PASSWORD configured');
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function signToken(env: Env, days = 14): Promise<string> {
  const body = toB64u(enc.encode(JSON.stringify({ exp: Date.now() + days * 864e5, r: 'owner' })));
  const sig = toB64u(await crypto.subtle.sign('HMAC', await hmacKey(env), enc.encode(body)));
  return `${body}.${sig}`;
}
export async function verifyToken(env: Env, token: string | null | undefined): Promise<boolean> {
  if (!token) return false;
  const [body, sig] = token.split('.');
  if (!body || !sig) return false;
  try {
    if (!(await crypto.subtle.verify('HMAC', await hmacKey(env), fromB64u(sig), enc.encode(body)))) return false;
    return JSON.parse(new TextDecoder().decode(fromB64u(body))).exp > Date.now();
  } catch { return false; }
}
export const bearer = (req: Request) => (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '') || null;

export interface StoredPw { salt: string; hash: string }
async function pbkdf2(pw: string, salt: Uint8Array) {
  const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt as BufferSource, iterations: 100000, hash: 'SHA-256' }, k, 256));
}
export async function hashPassword(pw: string): Promise<StoredPw> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { salt: hex(salt), hash: hex(await pbkdf2(pw, salt)) };
}
export async function checkPassword(env: Env, pw: string, stored: StoredPw | null): Promise<boolean> {
  if (stored) return same(await pbkdf2(pw, unhex(stored.salt)), unhex(stored.hash));
  if (!env.ADMIN_PASSWORD) return false; // never fall back to a default password
  return same(await sha256(pw), await sha256(env.ADMIN_PASSWORD));
}
