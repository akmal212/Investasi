// Tab Pantau: cari dan lihat harga aset apa saja, dimiliki atau tidak.
// ID aset: y:BBCA.JK (Yahoo), rd:3519 (Pasardana), ob:FR0100 (PHEI/DJPPR), antam.
import { riwayatYahoo, cariYahoo, cariReksadana, navReksadana, riwayatReksadana, dataPhei, dataDjppr, hargaAntam } from './sumber.mjs';
import { galat } from './http.mjs';

const MENIT = 60000, PASAR = 15 * MENIT, HARIAN = 360 * MENIT;
const ONS = 31.1034768;   // gram per troy ounce

// faktor: dari satuan bursa (USD) ke satuan yang ditampilkan.
export const LOGAM = {
  'GC=F': { nama: 'Emas dunia', cari: 'emas gold', per: 'gram', faktor: 1 / ONS },
  'SI=F': { nama: 'Perak', cari: 'perak silver', per: 'gram', faktor: 1 / ONS },
  'PL=F': { nama: 'Platinum', cari: 'platinum', per: 'gram', faktor: 1 / ONS },
  'PA=F': { nama: 'Paladium', cari: 'paladium palladium', per: 'gram', faktor: 1 / ONS },
  'HG=F': { nama: 'Tembaga', cari: 'tembaga copper', per: 'kg', faktor: 2.20462262 },   // bursa: per pon
  'ALI=F': { nama: 'Aluminium', cari: 'aluminium aluminum', per: 'kg', faktor: 1 / 1000 }, // bursa: per ton
};
const ID = /^(y:[A-Z0-9^][A-Z0-9^=.-]{0,14}|rd:\d{1,7}|ob:[A-Z0-9]{3,12}|antam)$/;
export const idSah = (id) => typeof id === 'string' && ID.test(id);

// Disimpan di memori instance. segar = ambil ulang, tapi tidak lebih sering dari sekali semenit.
const simpanan = new Map();
export const kosongkanSimpanan = () => simpanan.clear();
function ingat(kunci, umur, fn, segar) {
  const x = simpanan.get(kunci);
  if (x && Date.now() - x.waktu < (segar ? Math.min(umur, MENIT) : umur)) return x.janji;
  if (simpanan.size > 500) simpanan.clear();
  const janji = fn();
  simpanan.set(kunci, { waktu: Date.now(), janji });
  janji.catch(() => simpanan.delete(kunci));
  return janji;
}

const yahoo = (simbol, rentang, segar) => ingat(`y:${simbol}:${rentang}`, PASAR, async () => ({ ...await riwayatYahoo(simbol, rentang), diambil: Date.now() }), segar);
const rd = (id, rentang, segar) => ingat(`rd:${id}:${rentang}`, HARIAN, async () => ({ ...await riwayatReksadana(id, rentang), diambil: Date.now() }), segar);
const antam = (segar) => ingat('antam', HARIAN, async () => ({ ...await hargaAntam(), diambil: Date.now() }), segar);
const obligasi = (segar) => ingat('ob', HARIAN, async () => {
  const [phei, djppr] = await Promise.allSettled([dataPhei(), dataDjppr()]);
  if (!phei.value && !djppr.value) throw new Error('PHEI dan DJPPR tidak bisa dihubungi');
  return { phei: phei.value, djppr: djppr.value, diambil: Date.now() };
}, segar);

// Ke jenis transaksi di aplikasi ('' = tidak bisa dicatat sebagai pembelian).
function jenisSaham(simbol, tipe) {
  if (tipe !== 'EQUITY' && tipe !== 'ETF') return {};
  if (simbol.endsWith('.JK')) return { jenis: 'Saham ID', kode: simbol.slice(0, -3) };
  if (/\.[A-Z]{2,}$/.test(simbol)) return {};   // bursa lain, tidak didukung
  return { jenis: tipe === 'ETF' ? 'ETF' : 'Saham US', kode: simbol };
}

async function satu(id, segar) {
  if (id === 'antam') {
    const a = await antam(segar);
    return { id, kategori: 'logam', kode: 'ANTAM', nama: 'Emas Antam', harga: a.jual, satuan: 'Rp', per: 'gram', buyback: a.beli, tanggal: a.tanggal, diambil: a.diambil, sumber: 'Aneka Logam' };
  }
  const [jalur, kode] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)];
  if (jalur === 'y') {
    const r = await yahoo(kode, '1mo', segar), i = r.info, logam = LOGAM[kode];
    if (!(i.harga > 0)) throw new Error('Simbol tidak ditemukan');
    const umum = { id, kode, harga: i.harga, perubahan: i.perubahan, waktu: i.waktu, diambil: r.diambil, sumber: 'Yahoo', grafik: true, mini: r.titik };
    if (logam) {
      const kurs = (await yahoo('IDR=X', '1mo', segar)).info.harga;
      return { ...umum, kategori: 'logam', kode: logam.nama, nama: logam.nama, satuan: 'Rp', per: logam.per, harga: i.harga * logam.faktor * kurs, hargaUsd: i.harga, kurs };
    }
    const j = jenisSaham(kode, i.tipe);
    const satuan = i.tipe === 'INDEX' ? 'poin' : !i.mataUang || i.mataUang === 'IDR' ? 'Rp' : i.mataUang;
    return { ...umum, kategori: 'saham', kode: kode.replace(/\.JK$/, ''), nama: i.nama || kode, satuan, bursa: i.bursa, hari: i.hari, tahun: i.tahun, volume: i.volume, trx: j.jenis ? j : null };
  }
  if (jalur === 'rd') {
    const r = await rd(kode, '1mo', segar);
    const f = await ingat('rdinfo:' + kode, HARIAN, () => navReksadana(kode, r.info.nama), segar).catch(() => null);
    const akhir = r.titik[r.titik.length - 1];
    const nama = f?.nama || r.info.nama || 'Reksa dana ' + kode;
    return {
      id, kategori: 'rd', kode: nama, nama, harga: f?.nab || akhir[1], satuan: f?.mataUang === 'USD' ? 'USD' : 'Rp', perubahan: r.info.perubahan,
      tanggal: f?.tanggal || new Date(akhir[0]).toISOString().slice(0, 10), diambil: r.diambil, sumber: 'Pasardana', grafik: true, mini: r.titik,
      jenisRd: f?.jenis, manajer: r.info.manajer, kustodian: r.info.kustodian, trx: { jenis: 'Reksa Dana', kode: nama },
    };
  }
  const o = await obligasi(segar), s = o.phei?.seri[kode], k = o.djppr?.[kode];
  if (!s && !k) throw new Error('Seri tidak ada di PHEI maupun DJPPR');
  const ritel = !/^(FR|PBS)/.test(kode);
  return {
    id, kategori: 'obligasi', kode, nama: ritel ? 'SBN ritel' : kode.startsWith('FR') ? 'Obligasi negara' : 'Sukuk negara',
    harga: s ? s.harga : 100, satuan: '% par', kupon: k?.kupon || s?.kupon || '', tanggal: s ? o.phei.tanggal : '', diambil: o.diambil,
    sumber: s ? 'PHEI' : 'DJPPR', trx: kode.startsWith('PBS') ? null : { jenis: ritel ? 'SBN Ritel' : 'Obligasi FR', kode },
  };
}

// Beberapa aset sekaligus; empat sekaligus supaya sumbernya tidak dibanjiri.
export async function daftarHarga(ids, segar) {
  const items = [], gagal = [];
  for (let i = 0; i < ids.length; i += 4) {
    const hasil = await Promise.allSettled(ids.slice(i, i + 4).map((id) => satu(id, segar)));
    hasil.forEach((h, n) => h.status === 'fulfilled' ? items.push(h.value) : gagal.push({ id: ids[i + n], pesan: h.reason.message }));
  }
  return { items, gagal };
}

export async function riwayat(id, rentang) {
  if (id.startsWith('rd:')) return { tipe: 'garis', ...await rd(id.slice(3), rentang) };
  if (id.startsWith('y:')) return { tipe: 'lilin', ...await yahoo(id.slice(2), rentang) };
  throw galat(400, 'Grafik tidak tersedia');
}

// kategori: '' (semua) | saham | rd | obligasi | logam. Hasil: { hasil: [{id,kategori,kode,nama,ket}], gagal: [nama sumber] }
export async function cari(q, kategori) {
  const kecil = q.toLowerCase(), mau = (k) => !kategori || kategori === k;
  const tugas = [];
  if (mau('logam')) tugas.push(['Logam', async () => [
    ...Object.entries(LOGAM).filter(([, l]) => l.cari.includes(kecil)).map(([s, l]) => ({ id: 'y:' + s, kategori: 'logam', kode: l.nama, nama: l.nama, ket: 'per ' + l.per })),
    ...('emas antam gold'.includes(kecil) ? [{ id: 'antam', kategori: 'logam', kode: 'ANTAM', nama: 'Emas Antam', ket: 'per gram' }] : []),
  ]]);
  // Chip Obligasi tanpa kata kunci menampilkan semua seri.
  if (mau('obligasi') && (kecil.length >= 2 || kategori === 'obligasi')) tugas.push(['PHEI', async () => {
    const o = await obligasi(), seri = new Set([...Object.keys(o.phei?.seri || {}), ...Object.keys(o.djppr || {})]);
    const k = kecil.replace(/[\s-]/g, '');
    return [...seri].filter((s) => s.toLowerCase().includes(k)).sort().slice(0, kategori ? 60 : 8)
      .map((s) => ({ id: 'ob:' + s, kategori: 'obligasi', kode: s, nama: s, ket: o.phei?.seri[s] ? 'PHEI' : 'DJPPR' }));
  }]);
  if (mau('saham') && kecil.length >= 2) tugas.push(['Yahoo', async () => (await ingat('cy:' + kecil, PASAR, () => cariYahoo(q)))
    .map((x) => ({ id: 'y:' + x.simbol, kategori: 'saham', kode: x.simbol.replace(/\.JK$/, ''), nama: x.nama, ket: x.bursa })).filter((x) => idSah(x.id))]);
  if (mau('rd') && kecil.length >= 3) tugas.push(['Pasardana', async () => (await ingat('crd:' + kecil, HARIAN, () => cariReksadana(q, kategori ? 20 : 8)))
    .map((x) => ({ id: 'rd:' + x.id, kategori: 'rd', kode: x.nama, nama: x.nama, ket: x.jenis }))]);

  const hasil = await Promise.allSettled(tugas.map(([, fn]) => fn()));
  return {
    hasil: hasil.flatMap((h) => h.value || []),
    gagal: hasil.map((h, i) => h.status === 'rejected' && tugas[i][0]).filter(Boolean),
  };
}
