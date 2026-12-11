import crypto from 'node:crypto';
import { wrap, json, readJson, galat } from '../lib/http.mjs';
import { wajibLogin } from '../lib/sesi.mjs';
import { bukaDb, ambilPemilik, folderUser } from '../lib/koneksi.mjs';
import { folder, unggah } from '../lib/drive.mjs';
import { validasiTransaksi, validasiTarget, posisi, unitDipegang, gabungAset, toleransi, waktuJakarta } from '../lib/hitung.mjs';
import { bacaFile } from '../lib/impor/index.mjs';
import { perbaruiHarga } from '../lib/perbarui.mjs';

const idBaru = () => 'T' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
const baris = (v, id) => ({ id, tanggal: v.tanggal, jam: v.jam, tipe: v.tipe, jenis: v.jenis, kode: v.kode, nama: v.nama, unit: v.unit, nominal: v.nominal, catatan: v.catatan });

// Satu kode hanya boleh punya satu jenis.
function cekJenis(jenisPerKode, v) {
  const lama = jenisPerKode.get(v.kode);
  if (lama && lama !== v.jenis) return `${v.kode} sudah tercatat sebagai ${lama}`;
  jenisPerKode.set(v.kode, v.jenis);
  return '';
}
const petaJenis = (data) => new Map([...data.aset, ...data.transaksi.filter((t) => t.tipe !== 'Dividen')].map((x) => [x.kode, x.jenis]));

// Tambah transaksi baru, atau ubah yang ID-nya diberikan.
async function simpan(db, body, idLama) {
  const r = validasiTransaksi(body);
  if (!r.ok) throw galat(400, r.error);
  const v = r.value, data = await db.baca();
  if (idLama && !data.transaksi.some((t) => t.id === idLama)) throw galat(404, 'Transaksi tidak ditemukan');
  const lain = data.transaksi.filter((t) => t.id !== idLama);

  const salah = cekJenis(petaJenis({ aset: idLama ? [] : data.aset, transaksi: lain }), v);
  if (salah) throw galat(400, salah);
  const t = baris(v, idLama || idBaru());
  const semua = [...lain, t];
  // Total beli harus tetap menutupi total jual (termasuk saat transaksi beli diubah).
  const p = posisi(semua).get(v.kode);
  if (p && p.jualUnit > p.beliUnit + toleransi(v.jenis)) {
    const punya = unitDipegang(posisi(lain).get(v.kode));
    throw galat(400, v.tipe === 'Jual' ? `Unit yang dipegang hanya ${punya}` : 'Unit beli jadi lebih kecil dari yang sudah dijual');
  }

  if (!idLama) await db.tambahTransaksi([t]);
  else if (!await db.ubahTransaksi(t)) throw galat(404, 'Transaksi tidak ditemukan');
  if (v.tipe === 'Dividen') return json(200, { ok: true, peringatan: '' });   // pemasukan tidak mengubah aset

  const aset = gabungAset(semua, data.aset);
  const a = aset.find((x) => x.kode === v.kode);
  a.jenis = v.jenis;
  // Info tambahan dari form hanya mengisi yang masih kosong.
  if (v.idSumber && !a.idSumber) Object.assign(a, { idSumber: v.idSumber, nama: v.nama || a.nama, mataUang: v.mataUang || 'IDR' });
  if (v.kupon !== '' && a.kupon === '') a.kupon = v.kupon;
  if (v.jatuhTempo && !a.jatuhTempo) a.jatuhTempo = v.jatuhTempo;
  if (v.nama && a.nama === a.kode) a.nama = v.nama;
  await db.tulis('Aset', aset);

  // Transaksi sudah tersimpan; gagal ambil harga tidak boleh dianggap gagal simpan.
  let peringatan = '';
  try {
    const r = await perbaruiHarga(db, [v.kode]);
    peringatan = r.failed[0] || (r.belum.length ? `${v.kode} belum ada di bursa. Cek kodenya kalau bukan saham IPO.` : '');
  }
  catch (e) { console.error(e); peringatan = 'Harga belum bisa diambil'; }
  return json(200, { ok: true, peringatan });
}

// Simpan file asli ke Data/<username>/Impor.
async function arsipkan(user, buffer, sumber) {
  const p = await ambilPemilik();
  const pdf = sumber === 'Bibit';
  await unggah(p.refreshToken, {
    nama: `${waktuJakarta().tanggal} ${sumber}.${pdf ? 'pdf' : 'csv'}`, mime: pdf ? 'application/pdf' : 'text/csv', buffer,
    parent: await folder(p.refreshToken, 'Impor', await folderUser(p, user)),
  });
}

// Pratinjau (simpan: false) atau simpan isi file. File yang sama aman diunggah ulang.
async function impor(db, body, user) {
  const buffer = body.file ? Buffer.from(String(body.file), 'base64') : Buffer.from(String(body.csv || ''), 'utf8');
  const data = await db.baca();
  const jenis = petaJenis(data);
  const hasil = await bacaFile(buffer, jenis);

  const kunci = (t) => [t.tanggal, t.jam, t.tipe, t.kode, t.unit, t.nominal].join('|');
  const mirip = (t) => [t.tanggal, t.tipe, t.kode, Math.round(t.nominal)].join('|');
  const adaId = new Map(data.transaksi.filter((t) => t.id).map((t) => [t.id, t]));
  const adaIsi = new Set(data.transaksi.map(kunci));
  // transaksi yang bukan dari file serupa (diketik manual) supaya tidak dobel
  const manual = new Set(data.transaksi.filter((t) => !/^(BB|PL)-/.test(t.id)).map(mirip));
  const baru = [], ubah = [], galatBaris = [...hasil.galat];
  let duplikat = 0, miripLama = 0;

  for (const h of hasil.transaksi) {
    const { nomor = 0, id, ...v } = h;
    const lama = id && adaId.get(id);
    if (lama) {
      // mis. IPO yang refund-nya baru muncul di ekspor berikutnya
      if (hasil.sumber !== 'CSV' && (Math.abs(lama.unit - v.unit) > 1e-9 || Math.abs(lama.nominal - v.nominal) > 1)) ubah.push({ ...lama, unit: v.unit, nominal: v.nominal });
      else duplikat++;
      continue;
    }
    // Baris ber-ID dicek lewat ID; tanpa ID lewat isinya.
    if (!id && adaIsi.has(kunci(v))) { duplikat++; continue; }
    if (hasil.sumber !== 'CSV' && manual.has(mirip(v))) { miripLama++; if (body.ikutMirip !== true) continue; }
    const salah = v.tipe === 'Dividen' ? '' : cekJenis(jenis, v);
    if (salah) { galatBaris.push({ nomor, pesan: salah }); continue; }
    const t = baris(v, id || idBaru());
    adaId.set(t.id, t);
    baru.push(t);
  }

  const semua = [...data.transaksi, ...baru];
  for (const [kode, p] of posisi(semua)) {
    if (p.jualUnit > p.beliUnit + toleransi(p.jenis)) galatBaris.push({ nomor: 0, pesan: `${kode}: jual lebih banyak dari beli. Mungkin riwayat belinya di luar rentang file.` });
  }

  const catatan = [...hasil.catatan];
  if (miripLama) catatan.push(`${miripLama} baris mirip transaksi yang sudah kamu catat manual${body.ikutMirip === true ? ', tetap ikut disimpan.' : ', dilewati.'}`);
  const blok = galatBaris.some((g) => g.fatal);
  const simpan = body.simpan === true && !blok;
  if (body.simpan === true && blok) throw galat(400, 'Total tidak cocok dengan file, jadi tidak disimpan.');
  if (simpan && (baru.length || ubah.length)) {
    await db.tambahTransaksi(baru);
    for (const t of ubah) await db.ubahTransaksi(t);
    await db.tulis('Aset', gabungAset(semua, data.aset));
    await arsipkan(user, buffer, hasil.sumber).catch((e) => console.error('arsip impor:', e.message));
  }
  return json(200, {
    sumber: hasil.sumber, baru: baru.length, diubah: ubah.length, duplikat, mirip: miripLama, blok, catatan,
    galat: galatBaris.slice(0, 30), jumlahGalat: galatBaris.length, contoh: baru.slice(-5).reverse(), tersimpan: simpan,
  });
}

export const POST = wrap(async (req) => {
  const user = await wajibLogin(req);
  const body = await readJson(req, 4 * 1024 * 1024);
  const db = await bukaDb(user);
  if (body.aksi === 'tambah') return simpan(db, body, '');
  if (body.aksi === 'ubah') {
    if (!body.id) throw galat(400, 'Baris ini diketik manual tanpa ID. Ubah langsung di spreadsheet.');
    return simpan(db, body, String(body.id));
  }
  if (body.aksi === 'target') {
    const r = validasiTarget(body);
    if (!r.ok) throw galat(400, r.error);
    const { info } = await db.baca();
    info.target = JSON.stringify(r.value);
    await db.tulis('Info', Object.entries(info));
    return json(200, { ok: true });
  }
  if (body.aksi === 'impor') return impor(db, body, user);
  if (body.aksi === 'hapus') {
    const id = String(body.id || '').trim();
    if (!id) throw galat(400, 'Baris ini diketik manual tanpa ID. Hapus langsung di spreadsheet.');
    if (!await db.hapusTransaksi(id)) throw galat(404, 'Transaksi tidak ditemukan');
    return json(200, { ok: true });
  }
  throw galat(400, 'Aksi tidak dikenal');
});
