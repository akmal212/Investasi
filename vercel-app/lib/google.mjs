// OAuth Google. Scope drive.file: aplikasi hanya melihat file yang ia buat sendiri.
import { cfg } from './env.mjs';
import { galat } from './http.mjs';

export const SCOPE = 'openid email https://www.googleapis.com/auth/drive.file';
const cache = new Map(); // refreshToken -> {token, exp}

// drive: true hanya untuk admin pemilik data; user biasa cukup identitas.
export function loginUrl(redirectUri, state, { drive = false, hint = '' } = {}) {
  const c = cfg();
  return c.authUrl + '?' + new URLSearchParams({
    client_id: c.clientId, redirect_uri: redirectUri, response_type: 'code', state,
    ...(drive ? { scope: SCOPE, access_type: 'offline', prompt: 'consent' } : { scope: 'openid email', prompt: 'select_account' }),
    ...(hint ? { login_hint: hint } : {}),
  });
}

async function token(params) {
  const c = cfg();
  const r = await fetch(c.tokenUrl, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: c.clientId, client_secret: c.clientSecret, ...params }),
  });
  return { ok: r.ok, status: r.status, body: await r.json().catch(() => ({})) };
}

export async function tukarKode(code, redirectUri) {
  const r = await token({ code, redirect_uri: redirectUri, grant_type: 'authorization_code' });
  if (!r.ok || !r.body.access_token) throw galat(502, 'Login Google gagal (' + (r.body.error || r.status) + ').');
  let claim = {};
  try { claim = JSON.parse(Buffer.from(r.body.id_token.split('.')[1], 'base64url').toString()); } catch { }
  return {
    refreshToken: r.body.refresh_token,
    email: claim.email_verified === false ? '' : String(claim.email || '').toLowerCase(),
    scope: r.body.scope || '',
  };
}

async function aksesToken(rt) {
  const ada = cache.get(rt);
  if (ada && ada.exp > Date.now() + 30000) return ada.token;
  const r = await token({ refresh_token: rt, grant_type: 'refresh_token' });
  if (!r.ok || !r.body.access_token) {
    if (r.body.error === 'invalid_grant') throw galat(401, 'Izin Google Drive sudah dicabut atau kedaluwarsa. Admin perlu masuk lagi dengan Google.');
    throw galat(502, 'Gagal minta izin ke Google (' + (r.body.error || r.status) + ').');
  }
  cache.set(rt, { token: r.body.access_token, exp: Date.now() + (r.body.expires_in || 3000) * 1000 });
  return r.body.access_token;
}

// Panggil API Google memakai izin pengguna.
export async function gapi(rt, url, { method = 'GET', body, type } = {}, ulang = true) {
  const r = await fetch(url, {
    method,
    headers: { authorization: 'Bearer ' + await aksesToken(rt), ...(body ? { 'content-type': type || 'application/json' } : {}) },
    body: !body ? undefined : type ? body : JSON.stringify(body),
  });
  if (r.status === 401 && ulang) { cache.delete(rt); return gapi(rt, url, { method, body, type }, false); }
  if (r.status === 404) throw galat(404, 'File di Google Drive tidak ditemukan. Hubungi admin.');
  if (!r.ok) {
    console.error(method, url, r.status, (await r.text()).slice(0, 500));
    throw galat(502, 'Google menolak permintaan (' + r.status + '). Coba lagi.');
  }
  return r.json();
}
