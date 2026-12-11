// Sesi login (cookie bertanda tangan) dan enkripsi refresh token Google.
import crypto from 'node:crypto';
import { cfg } from './env.mjs';
import { galat } from './http.mjs';

function key() {
  const s = cfg().secret;
  if (s.length < 16) throw galat(500, 'SESSION_SECRET belum diisi atau terlalu pendek.');
  return s;
}

const hmac = (body) => crypto.createHmac('sha256', key()).update(body).digest('base64url');

export function sign(payload, ttlSec) {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSec })).toString('base64url');
  return body + '.' + hmac(body);
}

export function verify(token, purpose) {
  const [body, sig] = String(token || '').split('.');
  if (!body || !sig) return null;
  if (!same(sig, hmac(body))) return null;
  let p; try { p = JSON.parse(Buffer.from(body, 'base64url').toString()); } catch { return null; }
  return p.exp > Date.now() / 1000 && p.p === purpose ? p : null;
}

export function same(a, b) {
  const h = (s) => crypto.createHash('sha256').update(String(s)).digest();
  return crypto.timingSafeEqual(h(a), h(b));
}

const encKey = () => crypto.createHash('sha256').update('rt:' + key()).digest();

export function encrypt(text) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', encKey(), iv);
  const enc = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString('base64url');
}

export function decrypt(blob) {
  const raw = Buffer.from(blob, 'base64url');
  const d = crypto.createDecipheriv('aes-256-gcm', encKey(), raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8');
}

// ---- cookie ----
export function bacaCookie(req, name) {
  const m = new RegExp('(?:^|;\\s*)' + name + '=([^;]*)').exec(req.headers.get('cookie') || '');
  return m ? m[1] : '';
}

export function buatCookie(req, name, value, maxAge) {
  const lokal = /^(localhost|127\.0\.0\.1)(:|$)/.test(req.headers.get('host') || '');
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${lokal ? '' : '; Secure'}`;
}

export function wajibLogin(req) {
  const s = verify(bacaCookie(req, 'sesi'), 'sesi');
  if (!s || !cfg().allowed.includes(s.email)) throw galat(401, 'Silakan masuk dulu.');
  return s.email;
}
