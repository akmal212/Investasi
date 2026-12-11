// Dipanggil Vercel Cron sekali sehari. ?cek=1 hanya menguji semua sumber harga (tanpa Google).
import { wrap, json, urlOf, galat } from '../lib/http.mjs';
import { cfg } from '../lib/env.mjs';
import { same } from '../lib/auth.mjs';
import { ambilPemilik, bukaDb } from '../lib/koneksi.mjs';
import { semua } from '../lib/akun.mjs';
import { perbaruiHarga, snapshot, buatSumber } from '../lib/perbarui.mjs';
import { hargaYahoo, kursUsd, cariReksadana, riwayatReksadana, dataPhei, dataDjppr } from '../lib/sumber.mjs';

async function cekSumber() {
  const uji = {
    'Yahoo BBCA.JK': () => hargaYahoo('BBCA.JK'),
    'Yahoo QQQM': () => hargaYahoo('QQQM'),
    'Kurs USD/IDR': kursUsd,
    Pasardana: async () => (await cariReksadana('Majoris Pasar Uang'))[0],
    'Riwayat NAB Pasardana': async () => ({ titik: (await riwayatReksadana('3519', '1mo')).titik.length }),
    PHEI: async () => { const p = await dataPhei(); return { tanggal: p.tanggal, seri: Object.keys(p.seri).length }; },
    DJPPR: async () => ({ seri: Object.keys(await dataDjppr()).length }),
  };
  const out = {};
  for (const [nama, fn] of Object.entries(uji)) {
    try { out[nama] = { ok: true, hasil: await fn() }; }
    catch (e) { out[nama] = { ok: false, pesan: e.message }; }
  }
  return out;
}

export const GET = wrap(async (req) => {
  const { cronSecret } = cfg();
  if (!cronSecret || !same(req.headers.get('authorization') || '', 'Bearer ' + cronSecret)) throw galat(401, 'Tidak diizinkan');
  if (urlOf(req).searchParams.get('cek')) return json(200, await cekSumber());

  const hasil = [], sumber = buatSumber();
  const users = await ambilPemilik() ? (await semua({ segar: true })).filter((u) => u.status === 'aktif' && u.sheetId) : [];
  for (const u of users) {
    try {
      const db = await bukaDb(u);
      const r = await perbaruiHarga(db, undefined, sumber);
      hasil.push({ updated: r.updated, gagal: r.failed.length, snapshot: await snapshot(db) });
    } catch (e) {
      console.error(u.username, e);
      hasil.push({ error: e.message });
    }
  }
  console.log('cron', JSON.stringify(hasil));
  return json(hasil.some((h) => h.error) ? 500 : 200, { hasil });
});
