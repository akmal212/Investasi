// Masuk (Google atau password), daftar, verifikasi email, lupa & reset password, keluar.
import crypto from 'node:crypto';
import { wrap, json, readJson, originOf, urlOf, redirect, galat } from '../../lib/http.mjs';
import { cfg, missingEnv } from '../../lib/env.mjs';
import { sign, verify, same, bacaCookie, buatCookie } from '../../lib/auth.mjs';
import { loginUrl, tukarKode } from '../../lib/google.mjs';
import { ambilPemilik, siapkanPemilik } from '../../lib/koneksi.mjs';
import * as akun from '../../lib/akun.mjs';
import { cookieSesi } from '../../lib/sesi.mjs';
import { suratAktif, kirimSurat } from '../../lib/surat.mjs';

const aksiOf = (req) => urlOf(req).pathname.split('/').pop();
const callback = (req) => originOf(req) + '/api/auth/callback';

function keGoogle(req, drive, hint = '') {
  const state = sign({ p: 'oauth', n: crypto.randomBytes(8).toString('hex'), drive }, 600);
  return redirect(loginUrl(callback(req), state, { drive, hint }), [buatCookie(req, 'oauth', state, 600)]);
}

async function dariGoogle(req) {
  const hapusOauth = buatCookie(req, 'oauth', '', 0);
  const gagal = (pesan) => redirect('/?galat=' + encodeURIComponent(pesan), [hapusOauth]);
  try {
    const q = urlOf(req).searchParams;
    if (q.get('error')) return gagal('Login dibatalkan.');
    const state = q.get('state') || '', s = verify(state, 'oauth');
    if (!s || !same(state, bacaCookie(req, 'oauth'))) return gagal('Sesi login kedaluwarsa. Coba lagi.');

    const t = await tukarKode(q.get('code') || '', callback(req));
    if (!t.email) return gagal('Email Google belum terverifikasi.');
    const admin = akun.adminEmail(t.email);
    const punyaDrive = /drive\.file/.test(t.scope) && !!t.refreshToken;
    if (s.drive && !punyaDrive) return gagal('Izin Google Drive belum dicentang. Masuk lagi dan centang izinnya.');

    let pemilik = await ambilPemilik();
    // Hanya admin pertama yang jadi pemilik Drive.
    if (admin && punyaDrive && (!pemilik || pemilik.email === t.email)) {
      await siapkanPemilik(t.email, t.refreshToken);
      pemilik = await ambilPemilik();
    }
    if (!pemilik) return admin ? keGoogle(req, true, t.email) : gagal('Aplikasi belum disiapkan admin.');

    let u;
    try { u = await akun.cariEmail(t.email, { segar: true }); }
    catch (e) {
      if (e.status === 401 && pemilik.email === t.email && !s.drive) return keGoogle(req, true, t.email);   // izin Drive dicabut
      throw e;
    }
    if (!u) u = await akun.tambah({ email: t.email, nama: t.email.split('@')[0], username: await akun.usernameBebas(t.email.split('@')[0]) });
    if (u.status === 'nonaktif') return gagal('Akun ini dinonaktifkan admin.');
    // Akun password yang belum diverifikasi diambil alih pemilik email aslinya: password lama dibuang.
    const patch = { masuk: Date.now(), gagal: 0, kunci: 0, ...(u.status === 'menunggu' ? { status: 'aktif', sandi: '', versi: u.versi + 1 } : {}) };
    u = await akun.ubah(u.id, patch);
    return redirect('/', [hapusOauth, cookieSesi(req, u)]);
  } catch (e) {
    console.error(e);
    return gagal(e.status ? e.message : 'Login gagal. Coba lagi.');
  }
}

async function verifikasi(req) {
  const t = verify(urlOf(req).searchParams.get('token'), 'verif');
  const gagal = () => redirect('/?galat=' + encodeURIComponent('Link verifikasi tidak berlaku. Daftar ulang untuk minta link baru.'));
  if (!t) return gagal();
  const u = (await akun.semua({ segar: true })).find((x) => x.id === t.uid);
  if (!u || u.status === 'nonaktif' || akun.sidikSandi(u) !== t.h) return gagal();
  if (u.status === 'menunggu') await akun.ubah(u.id, { status: 'aktif' });
  return redirect('/?pesan=' + encodeURIComponent('Email terverifikasi. Silakan masuk.'));
}

export const GET = wrap(async (req) => {
  const aksi = aksiOf(req);
  if (aksi === 'login') {
    const miss = missingEnv();
    if (miss.length) return redirect('/?galat=' + encodeURIComponent('Setelan server belum lengkap: ' + miss.join(', ')));
    return keGoogle(req, false);
  }
  if (aksi === 'callback') return dariGoogle(req);
  if (aksi === 'verifikasi') return verifikasi(req);
  throw galat(404, 'Tidak ada');
});

// Kirim link ke email akun, paling cepat sekali semenit.
async function kirimLink(req, u, jenis) {
  if (Date.now() - u.surat < 60000) throw galat(429, 'Link baru saja dikirim. Coba lagi semenit lagi.');
  await akun.ubah(u.id, { surat: Date.now() });
  const token = sign({ p: jenis, uid: u.id, h: akun.sidikSandi(u) }, jenis === 'verif' ? 86400 : 3600);
  const link = originOf(req) + (jenis === 'verif' ? '/api/auth/verifikasi?token=' + token : '/#/reset/' + token);
  const [judul, isi] = jenis === 'verif'
    ? ['Verifikasi akun Investasi', `Buka link ini untuk mengaktifkan akunmu (berlaku 24 jam):\n${link}`]
    : ['Reset password Investasi', `Buka link ini untuk membuat password baru (berlaku 60 menit):\n${link}`];
  await kirimSurat(u.email, judul, `Halo ${u.nama},\n\n${isi}\n\nKalau kamu tidak memintanya, abaikan email ini.`);
}

const butuhSurat = () => { if (!suratAktif()) throw galat(503, 'Pengiriman email belum disetel. Hubungi admin, atau masuk dengan Google.'); };
const bersih = (s, n) => String(s || '').trim().slice(0, n);

const AKSI = {
  async masuk(req, b) {
    const id = bersih(b.id, 120).toLowerCase(), sandi = String(b.sandi || '').slice(0, 200);
    const u = (await akun.semua({ segar: true })).find((x) => x.username === id || x.email.toLowerCase() === id);
    if (u && u.kunci > Date.now()) throw galat(429, `Terlalu banyak salah password. Coba lagi ${Math.ceil((u.kunci - Date.now()) / 60000)} menit lagi.`);
    if (!await akun.cocokSandi(sandi, u?.sandi || '')) {
      if (u) {
        const n = u.gagal + 1;
        await akun.ubah(u.id, n >= 5 ? { gagal: 0, kunci: Date.now() + 5 * 60000 } : { gagal: n });
      }
      throw galat(401, 'Username atau password salah.');
    }
    if (u.status === 'menunggu') throw galat(403, 'Email belum diverifikasi. Cek kotak masuk (atau spam).');
    if (u.status !== 'aktif') throw galat(403, 'Akun ini dinonaktifkan admin.');
    const baru = await akun.ubah(u.id, { masuk: Date.now(), gagal: 0, kunci: 0 });
    return json(200, { ok: true }, { 'set-cookie': cookieSesi(req, baru) });
  },

  async daftar(req, b) {
    butuhSurat();
    const nama = bersih(b.nama, 80), username = bersih(b.username, 40).toLowerCase(), email = bersih(b.email, 120).toLowerCase();
    if (!nama) throw galat(400, 'Isi nama kamu.');
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) throw galat(400, 'Username 3-30 karakter: huruf, angka, titik, strip.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw galat(400, 'Email tidak valid.');
    const sandi = await akun.hashSandi(akun.cekSandiBaru(b.sandi));

    const list = await akun.semua({ segar: true });
    const lama = list.find((x) => x.email.toLowerCase() === email);
    if (lama && lama.status !== 'menunggu') throw galat(409, 'Email ini sudah terdaftar. Masuk, atau pakai "Lupa password".');
    if (list.some((x) => x.username === username && x.id !== lama?.id)) throw galat(409, 'Username sudah dipakai.');
    if (!lama && list.filter((x) => x.status === 'menunggu').length >= 30) throw galat(429, 'Terlalu banyak pendaftaran yang belum diverifikasi. Hubungi admin.');
    if (lama && Date.now() - lama.surat < 60000) throw galat(429, 'Link baru saja dikirim. Coba lagi semenit lagi.');

    // Daftar ulang menimpa password, jadi hanya link terbaru yang berlaku.
    const u = lama ? await akun.ubah(lama.id, { nama, username, sandi }) : await akun.tambah({ nama, username, email, sandi, status: 'menunggu' });
    await kirimLink(req, u, 'verif');
    return json(200, { pesan: `Link verifikasi dikirim ke ${email}. Buka email itu untuk mengaktifkan akun.` });
  },

  async lupa(req, b) {
    butuhSurat();
    const u = await akun.cariEmail(bersih(b.email, 120), { segar: true });
    // Jawaban sama, terdaftar atau tidak.
    if (u && u.status === 'aktif') await kirimLink(req, u, 'reset').catch((e) => console.error('reset:', e.message));
    return json(200, { pesan: 'Kalau email itu terdaftar, link reset sudah dikirim.' });
  },

  async reset(req, b) {
    const t = verify(String(b.token || ''), 'reset');
    const u = t && (await akun.semua({ segar: true })).find((x) => x.id === t.uid);
    if (!u || u.status !== 'aktif' || akun.sidikSandi(u) !== t.h) throw galat(400, 'Link reset sudah dipakai atau kedaluwarsa. Minta link baru.');
    await akun.ubah(u.id, { sandi: await akun.hashSandi(akun.cekSandiBaru(b.sandi)), versi: u.versi + 1, gagal: 0, kunci: 0 });
    return json(200, { pesan: 'Password diganti. Silakan masuk.' });
  },
};

export const POST = wrap(async (req) => {
  const aksi = aksiOf(req);
  const body = await readJson(req, 4096);
  if (aksi === 'logout') return json(200, { ok: true }, { 'set-cookie': buatCookie(req, 'sesi', '', 0) });
  if (!AKSI[aksi]) throw galat(404, 'Tidak ada');
  if (cfg().secret.length < 16) throw galat(500, 'Setelan server belum lengkap.');
  return AKSI[aksi](req, body);
});
