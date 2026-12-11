// Admin: daftar anggota, aktif/nonaktif, kirim reset password.
import { wrap, json, readJson, originOf, galat } from '../lib/http.mjs';
import { wajibAdmin } from '../lib/sesi.mjs';
import { sign } from '../lib/auth.mjs';
import * as akun from '../lib/akun.mjs';
import { suratAktif, kirimSurat } from '../lib/surat.mjs';

export const GET = wrap(async (req) => {
  const saya = await wajibAdmin(req);
  const list = await akun.semua({ segar: true });
  return json(200, {
    anggota: list.map((u) => ({
      id: u.id, nama: u.nama, username: u.username, email: u.email, status: u.status, masuk: u.masuk,
      admin: akun.adminEmail(u.email), saya: u.id === saya.id,
    })),
  });
});

export const POST = wrap(async (req) => {
  const saya = await wajibAdmin(req);
  const b = await readJson(req, 1024);
  const u = (await akun.semua({ segar: true })).find((x) => x.id === b.id);
  if (!u) throw galat(404, 'Akun tidak ditemukan');

  if (b.aksi === 'status') {
    if (u.id === saya.id || akun.adminEmail(u.email)) throw galat(400, 'Akun admin tidak bisa dinonaktifkan.');
    const aktif = b.status === 'aktif';
    await akun.ubah(u.id, { status: aktif ? 'aktif' : 'nonaktif', versi: u.versi + 1 });
    return json(200, { pesan: u.nama + (aktif ? ' diaktifkan' : ' dinonaktifkan') });
  }
  if (b.aksi === 'reset') {
    const link = originOf(req) + '/#/reset/' + sign({ p: 'reset', uid: u.id, h: akun.sidikSandi(u) }, 3600);
    if (!suratAktif()) return json(200, { pesan: 'Email belum disetel. Salin link ini dan kirim sendiri.', link });
    await kirimSurat(u.email, 'Reset password Investasi', `Halo ${u.nama},\n\nAdmin mengirim link untuk membuat password baru (berlaku 60 menit):\n${link}`);
    return json(200, { pesan: 'Link reset dikirim ke ' + u.email });
  }
  throw galat(400, 'Aksi tidak dikenal');
});
