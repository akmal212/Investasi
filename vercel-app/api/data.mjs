import { wrap, json } from '../lib/http.mjs';
import { wajibLogin } from '../lib/auth.mjs';
import { bukaDb } from '../lib/koneksi.mjs';
import { susunAset } from '../lib/hitung.mjs';

export const GET = wrap(async (req) => {
  const email = wajibLogin(req);
  const db = await bukaDb(email);
  const data = await db.baca();
  const kurs = Number(data.info.kurs) || 0;
  const urut = (t) => t.tanggal + ' ' + t.jam;
  return json(200, {
    email, sheetUrl: db.url, generatedAt: Date.now(), kurs,
    assets: susunAset(data.transaksi, data.aset, kurs),
    transactions: [...data.transaksi].sort((a, b) => urut(b).localeCompare(urut(a))).slice(0, 500),
    history: data.riwayat
      .map((h) => [Date.parse(h.tanggal + 'T19:00:00+07:00'), h.total, h.modal])
      .filter((h) => !isNaN(h[0])).sort((a, b) => a[0] - b[0]),
  });
});
