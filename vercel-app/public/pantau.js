// Tab Pantau: cari dan lihat harga aset apa saja + watchlist.
import { $, esc, num, pct, arah, tgl, ikon, api, toast } from './ui.js';
import { tr, LOKAL } from './bahasa.js';
import { gambar, mini } from './grafik.js';
import { S, chips, kotakCari, kepala, kosong } from './bagian.js';
import { bukaTransaksi } from './form.js';

const SEGAR = 15 * 60000;
const RINGKASAN = [['y:^JKSE', 'IHSG'], ['y:^GSPC', 'S&P 500'], ['y:IDR=X', 'USD/IDR'], ['y:GC=F', 'Emas dunia'], ['antam', 'Emas Antam']];
const KATEGORI = { 'Semua': '', 'Saham/ETF': 'saham', 'Reksa Dana': 'rd', 'Obligasi': 'obligasi', 'Logam': 'logam' };
const WARNA_JENIS = { saham: 'var(--k-saham)', rd: 'var(--k-rd)', obligasi: 'var(--k-obligasi)', logam: '#a16207' };

const data = new Map();      // id -> { item, waktu }
const galatItem = new Map();
const P = { cari: '', kategori: 'Semua', rentang: '3mo', hasil: [], gagal: [], mencari: false, urutan: 0 };

const pantauan = () => S.DATA.pantau || [];
const bagianRute = () => location.hash.replace(/^#\/?/, '').split('/');
const arg = () => decodeURIComponent(bagianRute().slice(1).join('/'));
const diPantau = () => bagianRute()[0] === 'pantau';
const tautan = (id) => '#/pantau/' + encodeURIComponent(id);
const kodeId = (id) => id.slice(id.indexOf(':') + 1);

const harga = (x) => {
  if (x.satuan === '% par') return num(x.harga, 4) + '%';
  const angka = num(x.harga, x.harga < 100 ? 4 : x.harga < 10000 ? 2 : 0);
  return x.satuan === 'poin' ? angka : (x.satuan === 'USD' ? '$' : x.satuan + ' ') + angka;
};
const ubah = (x) => typeof x.perubahan === 'number' ? `<em class="${arah(x.perubahan)}">${pct(x.perubahan)}</em>` : '';
// Nama buatan aplikasi diterjemahkan; nama perusahaan dan reksa dana dibiarkan.
const nama = (x) => x.kategori === 'logam' || x.kategori === 'obligasi' ? tr(x.nama) : x.nama;
const kode = (x) => x.kategori === 'logam' && x.id !== 'antam' ? tr(x.kode) : x.kode;
const huruf = (x) => (x.kategori === 'obligasi' ? x.kode.match(/^[A-Z]*/)[0] : x.kode.replace(/[^A-Za-z0-9 ]/g, '').replace(/\s.*/, '')).slice(0, 4).toUpperCase();
const lencana = (x) => `<span class="mono" style="--w:${WARNA_JENIS[x.kategori]}">${esc(huruf(x))}</span>`;
const jam = (ms) => new Date(ms).toLocaleTimeString(LOKAL, { hour: '2-digit', minute: '2-digit' });

// ---------- data ----------
const basiData = (id) => !(Date.now() - data.get(id)?.waktu < SEGAR);

async function muat(ids, segar) {
  const perlu = ids.filter((id) => segar || basiData(id));
  if (!perlu.length) return;
  const r = await api('/api/pantau?id=' + encodeURIComponent(perlu.join(',')) + (segar ? '&segar=1' : ''));
  for (const item of r.items) { data.set(item.id, { item, waktu: Date.now() }); galatItem.delete(item.id); }
  for (const g of r.gagal) galatItem.set(g.id, g.pesan);
}

// ---------- tampilan ----------
function barisItem(id) {
  const x = data.get(id)?.item;
  if (!x) return `<a class="baris" href="${tautan(id)}"><span class="mono polos">…</span><span class="tengah"><b>${esc(kodeId(id))}</b><small>${esc(tr(galatItem.get(id) || 'Memuat…'))}</small></span></a>`;
  const ket = x.kategori === 'rd' ? x.jenisRd || tr('Reksa Dana') : x.per ? 'per ' + x.per : nama(x);
  return `<a class="baris" href="${tautan(id)}">${lencana(x)}
    <span class="tengah"><b>${esc(kode(x))}</b><small>${esc(ket)}</small></span>
    <span class="mini">${x.mini ? mini(x.mini) : ''}</span>
    <span class="kanan"><b>${esc(harga(x))}</b><small>${ubah(x)}</small></span></a>`;
}

const barisHasil = (h) => `<a class="baris" href="${tautan(h.id)}">${lencana(h)}
  <span class="tengah"><b>${esc(kode(h))}</b><small>${esc([h.nama !== h.kode ? nama(h) : '', h.ket].filter(Boolean).join(' · '))}</small></span></a>`;

const sedangCari = () => !!P.cari.trim() || P.kategori === 'Obligasi' || P.kategori === 'Logam';

function isiDaftar() {
  if (sedangCari()) {
    const isi = P.mencari ? `<p class="waktu">${tr('Mencari…')}</p>` : P.hasil.map(barisHasil).join('') || kosong(tr('Tidak ditemukan.'));
    return `<div class="judul"><h2>${tr('Hasil pencarian')}</h2></div>
      ${P.gagal.length ? `<p class="waktu">${esc(tr('Sumber tidak bisa dihubungi: {n}', { n: P.gagal.join(', ') }))}</p>` : ''}<div class="daftar">${isi}</div>`;
  }
  const waktu = pantauan().map((id) => data.get(id)?.item.diambil).filter(Boolean);
  return `<div class="judul"><h2>Watchlist</h2></div>
    <div class="daftar">${pantauan().map(barisItem).join('') || kosong(tr('Belum ada yang dipantau. Cari aset, lalu ketuk bintangnya.'))}</div>
    ${waktu.length ? `<p class="waktu">${tr('Data diambil {n}', { n: jam(Math.min(...waktu)) })}</p>` : ''}`;
}

const isiRingkasan = () => RINGKASAN.map(([id, judul]) => {
  const x = data.get(id)?.item;
  return `<a href="${tautan(id)}"><small>${tr(judul)}</small><b>${x ? esc(harga(x)) : '–'}</b>${x ? ubah(x) || (x.per ? `<em>per ${x.per}</em>` : '') : ''}</a>`;
}).join('');

export function halamanPantau() {
  return `${kepala(tr('Pantau'), `<button type="button" class="bulat gelap" data-act="segarPantau" aria-label="${tr('Perbarui')}">${ikon('segar')}</button>`)}
  <div class="ringkasan" id="ringkasan">${isiRingkasan()}</div>
  <div class="p-cari">${kotakCari('cariPantau', P.cari, tr('Cari saham, reksa dana, obligasi, emas'))}</div>
  ${chips('katPantau', Object.keys(KATEGORI), P.kategori)}
  <div id="daftarPantau">${isiDaftar()}</div>`;
}

export function detailPantau(id) {
  const x = data.get(id)?.item;
  const ada = pantauan().includes(id);
  const bintang = S.DATA.lihat ? '<span class="bulat kosongan"></span>'
    : `<button type="button" class="bulat${ada ? ' dipantau' : ''}" data-act="bintang" aria-pressed="${ada}" aria-label="${tr(ada ? 'Hapus dari watchlist' : 'Tambah ke watchlist')}">${ikon('bintang')}</button>`;
  const atas = (judul, sub) => `<header class="kepala detail"><a class="bulat" href="#/pantau" aria-label="${tr('Kembali')}">${ikon('kembali')}</a>
    <span class="tengah"><h1>${esc(judul)}</h1><small>${esc(sub)}</small></span>${bintang}</header>`;
  if (!x) {
    return atas(kodeId(id), '') + (galatItem.has(id)
      ? `<div class="kosong"><p>${esc(tr(galatItem.get(id)))}</p><button type="button" class="btn lime" data-act="segarPantau">${tr('Coba lagi')}</button></div>`
      : '<div class="rangka"></div>');
  }
  const rentang = (v) => v?.every((n) => n > 0) ? `${num(v[0])} – ${num(v[1])}` : '';
  const info = [
    ['Sumber harga', x.sumber], ['Tanggal harga', x.tanggal ? tgl(x.tanggal) : ''], ['Bursa', x.bursa],
    ['Harga beli kembali', x.buyback ? 'Rp ' + num(x.buyback, 0) : ''],
    ['Harga bursa (USD)', x.hargaUsd ? '$' + num(x.hargaUsd, 2) : ''], ['Kurs USD/IDR', x.kurs ? 'Rp ' + num(x.kurs, 0) : ''],
    ['Kupon', x.kupon ? tr('{n}% per tahun', { n: num(x.kupon) }) : ''], ['Manajer investasi', x.manajer], ['Bank kustodian', x.kustodian],
    ['Volume', x.volume ? num(x.volume, 0) : ''], ['Rentang hari ini', rentang(x.hari)], ['Rentang 1 tahun', rentang(x.tahun)],
    ['Data diambil', jam(x.diambil)],
  ].filter((i) => i[1]);
  const catatan = x.id === 'antam' ? 'Harga pengecer Aneka Logam; bisa beda dari harga resmi Logam Mulia.'
    : x.kategori === 'logam' ? 'Harga bursa dunia (futures), bukan harga toko.'
      : x.kategori === 'obligasi' ? 'Obligasi tidak punya riwayat harga publik, jadi tidak ada grafik.' : '';
  const label = x.per ? 'per ' + x.per : tr(x.kategori === 'rd' ? 'NAB per unit' : 'Harga');
  return `${atas(kode(x), x.kategori === 'rd' ? x.jenisRd || tr('Reksa Dana') : nama(x))}
  <div class="dua">
    <div>
      <section class="harga-kartu"><div><small>${label}</small><b>${esc(harga(x))}</b>${ubah(x)}</div></section>
      ${x.grafik ? `<section class="gelap-kartu">
        <div class="chips" role="group">${[['1mo', '1 bln'], ['3mo', '3 bln'], ['1y', '1 thn']].map(([v, t]) => `<button type="button" class="chip" data-act="rentangPantau" data-v="${v}" aria-pressed="${v === P.rentang}">${tr(t)}</button>`).join('')}</div>
        <div class="grafik" id="gPantau"><p class="redup">${tr('Memuat grafik…')}</p></div></section>` : ''}
      ${x.trx && !S.DATA.lihat ? `<button type="button" class="btn lime" style="margin-top:8px" data-act="beliPantau">${tr('Beli / catat pembelian')}</button>` : ''}
    </div>
    <div>
      <dl class="info">${info.map(([k, v]) => `<dt>${tr(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      ${catatan ? `<p class="waktu">${tr(catatan)}</p>` : ''}
    </div>
  </div>`;
}

async function isiGrafik(id) {
  const x = data.get(id)?.item, diminta = P.rentang;
  if (!x?.grafik) return;
  const basi = () => !diPantau() || arg() !== id || diminta !== P.rentang || !$('#gPantau');
  let r;
  try { r = await api(`/api/pantau?riwayat=${encodeURIComponent(id)}&rentang=${diminta}`); }
  catch (e) { if (!basi()) $('#gPantau').innerHTML = `<p class="redup">${esc(e.message)}</p>`; return; }
  if (basi()) return;
  const g = $('#gPantau');
  if (r.titik.length > 1) gambar(g, r.titik, { lilin: r.tipe === 'lilin', format: (v) => num(v, v < 100 ? 4 : v < 1000 ? 2 : 0) });
  else g.innerHTML = `<p class="redup">${tr('Data grafik belum cukup.')}</p>`;
}

// Hanya bagian yang berubah yang digambar ulang supaya ketikan di kotak cari tidak terputus.
function gambarUlang(id) {
  if (!diPantau() || !S.DATA) return;
  if (id) {
    if (arg() !== id) return;
    $('#view').innerHTML = detailPantau(id);
    isiGrafik(id);
  } else if (!arg() && $('#ringkasan')) {
    $('#ringkasan').innerHTML = isiRingkasan();
    $('#daftarPantau').innerHTML = isiDaftar();
  }
}

// Dipanggil setelah HTML terpasang.
export async function isiPantau(id, segar) {
  const ids = id ? [id] : [...new Set([...RINGKASAN.map((r) => r[0]), ...pantauan()])];
  if (!segar && !ids.some(basiData)) { if (id) isiGrafik(id); return; }
  try { await muat(ids, segar); }
  catch (e) { toast(e.message); return; }
  gambarUlang(id);
}

// ---------- cari ----------
let tunda;
function cari(jeda = 350) {
  clearTimeout(tunda);
  const ke = ++P.urutan;
  P.mencari = sedangCari();
  P.hasil = []; P.gagal = [];
  $('#daftarPantau').innerHTML = isiDaftar();
  if (!P.mencari) return;
  tunda = setTimeout(async () => {
    try {
      const r = await api(`/api/pantau?cari=${encodeURIComponent(P.cari.trim())}&kategori=${KATEGORI[P.kategori]}`);
      if (ke !== P.urutan) return;
      P.hasil = r.hasil; P.gagal = r.gagal;
    } catch (e) { if (ke !== P.urutan) return; toast(e.message); }
    P.mencari = false;
    gambarUlang('');
  }, jeda);
}

document.addEventListener('input', (ev) => {
  if (ev.target.id === 'cariPantau') { P.cari = ev.target.value; cari(); }
});

const tekan = (el) => el.parentElement.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-pressed', b === el));

export const aksiPantau = {
  katPantau: (el) => { P.kategori = el.dataset.v; tekan(el); cari(0); },
  segarPantau: async () => {
    document.body.classList.add('sinkron');
    await isiPantau(arg(), true);
    document.body.classList.remove('sinkron');
  },
  rentangPantau: (el) => { P.rentang = el.dataset.v; tekan(el); isiGrafik(arg()); },
  bintang: async (el) => {
    const id = arg();
    el.disabled = true;
    try {
      S.DATA.pantau = (await api('/api/pantau', { id, pasang: !pantauan().includes(id) })).pantau;
      gambarUlang(id);
    } catch (e) { toast(e.message); el.disabled = false; }
  },
  beliPantau: () => {
    const x = data.get(arg())?.item;
    if (!x?.trx || S.lihat) return;
    const rd = x.trx.jenis === 'Reksa Dana' ? { id: x.id.slice(3), nama: x.nama, mataUang: x.satuan === 'USD' ? 'USD' : 'IDR' } : null;
    bukaTransaksi({ tipe: 'Beli', ...x.trx, rd });
  },
};

// Segarkan sendiri selama halaman Pantau terbuka.
setInterval(() => { if (diPantau() && S.DATA && !document.hidden) isiPantau(arg()); }, SEGAR + 5000);
