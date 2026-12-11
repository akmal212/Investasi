// Ambil harga terbaru dan simpan ke tab Aset; snapshot harian ke tab Riwayat.
import { gabungAset, posisi, unitDipegang, susunAset, ringkas, waktuJakarta } from './hitung.mjs';
import { hargaYahoo, kursUsd, navReksadana, cariReksadana, dataPhei, dataDjppr, seriBaku } from './sumber.mjs';

export const BELUM_ADA = 'belum ada di bursa';
const KUPON_MENGAMBANG = /^(SBR|ST|SWR)/;

// Sekali panggil per sumber (dan per simbol) walaupun dipakai banyak aset atau banyak user.
export function buatSumber() {
  const memo = new Map();
  const sekali = (kunci, fn) => { if (!memo.has(kunci)) memo.set(kunci, fn()); return memo.get(kunci); };
  return {
    phei: () => sekali('phei', dataPhei),
    djppr: () => sekali('djppr', dataDjppr),
    kurs: () => sekali('kurs', kursUsd),
    yahoo: (s) => sekali('y:' + s, () => hargaYahoo(s)),
  };
}

async function perbaruiSatu(a, sumber) {
  const hariIni = waktuJakarta().tanggal;

  if (a.jenis === 'Saham ID' || a.jenis === 'Saham US' || a.jenis === 'ETF') {
    const symbol = a.jenis === 'Saham ID' ? a.kode + '.JK' : a.kode.replace(/\./g, '-');
    let h;
    try { h = await sumber.yahoo(symbol); }
    catch (e) {
      // 404 pada aset yang belum pernah punya harga: IPO belum tercatat (atau salah kode)
      if (e.kode !== 404 || a.harga > 0) throw e;
      return Object.assign(a, { sumberHarga: BELUM_ADA });
    }
    return Object.assign(a, { harga: h.harga, tanggalHarga: h.tanggal, sumberHarga: 'Yahoo' });
  }

  if (a.jenis === 'Reksa Dana') {
    let f;
    if (a.idSumber) f = await navReksadana(a.idSumber, a.nama);
    else {
      // Data lama (tanpa ID): tautkan otomatis hanya kalau tidak ambigu.
      const list = await cariReksadana(a.kode);
      f = list.find((x) => x.nama.toLowerCase() === a.kode.toLowerCase()) || (list.length === 1 && list[0]);
      if (!f) throw new Error('pilih reksa dananya dulu (tombol atur di halaman aset)');
    }
    return Object.assign(a, { idSumber: f.id, nama: f.nama, mataUang: f.mataUang, harga: f.nab, tanggalHarga: f.tanggal, sumberHarga: 'Pasardana' });
  }

  const seri = seriBaku(a.kode);

  if (a.jenis === 'Obligasi FR') {
    const phei = await sumber.phei();
    const s = phei.seri[seri];
    if (!s) {
      if (!(a.harga > 0)) throw new Error('bukan seri benchmark PHEI, isi harga manual (ketuk asetnya)');
      return null;                                       // harga manual tetap dipakai
    }
    if (a.kupon === '') a.kupon = s.kupon;
    return Object.assign(a, { harga: s.harga, tanggalHarga: phei.tanggal || hariIni, sumberHarga: 'PHEI' });
  }

  // SBN Ritel: dinilai par; harga PHEI hanya info.
  Object.assign(a, { harga: 100, tanggalHarga: hariIni, sumberHarga: 'par' });
  if (KUPON_MENGAMBANG.test(seri)) {
    const k = (await sumber.djppr())[seri];
    if (k) a.kupon = k.kupon;
    else if (a.kupon === '') throw new Error('kupon ' + seri + ' tidak ada di DJPPR (tulis tenornya, mis. SBR014T2)');
  } else {
    const s = (await sumber.phei()).seri[seri];
    a.hargaPasar = s ? s.harga : '';
    if (s && a.kupon === '') a.kupon = s.kupon;
  }
  return a;
}

// hanya = daftar kode (opsional). Mengembalikan {updated, failed[], belum[]}
export async function perbaruiHarga(db, hanya, sumber = buatSumber()) {
  const data = await db.baca();
  const aset = gabungAset(data.transaksi, data.aset);
  const pos = posisi(data.transaksi);
  const target = aset.filter((a) => unitDipegang(pos.get(a.kode)) > 0 && (!hanya || hanya.includes(a.kode)));
  const failed = [], belum = [];
  let updated = 0;

  // Berurutan supaya tidak memicu pembatasan (rate limit) di sumbernya.
  for (const a of target) {
    try {
      const baru = await perbaruiSatu({ ...a }, sumber);   // salinan: gagal di tengah tidak mengubah aset
      if (!baru) continue;
      Object.assign(a, baru);
      if (a.sumberHarga === BELUM_ADA) belum.push(a.kode); else updated++;
    } catch (e) { failed.push(a.kode + ': ' + e.message); }
  }

  const info = data.info;
  const hariIni = waktuJakarta().tanggal;
  // Paket gratis kurs diperbarui sekali sehari, jadi cukup diambil sekali sehari.
  if (info.kursDiambil !== hariIni && target.some((a) => a.mataUang === 'USD')) {
    try {
      info.kurs = await sumber.kurs();
      info.kursDiambil = hariIni;
      await db.tulis('Info', Object.entries(info));
    } catch (e) { failed.push('Kurs: ' + e.message); }
  }

  await db.tulis('Aset', aset);
  return { updated, failed, belum };
}

// Satu baris per hari; dijalankan ulang di hari yang sama = ditimpa.
export async function snapshot(db) {
  const data = await db.baca();
  const s = ringkas(susunAset(data.transaksi, data.aset, Number(data.info.kurs) || 0));
  if (!(s.total > 0)) return false;
  const k = (n) => Math.round(s.byKlass[n]?.nilai || 0);
  const tanggal = waktuJakarta().tanggal;
  await db.simpanRiwayat({ tanggal, total: Math.round(s.total), modal: Math.round(s.modal), lain: [k('Saham'), k('ETF'), k('Reksa Dana'), k('Obligasi')] });
  return true;
}
