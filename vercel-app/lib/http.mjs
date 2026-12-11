import { cfg } from './env.mjs';

export const json = (status, obj, headers = {}) => new Response(JSON.stringify(obj), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
});

// Galat yang pesannya aman ditampilkan ke pengguna.
export const galat = (status, pesan) => Object.assign(new Error(pesan), { status });

export function wrap(fn) {
  return async (req) => {
    try { return await fn(req); }
    catch (e) {
      const status = e.status || 500;
      if (status >= 500) console.error(e);
      return json(status, { pesan: e.status ? e.message : 'Terjadi masalah di server. Coba lagi.' });
    }
  };
}

export const urlOf = (req) => new URL(req.url, 'https://' + (req.headers.get('host') || 'localhost'));
export const originOf = (req) => cfg().publicUrl || urlOf(req).origin;
export const redirect = (location, cookies = []) => {
  const h = new Headers({ location, 'cache-control': 'no-store' });
  cookies.forEach((c) => h.append('set-cookie', c));
  return new Response(null, { status: 302, headers: h });
};

// Body JSON dari browser sendiri. Cek Origin + content-type untuk menolak kiriman dari situs lain.
export async function readJson(req, maxBytes = 1024 * 1024) {
  const origin = req.headers.get('origin');
  if (origin && origin.replace(/^https?:\/\//, '') !== req.headers.get('host')) throw galat(403, 'Permintaan dari situs lain ditolak.');
  if (!(req.headers.get('content-type') || '').startsWith('application/json')) throw galat(415, 'Kiriman harus JSON.');
  const text = await req.text();
  if (Buffer.byteLength(text) > maxBytes) throw galat(413, 'File terlalu besar (maksimal 1 MB).');
  try { return JSON.parse(text) || {}; } catch { throw galat(400, 'Isi kiriman bukan JSON.'); }
}
