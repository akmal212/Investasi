// Logo situs. GET terbuka (dipakai halaman login); ganti/hapus khusus admin.
import { wrap, json, readJson, galat } from '../lib/http.mjs';
import { wajibAdmin } from '../lib/sesi.mjs';
import { simpan, baca } from '../lib/store.mjs';
import { ambilPemilik } from '../lib/koneksi.mjs';
import { unggah } from '../lib/drive.mjs';

const NAMA = 'logo.json';

export const GET = wrap(async () => {
  let logo = null;
  try { logo = JSON.parse(await baca(NAMA)); } catch { }
  if (!logo?.data) return new Response(null, { status: 404, headers: { 'cache-control': 'public, max-age=60' } });
  return new Response(Buffer.from(logo.data, 'base64'), { headers: { 'content-type': logo.mime, 'cache-control': 'public, max-age=60' } });
});

const jenisGambar = (b) => b.subarray(0, 4).toString('hex') === '89504e47' ? 'image/png'
  : b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' ? 'image/webp' : '';

export const POST = wrap(async (req) => {
  await wajibAdmin(req);
  const b = await readJson(req, 600 * 1024);
  if (b.hapus) { await simpan(NAMA, '{}'); return json(200, { pesan: 'Logo dihapus' }); }

  const buffer = Buffer.from(String(b.data || ''), 'base64');
  const mime = jenisGambar(buffer);
  if (!mime || buffer.length > 300 * 1024) throw galat(400, 'Pakai PNG atau WEBP, maksimal 300 KB.');
  await simpan(NAMA, JSON.stringify({ mime, data: buffer.toString('base64') }));
  // salinan di folder Drive
  try {
    const p = await ambilPemilik();
    await unggah(p.refreshToken, { nama: 'logo.' + mime.split('/')[1], parent: p.akar, mime, buffer });
  } catch (e) { console.error('logo ke Drive:', e.message); }
  return json(200, { pesan: 'Logo diganti' });
});
