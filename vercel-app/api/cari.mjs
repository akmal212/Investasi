// Pencarian untuk form: ?q=nama reksa dana, atau ?seri=1 untuk daftar seri obligasi.
import { wrap, json, urlOf, galat } from '../lib/http.mjs';
import { wajibLogin } from '../lib/sesi.mjs';
import { cariReksadana, dataPhei, dataDjppr } from '../lib/sumber.mjs';

export const GET = wrap(async (req) => {
  await wajibLogin(req);
  const q = urlOf(req).searchParams;

  if (q.get('seri')) {
    const [phei, djppr] = await Promise.allSettled([dataPhei(), dataDjppr()]);
    const seri = {};
    if (phei.value) for (const [kode, s] of Object.entries(phei.value.seri)) seri[kode] = { kupon: s.kupon, harga: s.harga };
    if (djppr.value) for (const [kode, s] of Object.entries(djppr.value)) seri[kode] ||= { kupon: s.kupon };
    return json(200, { seri });
  }

  const nama = (q.get('q') || '').trim().slice(0, 80);
  if (nama.length < 3) return json(200, { hasil: [] });
  try { return json(200, { hasil: await cariReksadana(nama) }); }
  catch (e) { throw galat(502, e.message); }
});
