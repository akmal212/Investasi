// Akun pengguna: spreadsheet "Pengguna" di Drive pemilik (admin).
import crypto from 'node:crypto';
import { cfg } from './env.mjs';
import { gapi } from './google.mjs';
import { galat } from './http.mjs';
import { ambilPemilik } from './koneksi.mjs';

export const KOLOM = ['id', 'username', 'nama', 'email', 'sandi', 'status', 'versi', 'dibuat', 'masuk', 'gagal', 'kunci', 'sheetId', 'surat'];
export const JUDUL = ['ID', 'Username', 'Nama', 'Email', 'Sandi (hash)', 'Status', 'Versi Sesi', 'Dibuat', 'Masuk Terakhir', 'Gagal Masuk', 'Kunci Sampai', 'Sheet ID', 'Email Terakhir'];
const ANGKA = ['versi', 'masuk', 'gagal', 'kunci', 'surat', 'dibuat'];
const AKHIR = String.fromCharCode(64 + KOLOM.length);

let cache = null;   // { list, exp, id }
export const lupakanCache = () => { cache = null; };

async function sambung() {
  const p = await ambilPemilik();
  if (!p) throw galat(503, 'Aplikasi belum disiapkan. Admin perlu masuk dengan Google dulu.');
  const base = cfg().sheetsApi + '/spreadsheets/' + p.usersId + '/values/';
  return { p, url: (a1) => base + encodeURIComponent(a1) };
}

export async function semua({ segar = false } = {}) {
  const { p, url } = await sambung();
  if (!segar && cache && cache.id === p.usersId && cache.exp > Date.now()) return cache.list;
  const r = await gapi(p.refreshToken, url(`Pengguna!A2:${AKHIR}`) + '?valueRenderOption=UNFORMATTED_VALUE');
  const list = (r.values || []).map((row, i) => {
    const u = { baris: i + 2 };
    KOLOM.forEach((k, j) => { u[k] = ANGKA.includes(k) ? Number(row[j]) || 0 : String(row[j] ?? ''); });
    return u;
  }).filter((u) => u.id);
  cache = { id: p.usersId, list, exp: Date.now() + 30000 };
  return list;
}

const baris = (u) => KOLOM.map((k) => u[k] ?? '');

export async function tambah(data) {
  const { p, url } = await sambung();
  const u = { id: 'U' + crypto.randomBytes(8).toString('hex'), status: 'aktif', versi: 1, dibuat: Date.now(), masuk: 0, gagal: 0, kunci: 0, surat: 0, sandi: '', sheetId: '', ...data };
  await gapi(p.refreshToken, url(`Pengguna!A:${AKHIR}`) + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS', { method: 'POST', body: { values: [baris(u)] } });
  cache = null;
  return u;
}

export async function ubah(id, patch) {
  const u = (await semua({ segar: true })).find((x) => x.id === id);
  if (!u) throw galat(404, 'Akun tidak ditemukan');
  const { p, url } = await sambung();
  Object.assign(u, patch);
  await gapi(p.refreshToken, url(`Pengguna!A${u.baris}:${AKHIR}${u.baris}`) + '?valueInputOption=RAW', { method: 'PUT', body: { values: [baris(u)] } });
  return u;
}

export const adminEmail = (email) => cfg().adminEmails.includes(String(email).toLowerCase());
export const cariEmail = async (email, opsi) => (await semua(opsi)).find((u) => u.email.toLowerCase() === String(email).toLowerCase());

export async function usernameBebas(dasar) {
  const dipakai = new Set((await semua({ segar: true })).map((u) => u.username));
  const d = String(dasar).toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 26) || 'user';
  let nama = d.length < 3 ? d + 'user' : d;
  for (let i = 2; dipakai.has(nama); i++) nama = d + i;
  return nama;
}

// ---- password ----
const scrypt = (sandi, garam) => new Promise((ok, no) => crypto.scrypt(sandi, garam, 32, (e, k) => e ? no(e) : ok(k)));

export async function hashSandi(sandi) {
  const garam = crypto.randomBytes(16);
  return `s1$${garam.toString('base64url')}$${(await scrypt(sandi, garam)).toString('base64url')}`;
}

export async function cocokSandi(sandi, simpanan) {
  const [v, garam, hash] = String(simpanan).split('$');
  // tetap hitung walau akun tidak ada, supaya lamanya sama
  const k = await scrypt(String(sandi), Buffer.from(garam || 'AAAAAAAAAAAAAAAAAAAAAA', 'base64url'));
  return v === 's1' && !!hash && crypto.timingSafeEqual(k, Buffer.from(hash, 'base64url'));
}

export function cekSandiBaru(s) {
  s = String(s || '');
  if (s.length < 8 || s.length > 200 || !/[A-Za-z]/.test(s) || !/\d/.test(s)) throw galat(400, 'Password minimal 8 karakter, berisi huruf dan angka.');
  return s;
}

// Sidik password saat ini: link verifikasi/reset mati begitu password berubah.
export const sidikSandi = (u) => crypto.createHash('sha256').update(u.id + u.sandi).digest('base64url').slice(0, 16);
