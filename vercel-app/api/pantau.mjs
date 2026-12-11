// Tab Pantau. GET: ?cari=&kategori= | ?id=a,b | ?riwayat=id&rentang= | ?logam=1. POST: ubah watchlist.
import { wrap, json, urlOf, readJson, galat } from '../lib/http.mjs';
import { wajibLogin } from '../lib/sesi.mjs';
import { bukaDb } from '../lib/koneksi.mjs';
import { cari, daftarHarga, riwayat, idSah } from '../lib/pantau.mjs';

const MAKS = 30;

export const GET = wrap(async (req) => {
  await wajibLogin(req);
  const q = urlOf(req).searchParams;

  if (q.get('id')) {
    const ids = [...new Set(q.get('id').split(','))].filter(idSah).slice(0, MAKS + 6);
    return json(200, await daftarHarga(ids, !!q.get('segar')));
  }
  if (q.get('riwayat')) {
    const id = q.get('riwayat'), rentang = ['1mo', '3mo', '1y'].includes(q.get('rentang')) ? q.get('rentang') : '1mo';
    if (!idSah(id)) throw galat(400, 'Aset tidak dikenal');
    try { return json(200, await riwayat(id, rentang)); }
    catch (e) { throw e.status ? e : galat(502, e.message); }
  }
  const kategori = ['saham', 'rd', 'obligasi', 'logam'].includes(q.get('kategori')) ? q.get('kategori') : '';
  const kata = (q.get('cari') || '').trim().slice(0, 60);
  if (!kata && kategori !== 'obligasi' && kategori !== 'logam') return json(200, { hasil: [], gagal: [] });
  return json(200, await cari(kata, kategori));
});

export const POST = wrap(async (req) => {
  const user = await wajibLogin(req);
  const body = await readJson(req, 2048);
  if (!idSah(body.id)) throw galat(400, 'Aset tidak dikenal');
  const db = await bukaDb(user);
  const { info } = await db.baca();
  let list = [];
  try { list = JSON.parse(info.pantau).filter(idSah); } catch { }
  list = list.filter((x) => x !== body.id);
  if (body.pasang) {
    if (list.length >= MAKS) throw galat(400, 'Watchlist penuh (maksimal 30 aset).');
    list.push(body.id);
  }
  info.pantau = JSON.stringify(list);
  await db.tulis('Info', Object.entries(info));
  return json(200, { pantau: list });
});
