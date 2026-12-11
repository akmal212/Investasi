// Dipanggil Vercel Cron sekali sehari. ?cek=1 hanya menguji semua sumber harga (tanpa Google).
import { wrap, json, urlOf, galat } from '../lib/http.mjs';
import { cfg } from '../lib/env.mjs';
import { same } from '../lib/auth.mjs';
import { ambilKoneksi } from '../lib/koneksi.mjs';
import { buka } from '../lib/db.mjs';
import { perbaruiHarga, snapshot } from '../lib/perbarui.mjs';
import { hargaYahoo, kursUsd, cariReksadana, dataPhei, dataDjppr } from '../lib/sumber.mjs';

async function cekSumber() {
  const uji = {
    'Yahoo BBCA.JK': () => hargaYahoo('BBCA.JK'),
    'Yahoo QQQM': () => hargaYahoo('QQQM'),
    'Kurs USD/IDR': kursUsd,
    Pasardana: async () => (await cariReksadana('Majoris Pasar Uang'))[0],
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
  const { cronSecret, allowed } = cfg();
  if (!cronSecret || !same(req.headers.get('authorization') || '', 'Bearer ' + cronSecret)) throw galat(401, 'Tidak diizinkan');
  if (urlOf(req).searchParams.get('cek')) return json(200, await cekSumber());

  const hasil = [];
  for (const email of allowed) {
    try {
      const conn = await ambilKoneksi(email);
      if (!conn) continue;
      const db = buka(conn);
      const r = await perbaruiHarga(db);
      hasil.push({ ...r, snapshot: await snapshot(db) });
    } catch (e) {
      console.error(e);
      hasil.push({ error: e.message });
    }
  }
  console.log('cron', JSON.stringify(hasil));
  return json(hasil.some((h) => h.error) ? 500 : 200, { hasil });
});
