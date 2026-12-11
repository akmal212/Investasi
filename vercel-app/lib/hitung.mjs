// Logika murni (tanpa jaringan), diteruskan dari apps-script/Hitung.gs.

export const JENIS_LIST = ['Saham ID', 'Saham US', 'ETF', 'Reksa Dana', 'Obligasi FR', 'SBN Ritel'];
const EPS = 1e-9;

export const isObligasi = (jenis) => jenis === 'Obligasi FR' || jenis === 'SBN Ritel';
const isUsTicker = (jenis) => jenis === 'Saham US' || jenis === 'ETF';

export function klassOf(jenis) {
  if (jenis === 'Saham ID' || jenis === 'Saham US') return 'Saham';
  if (isObligasi(jenis)) return 'Obligasi';
  return jenis === 'ETF' || jenis === 'Reksa Dana' ? jenis : 'Lainnya';
}

// Nilai dalam Rupiah. price = harga asli (USD / Rp / % par). Harga atau kurs belum ada → pakai modal.
export function nilaiRupiah(jenis, unit, price, kurs, modal, mataUang) {
  if (!(price > 0)) return modal;
  if (isObligasi(jenis)) return unit * price / 100;
  if (mataUang === 'USD') return kurs > 0 ? unit * price * kurs : modal;
  return unit * price;
}

// Estimasi kupon per bulan, belum dipotong pajak.
export const kuponPerBulan = (unit, kuponPct) => unit * (kuponPct / 100) / 12;

export function ringkas(assets) {
  const out = { total: 0, modal: 0, byKlass: {} };
  for (const a of assets) {
    out.total += a.nilai;
    out.modal += a.modal;
    const k = out.byKlass[a.klass] ||= { nilai: 0, modal: 0 };
    k.nilai += a.nilai;
    k.modal += a.modal;
  }
  return out;
}

// Tanggal & jam sekarang di Jakarta, apa pun zona waktu server.
export function waktuJakarta(date = new Date()) {
  const s = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta', dateStyle: 'short', timeStyle: 'short' }).format(date);
  return { tanggal: s.slice(0, 10), jam: s.slice(11, 16) };
}

export function tanggalValid(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
  return d.toISOString().slice(0, 10) === s;
}

export const kodeBaku = (jenis, kode) => {
  const k = String(kode || '').trim().replace(/\s+/g, ' ');
  return jenis === 'Reksa Dana' ? k : k.toUpperCase();
};

// Normalisasi & validasi input transaksi. Mengembalikan {ok, error, value}
export function validasiTransaksi(inp = {}) {
  const e = (error) => ({ ok: false, error });
  const tipe = ['Jual', 'Dividen'].includes(inp.tipe) ? inp.tipe : 'Beli';
  const jenis = String(inp.jenis || '');
  const dividen = tipe === 'Dividen';   // pemasukan saja, tidak mengubah unit
  if (!JENIS_LIST.includes(jenis) && !(dividen && jenis === 'Kas')) return e('Jenis tidak valid');

  const kode = kodeBaku(jenis, inp.kode);
  if (!kode || kode.length > 80) return e('Kode/nama wajib diisi');

  const unit = Number(inp.unit), nominal = Number(inp.nominal);
  if (!dividen && (!(unit > 0) || !isFinite(unit))) return e('Unit harus lebih dari 0');
  if (!(nominal > 0) || !isFinite(nominal)) return e('Nominal harus lebih dari 0');

  if (!tanggalValid(inp.tanggal)) return e('Tanggal tidak valid');
  const jam = String(inp.jam || '00:00');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(jam)) return e('Jam tidak valid');

  let kupon = '', jatuhTempo = '';
  if (isObligasi(jenis)) {
    if (inp.kupon !== '' && inp.kupon != null) {
      kupon = Number(inp.kupon);
      if (!(kupon >= 0 && kupon < 100)) return e('Kupon tidak valid');
    }
    if (inp.jatuhTempo) {
      if (!tanggalValid(inp.jatuhTempo)) return e('Jatuh tempo tidak valid');
      jatuhTempo = inp.jatuhTempo;
    }
  }
  const idSumber = jenis === 'Reksa Dana' && /^\d{1,7}$/.test(inp.idSumber) ? String(inp.idSumber) : '';

  return {
    ok: true,
    value: {
      tipe, jenis, kode, unit: dividen ? 0 : unit, nominal, tanggal: inp.tanggal, jam, kupon, jatuhTempo, idSumber,
      nama: String(inp.nama || '').trim().slice(0, 120),
      mataUang: idSumber && inp.mataUang === 'USD' ? 'USD' : '',
      catatan: String(inp.catatan || '').trim().slice(0, 200),
    },
  };
}

const KELAS_TARGET = ['Saham', 'ETF', 'Reksa Dana', 'Obligasi'];

// Target nilai total + porsi per jenis (persen). Semua boleh kosong; porsi yang diisi harus 100%.
export function validasiTarget(inp = {}) {
  const e = (error) => ({ ok: false, error });
  const total = Number(inp.total) || 0;
  if (total < 0 || total > 1e15) return e('Target nilai tidak valid');
  if (inp.tanggal && !tanggalValid(inp.tanggal)) return e('Tanggal target tidak valid');
  const porsi = {};
  for (const k of KELAS_TARGET) {
    const v = Number(inp.porsi?.[k]) || 0;
    if (v < 0 || v > 100) return e('Persentase harus 0 sampai 100');
    if (v) porsi[k] = v;
  }
  const jumlah = Object.values(porsi).reduce((a, b) => a + b, 0);
  if (jumlah && Math.abs(jumlah - 100) > 0.01) return e(`Jumlah persentase harus 100% (sekarang ${+jumlah.toFixed(2)}%)`);
  return { ok: true, value: { total, tanggal: String(inp.tanggal || ''), porsi } };
}

// Jumlah beli/jual per kode.
export function posisi(transaksi) {
  const map = new Map();
  for (const t of transaksi) {
    if (t.tipe === 'Dividen') continue;
    let p = map.get(t.kode);
    if (!p) map.set(t.kode, p = { jenis: t.jenis, nama: t.nama, beliUnit: 0, beliRp: 0, jualUnit: 0 });
    if (t.tipe === 'Jual') p.jualUnit += t.unit;
    else { p.beliUnit += t.unit; p.beliRp += t.nominal; }
  }
  return map;
}

// Reksa dana: sisa di bawah 0,001 unit hanyalah selisih pembulatan laporan.
export const toleransi = (jenis) => jenis === 'Reksa Dana' ? 0.001 : EPS;

export const unitDipegang = (p) => {
  const u = p ? p.beliUnit - p.jualUnit : 0;
  return Math.abs(u) < (p ? toleransi(p.jenis) : EPS) ? 0 : Math.round(u * 1e8) / 1e8;
};

export const asetBaru = (jenis, kode, nama) => ({
  jenis, kode, nama: nama || kode, idSumber: '', mataUang: isUsTicker(jenis) ? 'USD' : 'IDR',
  kupon: '', jatuhTempo: '', harga: 0, tanggalHarga: '', sumberHarga: '', hargaPasar: '',
});

// Pastikan setiap kode di Transaksi punya baris di Aset. SBN ritel selalu par.
export function gabungAset(transaksi, aset) {
  const out = aset.map((a) => ({ ...a }));
  const ada = new Set(out.map((a) => a.kode));
  for (const t of transaksi) {
    if (t.tipe !== 'Dividen' && !ada.has(t.kode)) { ada.add(t.kode); out.push(asetBaru(t.jenis, t.kode, t.nama)); }
  }
  for (const a of out) {
    if (a.jenis === 'SBN Ritel' && !(a.harga > 0)) { a.harga = 100; a.sumberHarga = 'par'; }
    if (!a.mataUang) a.mataUang = isUsTicker(a.jenis) ? 'USD' : 'IDR';
  }
  return out;
}

// Daftar aset yang masih dipegang, siap ditampilkan.
export function susunAset(transaksi, aset, kurs) {
  const pos = posisi(transaksi);
  return gabungAset(transaksi, aset).flatMap((a) => {
    const p = pos.get(a.kode), unit = unitDipegang(p);
    if (unit <= 0) return [];
    const modal = p.beliUnit > 0 ? p.beliRp * unit / p.beliUnit : 0;   // harga beli rata-rata
    const nilai = nilaiRupiah(a.jenis, unit, a.harga, kurs, modal, a.mataUang);
    const bond = isObligasi(a.jenis);
    const kupon = a.kupon === '' ? null : a.kupon;
    return [{
      jenis: a.jenis, klass: klassOf(a.jenis), kode: a.kode, nama: a.nama || a.kode, unit, modal, nilai,
      pl: nilai - modal, plPct: modal > 0 ? (nilai - modal) / modal : 0,
      harga: a.harga, satuan: bond ? '% par' : a.mataUang === 'USD' ? 'USD' : 'Rp', noPrice: !(a.harga > 0),
      tanggalHarga: a.tanggalHarga, sumberHarga: a.sumberHarga, hargaPasar: a.hargaPasar === '' ? null : a.hargaPasar,
      idSumber: a.idSumber, kupon, jatuhTempo: a.jatuhTempo,
      kuponBulan: bond && kupon !== null ? kuponPerBulan(unit, kupon) : null,
    }];
  });
}
