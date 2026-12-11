import { wrap, json, urlOf, galat } from '../lib/http.mjs';
import { wajibLogin } from '../lib/sesi.mjs';
import { bukaDb, ambilPemilik } from '../lib/koneksi.mjs';
import { semua } from '../lib/akun.mjs';
import { susunAset } from '../lib/hitung.mjs';

export const GET = wrap(async (req) => {
  const saya = await wajibLogin(req);
  // Admin boleh melihat portofolio anggota (hanya baca: semua aksi tulis selalu ke data sendiri).
  const id = urlOf(req).searchParams.get('user');
  let target = saya;
  if (id && id !== saya.id) {
    if (!saya.admin) throw galat(403, 'Khusus admin.');
    target = (await semua()).find((u) => u.id === id);
    if (!target) throw galat(404, 'Akun tidak ditemukan');
  }
  const db = await bukaDb(target);
  const pemilik = await ambilPemilik();
  const data = await db.baca();
  const kurs = Number(data.info.kurs) || 0;
  const urut = (t) => t.tanggal + ' ' + t.jam;
  let sasaran = null;
  try { sasaran = JSON.parse(data.info.target); } catch { }
  let pantau = [];
  try { pantau = JSON.parse(data.info.pantau); } catch { }
  return json(200, {
    email: saya.email, nama: saya.nama, admin: saya.admin, generatedAt: Date.now(), kurs,
    sheetUrl: pemilik.email === saya.email ? db.url : '',
    lihat: target === saya ? null : { id: target.id, nama: target.nama },
    assets: susunAset(data.transaksi, data.aset, kurs),
    transactions: [...data.transaksi].sort((a, b) => urut(b).localeCompare(urut(a))).slice(0, 2000),
    target: sasaran,
    pantau: Array.isArray(pantau) ? pantau : [],
    history: data.riwayat
      .map((h) => [Date.parse(h.tanggal + 'T19:00:00+07:00'), h.total, h.modal])
      .filter((h) => !isNaN(h[0])).sort((a, b) => a[0] - b[0]),
  });
});
