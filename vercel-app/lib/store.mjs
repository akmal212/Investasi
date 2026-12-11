// Simpanan kecil milik situs (Vercel Blob, private). Saat tes lokal: folder LOCAL_STORE_DIR.
import fs from 'node:fs/promises';
import path from 'node:path';

export async function simpan(nama, teks) {
  const dir = process.env.LOCAL_STORE_DIR;
  if (dir) {
    await fs.mkdir(dir, { recursive: true });
    return fs.writeFile(path.join(dir, nama), teks);
  }
  const { put } = await import('@vercel/blob');
  await put(nama, teks, { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json' });
}

export async function baca(nama) {
  const dir = process.env.LOCAL_STORE_DIR;
  if (dir) {
    try { return await fs.readFile(path.join(dir, nama), 'utf8'); } catch { return null; }
  }
  const { get } = await import('@vercel/blob');
  const r = await get(nama, { access: 'private', useCache: false });
  return r && r.statusCode === 200 ? new Response(r.stream).text() : null;
}
