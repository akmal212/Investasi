// Riwayat harga untuk halaman detail & grafik mini. Obligasi tidak punya riwayat publik.
import { wrap, json, urlOf, galat } from '../lib/http.mjs';
import { wajibLogin } from '../lib/sesi.mjs';
import { riwayatYahoo, riwayatReksadana } from '../lib/sumber.mjs';

export const GET = wrap(async (req) => {
  await wajibLogin(req);
  const q = urlOf(req).searchParams;
  const jenis = q.get('jenis'), kode = q.get('kode') || '', id = q.get('id') || '';
  const rentang = ['1mo', '3mo', '1y'].includes(q.get('rentang')) ? q.get('rentang') : '1mo';
  const cache = { 'cache-control': 'private, max-age=900' };

  try {
    if (jenis === 'Reksa Dana') {
      if (!/^\d{1,7}$/.test(id)) throw galat(400, 'Reksa dana belum ditautkan');
      return json(200, { tipe: 'garis', ...await riwayatReksadana(id, rentang) }, cache);
    }
    if (!['Saham ID', 'Saham US', 'ETF'].includes(jenis) || !/^[A-Z0-9][A-Z0-9.-]{0,14}$/.test(kode)) throw galat(400, 'Grafik tidak tersedia');
    const symbol = jenis === 'Saham ID' ? kode + '.JK' : kode.replace(/\./g, '-');
    return json(200, { tipe: 'lilin', ...await riwayatYahoo(symbol, rentang) }, cache);
  } catch (e) {
    throw e.status ? e : galat(502, e.message);
  }
});
