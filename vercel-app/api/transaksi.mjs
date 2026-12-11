import crypto from 'node:crypto';
import { wrap, json, readJson, galat } from '../lib/http.mjs';
import { wajibLogin } from '../lib/auth.mjs';
import { bukaDb } from '../lib/koneksi.mjs';
import { validasiTransaksi, posisi, unitDipegang, gabungAset, JENIS_LIST } from '../lib/hitung.mjs';
import { bacaTransaksiCsv } from '../lib/csv.mjs';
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
const petaJenis = (data) => new Map([...data.aset, ...data.transaksi].map((x) => [x.kode, x.jenis]));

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
  if (p.jualUnit > p.beliUnit + 1e-9) {
    const punya = unitDipegang(posisi(lain).get(v.kode));
    throw galat(400, v.tipe === 'Jual' ? `Unit yang dipegang hanya ${punya}` : 'Unit beli jadi lebih kecil dari yang sudah dijual');
  }

  if (!idLama) await db.tambahTransaksi([t]);
  else if (!await db.ubahTransaksi(t)) throw galat(404, 'Transaksi tidak ditemukan');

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
  try { peringatan = (await perbaruiHarga(db, [v.kode])).failed[0] || ''; }
  catch (e) { console.error(e); peringatan = 'Harga belum bisa diambil'; }
  return json(200, { ok: true, peringatan });
}

async function impor(db, body) {
  const hasil = bacaTransaksiCsv(body.csv, JENIS_LIST);
  const data = await db.baca();
  const kunci = (t) => [t.tanggal, t.jam, t.tipe, t.kode, t.unit, t.nominal].join('|');
  const ids = new Set(data.transaksi.map((t) => t.id)), isi = new Set(data.transaksi.map(kunci));
  const jenis = petaJenis(data);
  const baru = [], galatBaris = [];
  let duplikat = 0;

  for (const h of hasil) {
    if (!h.ok) { galatBaris.push({ nomor: h.nomor, pesan: h.error }); continue; }
    // Baris ber-ID dicek lewat ID; tanpa ID lewat isinya.
    if (h.id ? ids.has(h.id) : isi.has(kunci(h.value))) { duplikat++; continue; }
    const salah = cekJenis(jenis, h.value);
    if (salah) { galatBaris.push({ nomor: h.nomor, pesan: salah }); continue; }
    const t = baris(h.value, h.id || idBaru());
    ids.add(t.id);
    baru.push(t);
  }

  const simpan = body.simpan === true;
  if (simpan && baru.length) {
    await db.tambahTransaksi(baru);
    await db.tulis('Aset', gabungAset([...data.transaksi, ...baru], data.aset));
  }
  return json(200, { baru: baru.length, duplikat, galat: galatBaris.slice(0, 30), jumlahGalat: galatBaris.length, contoh: baru.slice(0, 5), tersimpan: simpan });
}

export const POST = wrap(async (req) => {
  const email = wajibLogin(req);
  const body = await readJson(req);
  const db = await bukaDb(email);
  if (body.aksi === 'tambah') return simpan(db, body, '');
  if (body.aksi === 'ubah') {
    if (!body.id) throw galat(400, 'Baris ini diketik manual tanpa ID. Ubah langsung di spreadsheet.');
    return simpan(db, body, String(body.id));
  }
  if (body.aksi === 'impor') return impor(db, body);
  if (body.aksi === 'hapus') {
    const id = String(body.id || '').trim();
    if (!id) throw galat(400, 'Baris ini diketik manual tanpa ID. Hapus langsung di spreadsheet.');
    if (!await db.hapusTransaksi(id)) throw galat(404, 'Transaksi tidak ditemukan');
    return json(200, { ok: true });
  }
  throw galat(400, 'Aksi tidak dikenal');
});
