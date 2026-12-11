// Keadaan bersama dan potongan tampilan yang dipakai lebih dari satu halaman.
import { esc, num, rp, pct, plus, arah, tgl, isObligasi, WARNA, ikon } from './ui.js';
import { belumDiBursa } from './grafik.js';
import { tr } from './bahasa.js';

export const S = {
  DATA: null, lihat: '',
  saring: 'Semua', saringTrx: 'Semua', periode: '3 bln', rentang: '3mo',
  cari: '', cariTrx: '', urut: 'nilai', naik: false,
  tertunda: new Map(),   // transaksi yang dihapus tapi masih bisa dibatalkan
};

export const transaksi = () => S.DATA.transactions.filter((t) => !S.tertunda.has(t.id));
export const jumlah = (list, k) => list.reduce((s, a) => s + (a[k] || 0), 0);
const cocok = (q, ...teks) => !q || teks.join(' ').toLowerCase().includes(q.trim().toLowerCase());

export const monogram = (a) => `<span class="mono" style="--w:${WARNA[a.klass]}">${esc((isObligasi(a.jenis) && a.kode.match(/^[a-z]+/i)?.[0] || a.kode.replace(/\s.*/, '').slice(0, 4)).toUpperCase())}</span>`;

const keterangan = (a) => {
  if (!a.noPrice) return `<small class="${arah(a.pl)}">${pct(a.plPct)}</small>`;
  if (belumDiBursa(a)) return `<small>${tr('belum di bursa')}</small>`;
  return `<small class="peringatan">${tr(a.jenis === 'Obligasi FR' ? 'isi harga' : a.jenis === 'Reksa Dana' ? 'perlu ditautkan' : 'belum ada harga')}</small>`;
};

export const barisAset = (a) => `<a class="baris" href="#/aset/${encodeURIComponent(a.kode)}">
  ${monogram(a)}
  <span class="tengah"><b>${esc(a.kode)}</b><small>${esc(a.nama !== a.kode ? a.nama : tr(a.jenis))}</small></span>
  <span class="mini" data-mini="${esc(a.kode)}">${isObligasi(a.jenis) && a.kupon !== null ? `<em>${num(a.kupon)}%</em>` : ''}</span>
  <span class="kanan"><b>${rp(a.nilai)}</b>${keterangan(a)}</span>
</a>`;

// Daftar aset di beranda (ikut saring jenis dan kotak cari).
export function isiDaftarAset() {
  const list = S.DATA.assets.filter((a) => (S.saring === 'Semua' || a.klass === S.saring) && cocok(S.cari, a.kode, a.nama, a.jenis)).sort((a, b) => b.nilai - a.nilai);
  return list.map(barisAset).join('') || kosong(tr(S.cari ? 'Tidak ada aset yang cocok.' : 'Belum ada aset.'));
}

// Tabel portofolio: di HP tinggal nama, nilai, dan persen.
const KOLOM = [['kode', 'Aset'], ['nilai', 'Nilai'], ['modal', 'Modal'], ['pl', 'Untung / rugi'], ['porsi', 'Porsi']];
export function isiTabel() {
  const total = jumlah(S.DATA.assets, 'nilai') || 1;
  const k = S.urut === 'porsi' ? 'nilai' : S.urut;
  const list = S.DATA.assets.filter((a) => cocok(S.cari, a.kode, a.nama, a.jenis))
    .sort((a, b) => (k === 'kode' ? a.kode.localeCompare(b.kode) : a[k] - b[k]) * (S.naik ? 1 : -1));
  const kepalaKolom = `<div class="t-kepala">${KOLOM.map(([v, t]) => `<button type="button" data-act="urut" data-v="${v}" aria-pressed="${v === S.urut}">${tr(t)}${v === S.urut ? (S.naik ? ' ↑' : ' ↓') : ''}</button>`).join('')}</div>`;
  return kepalaKolom + (list.map((a) => `<a class="t-baris" href="#/aset/${encodeURIComponent(a.kode)}">
    <span class="t-nama">${monogram(a)}<span class="tengah"><b>${esc(a.kode)}</b><small>${esc(a.nama !== a.kode ? a.nama : tr(a.jenis))}</small></span></span>
    <span class="kanan"><b>${rp(a.nilai)}</b><span class="hanya-sempit">${keterangan(a)}</span></span>
    <span class="kanan hanya-lebar">${rp(a.modal)}</span>
    <span class="kanan hanya-lebar">${a.noPrice ? keterangan(a) : `<b class="${arah(a.pl)}">${plus(a.pl)}</b><small class="${arah(a.pl)}">${pct(a.plPct)}</small>`}</span>
    <span class="kanan hanya-lebar">${num(a.nilai / total * 100, 1)}%<i class="porsi" style="--p:${a.nilai / total * 100}%;--w:${WARNA[a.klass]}"></i></span>
  </a>`).join('') || kosong(tr(S.cari ? 'Tidak ada aset yang cocok.' : 'Belum ada aset.')));
}

const IKON_TIPE = { Beli: ['beli', 'beli'], Jual: ['jual', 'jual'], Dividen: ['dividen', 'masuk'] };
const jumlahTrx = (t) => t.tipe === 'Dividen' ? tr('pemasukan') : isObligasi(t.jenis) ? rp(t.unit) : num(t.unit) + ' ' + tr(t.jenis === 'Reksa Dana' ? 'unit' : 'lembar');
export const barisTrx = (t) => `<button type="button" class="baris trx" data-act="ubah" data-id="${esc(t.id)}">
  <span class="mono ${IKON_TIPE[t.tipe][1]}">${ikon(IKON_TIPE[t.tipe][0])}</span>
  <span class="tengah"><b>${esc(t.kode)}</b><small>${esc(`${tr(t.tipe === 'Dividen' ? 'Pemasukan' : t.tipe)} · ${tgl(t.tanggal, { day: 'numeric', month: 'short' })} ${t.jam}`)}</small></span>
  <span class="kanan"><b>${rp(t.nominal)}</b><small>${jumlahTrx(t)}</small></span>
</button>`;

// Daftar transaksi per bulan, dengan jumlah beli / jual / pemasukan tiap bulan.
export function isiTransaksi() {
  const list = transaksi().filter((t) => (S.saringTrx === 'Semua' || t.tipe === S.saringTrx) && cocok(S.cariTrx, t.kode, t.nama, t.jenis));
  const total = {};
  for (const t of list) { const m = total[t.tanggal.slice(0, 7)] ||= {}; m[t.tipe] = (m[t.tipe] || 0) + t.nominal; }
  let bulan = '';
  return list.map((t) => {
    const b = t.tanggal.slice(0, 7);
    let judul = '';
    if (b !== bulan) {
      bulan = b;
      const j = total[b];
      judul = `<h3 class="bulan"><span>${esc(tgl(t.tanggal, { month: 'long', year: 'numeric' }))}</span><small>${[j.Beli && tr('beli {n}', { n: rp(j.Beli) }), j.Jual && tr('jual {n}', { n: rp(j.Jual) }), j.Dividen && tr('masuk {n}', { n: rp(j.Dividen) })].filter(Boolean).join(' · ')}</small></h3>`;
    }
    return judul + barisTrx(t);
  }).join('') || kosong(tr(S.cariTrx ? 'Tidak ada transaksi yang cocok.' : 'Belum ada transaksi di sini.'));
}

export const chips = (aksi, pilihan, aktif) => `<div class="chips" role="group">${pilihan.map((p) => `<button type="button" class="chip" data-act="${aksi}" data-v="${esc(p)}" aria-pressed="${p === aktif}">${esc(tr(p === 'Dividen' ? 'Pemasukan' : p))}</button>`).join('')}</div>`;
export const kotakCari = (id, nilai, label) => `<label class="kotak-cari">${ikon('cari')}<input id="${id}" type="search" value="${esc(nilai)}" placeholder="${label}" aria-label="${label}" autocomplete="off"></label>`;
export const kepala = (judul, kanan = '') => `<header class="kepala"><h1>${esc(judul)}</h1>${kanan}</header>`;
export const kosong = (pesan, tombol = '') => `<div class="kosong"><p>${pesan}</p>${tombol}</div>`;
export const kartu = (kelas, judul, isi, kanan = '') => `<section class="kartu ${kelas}"><div class="k-atas"><h2>${judul}</h2>${kanan}</div>${isi}</section>`;
