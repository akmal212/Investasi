// Perbarui harga, atau ubah info satu aset (harga manual, tautan reksa dana, kupon, jatuh tempo).
import { wrap, json, readJson, galat } from '../lib/http.mjs';
import { wajibLogin } from '../lib/sesi.mjs';
import { bukaDb } from '../lib/koneksi.mjs';
import { gabungAset, isObligasi, tanggalValid, waktuJakarta } from '../lib/hitung.mjs';
import { perbaruiHarga, snapshot } from '../lib/perbarui.mjs';

async function ubahAset(db, body) {
  const data = await db.baca();
  const aset = gabungAset(data.transaksi, data.aset);
  const a = aset.find((x) => x.kode === body.kode);
  if (!a) throw galat(404, 'Aset tidak ditemukan');

  if (body.harga != null && body.harga !== '') {
    const harga = Number(body.harga);
    if (a.jenis !== 'Obligasi FR') throw galat(400, 'Harga manual hanya untuk obligasi FR');
    if (!(harga > 0 && harga < 300)) throw galat(400, 'Harga dalam % par, mis. 98.5');
    Object.assign(a, { harga, tanggalHarga: waktuJakarta().tanggal, sumberHarga: 'manual' });
  }
  if (a.jenis === 'Reksa Dana' && /^\d{1,7}$/.test(body.idSumber)) {
    // Harga diisi dari Pasardana saat diperbarui di bawah.
    Object.assign(a, { idSumber: String(body.idSumber), nama: String(body.nama || a.nama).slice(0, 120), harga: 0 });
  }
  if (isObligasi(a.jenis)) {
    if (body.kupon != null) {
      const k = body.kupon === '' ? '' : Number(body.kupon);
      if (k !== '' && !(k >= 0 && k < 100)) throw galat(400, 'Kupon tidak valid');
      a.kupon = k;
    }
    if (body.jatuhTempo != null) {
      if (body.jatuhTempo && !tanggalValid(body.jatuhTempo)) throw galat(400, 'Jatuh tempo tidak valid');
      a.jatuhTempo = body.jatuhTempo;
    }
  }
  await db.tulis('Aset', aset);
}

export const POST = wrap(async (req) => {
  const user = await wajibLogin(req);
  const body = await readJson(req, 4096);
  const db = await bukaDb(user);

  if (body.aksi === 'aset') {
    await ubahAset(db, body);
    const r = body.idSumber ? await perbaruiHarga(db, [body.kode]) : { failed: [] };
    return json(200, { ok: true, peringatan: r.failed[0] || '' });
  }
  if (body.aksi === 'perbarui') {
    const r = await perbaruiHarga(db);
    await snapshot(db);
    return json(200, r);
  }
  throw galat(400, 'Aksi tidak dikenal');
});
