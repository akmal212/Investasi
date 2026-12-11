// Halaman & navigasi. Rute memakai #: beranda, portofolio, transaksi, lainnya, aset/KODE.
import { $, $$, esc, num, rp, plus, pct, arah, tgl, hargaText, isObligasi, WARNA, ikon, api, toast, pasangSheet, pasangSaatKeluar, transisi } from './ui.js';
import { gambar, riwayat, punyaGrafik, isiMini } from './grafik.js';
import { pasangForm, bukaTransaksi, bukaAtur, bukaImpor } from './form.js';
import { pasangMasuk, modeMasuk, bacaPengalihan } from './masuk.js';
import { isiAnggota, aksiAnggota, tampilkanLogo, bukaLogo, pasangLogo } from './admin.js';

const SIMPAN = 'inv_data';
let DATA = null, saring = 'Semua', saringTrx = 'Semua', periode = '3 bln', rentang = '3mo';
const tertunda = new Map();   // transaksi yang dihapus tapi masih bisa dibatalkan
let lihat = '';               // admin sedang melihat portofolio anggota ini (hanya baca)
let sedangReset = false;

const rute = () => {
  const [h, ...sisa] = location.hash.replace(/^#\/?/, '').split('/');
  return { h: h || 'beranda', arg: decodeURIComponent(sisa.join('/')) };
};
const transaksi = () => DATA.transactions.filter((t) => !tertunda.has(t.id));
const asetRute = () => DATA.assets.find((a) => a.kode === rute().arg);

// ---------- data ----------
function keLogin(pesan) {
  try { localStorage.removeItem(SIMPAN); sessionStorage.clear(); } catch { }
  $$('dialog[open]').forEach((d) => d.close());
  $('#app').hidden = true;
  $('#login').hidden = false;
  if (DATA) modeMasuk('masuk', '', pesan);   // sesi habis di tengah pemakaian
  DATA = null; lihat = '';
}
pasangSaatKeluar(keLogin);

async function muat() {
  document.body.classList.add('sinkron');
  try {
    DATA = await api('/api/data' + (lihat ? '?user=' + encodeURIComponent(lihat) : ''));
    if (!DATA.lihat) try { localStorage.setItem(SIMPAN, JSON.stringify(DATA)); } catch { }
    $('#login').hidden = true; $('#app').hidden = false;
    render();
  } catch (e) {
    if (e.status !== 401) {
      $('#app').hidden = false;
      if (DATA) toast('Menampilkan data tersimpan. ' + e.message);
      else $('#view').innerHTML = `<div class="kosong"><p>${esc(e.message)}</p><button type="button" class="btn lime" data-act="muat">Coba lagi</button></div>`;
    }
  }
  document.body.classList.remove('sinkron');
}

let memperbarui = false;
async function perbaruiHarga() {
  if (memperbarui || lihat) return;
  memperbarui = true; document.body.classList.add('harga');
  try {
    const r = await api('/api/harga', { aksi: 'perbarui' });
    toast(r.failed.length ? `${r.updated} harga diperbarui, ${r.failed.length} gagal. ${r.failed[0]}` : `${r.updated} harga diperbarui`);
    sessionStorage.clear();
    await muat();
  } catch (e) { toast(e.message); }
  memperbarui = false; document.body.classList.remove('harga');
}

// Hapus ditunda 5 detik supaya bisa dibatalkan.
function hapusTransaksi(t) {
  if (!t.id) return toast('Baris ini diketik manual tanpa ID. Hapus di spreadsheet.');
  const batal = () => { clearTimeout(tertunda.get(t.id)?.timer); tertunda.delete(t.id); render(); };
  const kirim = async (opsi) => {
    if (!tertunda.has(t.id)) return;
    clearTimeout(tertunda.get(t.id).timer);
    try { await api('/api/transaksi', { aksi: 'hapus', id: t.id }, opsi); await muat(); }
    catch (e) { toast(e.message); }
    tertunda.delete(t.id);
    render();
  };
  tertunda.set(t.id, { kirim, timer: setTimeout(kirim, 5000) });
  render();
  toast(`Transaksi ${t.kode.slice(0, 20)} dihapus`, { label: 'Batalkan', fn: batal });
}
addEventListener('pagehide', () => tertunda.forEach((x) => x.kirim({ keepalive: true })));

// ---------- bagian bersama ----------
const klass = () => DATA.assets.reduce((m, a) => {
  const k = m[a.klass] ||= { nilai: 0, modal: 0, n: 0 };
  k.nilai += a.nilai; k.modal += a.modal; k.n++;
  return m;
}, {});
const jumlah = (list, k) => list.reduce((s, a) => s + (a[k] || 0), 0);

const monogram = (a) => `<span class="mono" style="--w:${WARNA[a.klass]}">${esc((isObligasi(a.jenis) && a.kode.match(/^[a-z]+/i)?.[0] || a.kode.replace(/\s.*/, '').slice(0, 4)).toUpperCase())}</span>`;

const barisAset = (a) => `<a class="baris" href="#/aset/${encodeURIComponent(a.kode)}">
  ${monogram(a)}
  <span class="tengah"><b>${esc(a.kode)}</b><small>${esc(a.nama !== a.kode ? a.nama : a.jenis)}</small></span>
  <span class="mini" data-mini="${esc(a.kode)}">${isObligasi(a.jenis) && a.kupon !== null ? `<em>${num(a.kupon)}%</em>` : ''}</span>
  <span class="kanan"><b>${rp(a.nilai)}</b>${a.noPrice ? `<small class="peringatan">${a.jenis === 'Obligasi FR' ? 'isi harga' : a.jenis === 'Reksa Dana' ? 'perlu ditautkan' : 'belum ada harga'}</small>` : `<small class="${arah(a.pl)}">${pct(a.plPct)}</small>`}</span>
</a>`;

const chips = (aksi, pilihan, aktif) => `<div class="chips" role="group">${pilihan.map((p) => `<button type="button" class="chip" data-act="${aksi}" data-v="${esc(p)}" aria-pressed="${p === aktif}">${esc(p)}</button>`).join('')}</div>`;

const kepala = (judul, kanan = '') => `<header class="kepala"><h1>${esc(judul)}</h1>${kanan}</header>`;
const kosong = (pesan, tombol = '') => `<div class="kosong"><p>${pesan}</p>${tombol}</div>`;

const IKON_TIPE = { Beli: ['beli', 'beli'], Jual: ['jual', 'jual'], Dividen: ['dividen', 'masuk'] };
const jumlahTrx = (t) => t.tipe === 'Dividen' ? 'pemasukan' : isObligasi(t.jenis) ? 'nominal ' + num(t.unit) : num(t.unit) + (t.jenis === 'Reksa Dana' ? ' unit' : ' lembar');
const barisTrx = (t) => `<button type="button" class="baris trx" data-act="ubah" data-id="${esc(t.id)}">
  <span class="mono ${IKON_TIPE[t.tipe][1]}">${ikon(IKON_TIPE[t.tipe][0])}</span>
  <span class="tengah"><b>${esc(t.kode)}</b><small>${esc(`${t.tipe} · ${tgl(t.tanggal, { day: 'numeric', month: 'short' })} ${t.jam}`)}</small></span>
  <span class="kanan"><b>${rp(t.nominal)}</b><small>${jumlahTrx(t)}</small></span>
</button>`;
const totalDividen = (list) => jumlah(list.filter((t) => t.tipe === 'Dividen'), 'nominal');

// ---------- halaman ----------
function beranda() {
  const total = jumlah(DATA.assets, 'nilai'), modal = jumlah(DATA.assets, 'modal'), pl = total - modal;
  const kupon = jumlah(DATA.assets, 'kuponBulan');
  const ada = Object.keys(klass());
  if (saring !== 'Semua' && !ada.includes(saring)) saring = 'Semua';
  const list = DATA.assets.filter((a) => saring === 'Semua' || a.klass === saring).sort((a, b) => b.nilai - a.nilai);
  const nama = DATA.lihat?.nama || DATA.nama || DATA.email;

  return `
  <header class="kepala sapa">
    ${document.documentElement.dataset.logo ? `<img class="logo" src="${esc(document.documentElement.dataset.logo)}" alt="Logo">` : `<span class="avatar">${esc(nama[0].toUpperCase())}</span>`}
    <span class="tengah"><small>Halo,</small><b>${esc(nama)}</b></span>
    <button type="button" class="bulat gelap" data-act="segar" aria-label="Perbarui harga">${ikon('segar')}</button>
  </header>
  <div class="dua">
    <div>
      <section class="saldo">
        <div class="atas"><span>Total aset</span><span class="pil">${kupon ? `Kupon ${rp(kupon)}/bln` : `${DATA.assets.length} aset`}</span></div>
        <div class="besar">${rp(total)}</div>
        <div class="bawah">${modal ? `<span>${plus(pl)}</span><b class="${arah(pl)}">${pct(pl / modal)}</b><span>dari modal ${rp(modal)}</span>` : '<span>Belum ada transaksi</span>'}</div>
      </section>
      <nav class="aksi">
        <button type="button" class="gelap" data-act="jual">${ikon('jual')}<span>Jual</span></button>
        <button type="button" class="ungu" data-act="impor">${ikon('impor')}<span>Impor</span></button>
        <button type="button" class="lime" data-act="beli">${ikon('beli')}<span>Beli</span></button>
      </nav>
      ${total ? `<section class="hanya-lebar"><div class="judul"><h2>Alokasi</h2></div>${alokasi()}</section>` : ''}
    </div>
    <div>
      <div class="judul"><h2>Aset kamu</h2></div>
      ${ada.length > 1 ? chips('saring', ['Semua', ...ada], saring) : ''}
      <div class="daftar">${list.map(barisAset).join('') || kosong('Belum ada aset. Catat pembelian pertamamu, atau impor data lama.', '<button type="button" class="btn lime" data-act="beli">Catat pembelian</button>')}</div>
    </div>
  </div>`;
}

const PERIODE = { '1 bln': 30, '3 bln': 90, '6 bln': 180, '1 thn': 365, 'Semua': 0 };
// Titik terakhir selalu nilai sekarang, supaya sama dengan angka di atas grafik.
function titikPeriode() {
  const h = DATA.history.filter((p) => new Date(p[0]).toDateString() !== new Date().toDateString());
  if (DATA.assets.length) h.push([Date.now(), jumlah(DATA.assets, 'nilai'), jumlah(DATA.assets, 'modal')]);
  const hari = PERIODE[periode];
  if (!hari || !h.length) return h;
  const f = h.filter((p) => p[0] >= h[h.length - 1][0] - hari * 86400000);
  return f.length >= 2 ? f : h.slice(-2);
}

function alokasi() {
  const cl = klass(), nama = Object.keys(cl).sort((a, b) => cl[b].nilai - cl[a].nilai);
  const total = jumlah(DATA.assets, 'nilai');
  if (!total) return kosong('Belum ada aset untuk dihitung.');
  return `<div class="alokasi">${nama.map((n) => `<i style="flex:${cl[n].nilai};background:${WARNA[n]}"></i>`).join('')}</div>
  <div class="daftar">${nama.map((n) => {
    const k = cl[n], pl = k.nilai - k.modal;
    return `<button type="button" class="baris" data-act="klass" data-v="${esc(n)}"><span class="titik" style="background:${WARNA[n]}"></span>
      <span class="tengah"><b>${esc(n)}</b><small>${k.n} aset · ${(k.nilai / total * 100).toFixed(1).replace('.', ',')}%</small></span>
      <span class="kanan"><b>${rp(k.nilai)}</b><small class="${arah(pl)}">${plus(pl)}</small></span></button>`;
  }).join('')}</div>`;
}

function portofolio() {
  const total = jumlah(DATA.assets, 'nilai');
  return `${kepala('Portofolio')}
  <div class="dua">
    <section class="gelap-kartu">
      <div class="gk-atas"><span>Nilai portofolio</span><b>${rp(total)}</b></div>
      ${DATA.history.length > 1 ? `${chips('periode', Object.keys(PERIODE), periode)}<div class="grafik" id="gPorto"></div><div class="kunci"><span>Nilai</span><span class="k2">Modal</span></div>`
      : '<p class="redup">Grafik muncul setelah nilai tercatat di dua hari berbeda. Pencatatan berjalan otomatis tiap sore.</p>'}
    </section>
    <section>
      <div class="judul"><h2>Alokasi</h2></div>
      ${alokasi()}
      ${totalDividen(transaksi()) ? `<div class="judul"><h2>Pemasukan</h2></div>
      <div class="harga-kartu"><div><small>Dividen &amp; yield diterima</small><b>${rp(totalDividen(transaksi()))}</b></div></div>` : ''}
    </section>
  </div>`;
}

function halamanTransaksi() {
  const list = transaksi().filter((t) => saringTrx === 'Semua' || t.tipe === saringTrx);
  let bulan = '';
  return `${kepala('Transaksi', `<button type="button" class="bulat gelap" data-act="beli" aria-label="Transaksi baru">${ikon('beli')}</button>`)}
  ${chips('saringTrx', ['Semua', 'Beli', 'Jual', 'Dividen'], saringTrx)}
  <div class="daftar">${list.map((t) => {
    const b = tgl(t.tanggal, { month: 'long', year: 'numeric' });
    const judul = b !== bulan ? `<h3 class="bulan">${esc(bulan = b)}</h3>` : '';
    return judul + barisTrx(t);
  }).join('') || kosong('Belum ada transaksi di sini.')}</div>`;
}

function lainnya() {
  const gelap = document.documentElement.dataset.theme === 'dark';
  const item = (act, i, teks, ket) => `<button type="button" class="baris" data-act="${act}"><span class="mono polos">${ikon(i)}</span><span class="tengah"><b>${teks}</b><small>${ket}</small></span></button>`;
  return `${kepala('Lainnya')}
  <div class="daftar">
    ${DATA.lihat ? '' : item('impor', 'impor', 'Impor riwayat', 'Bibit (PDF), Pluang (CSV)')}
    ${DATA.admin ? item('anggota', 'anggota', 'Anggota', 'Siapa saja yang punya akun') + item('logo', 'logo', 'Logo situs', 'Ganti logo di halaman masuk dan beranda') : ''}
    ${DATA.sheetUrl && !DATA.lihat ? `<a class="baris" href="${esc(DATA.sheetUrl)}" target="_blank" rel="noopener"><span class="mono polos">${ikon('sheet')}</span><span class="tengah"><b>Buka spreadsheet</b><small>Folder Investasi di Google Drive</small></span></a>` : ''}
    ${item('tema', 'tema', gelap ? 'Tema terang' : 'Tema gelap', 'Ganti warna tampilan')}
    ${item('muat', 'segar', 'Muat ulang', 'Ambil data terbaru')}
    ${item('keluar', 'keluar', 'Keluar', esc(DATA.email))}
  </div>`;
}

function halamanAnggota() {
  if (!DATA.admin) return beranda();
  return `${kepala('Anggota')}<div class="daftar" id="dAnggota"><div class="rangka pendek"></div></div>`;
}

function detail(kode) {
  const a = DATA.assets.find((x) => x.kode === kode);
  const punya = transaksi().filter((t) => t.kode === kode);
  const atas = (judul, sub, kanan) => `<header class="kepala detail">
    <a class="bulat" href="#/" aria-label="Kembali">${ikon('kembali')}</a>
    <span class="tengah"><h1>${esc(judul)}</h1><small>${esc(sub)}</small></span>
    ${kanan}</header>`;
  if (!a) {
    return atas(kode, 'sudah tidak dipegang', '<span class="bulat kosongan"></span>') +
      `<div class="daftar">${punya.map(barisTrx).join('') || kosong('Aset ini tidak ada.')}</div>`;
  }
  const bond = isObligasi(a.jenis), rd = a.jenis === 'Reksa Dana';
  const rata = a.unit ? a.modal / a.unit : 0;
  const ubin = (label, nilai, kelas = '', id = '') => `<div class="ubin"><small>${label}</small><b class="${kelas}"${id ? ` id="${id}"` : ''}>${nilai}</b></div>`;

  let tengah;
  if (bond) {
    const sisa = a.jatuhTempo ? Math.round((new Date(a.jatuhTempo) - Date.now()) / 86400000) : null;
    tengah = `<section class="gelap-kartu">
      <div class="gk-atas"><span>Perkiraan kupon per bulan, sebelum pajak</span><b>${a.kuponBulan !== null ? rp(a.kuponBulan) : '–'}</b></div>
      <dl class="rinci">
        <dt>Kupon</dt><dd>${a.kupon !== null ? num(a.kupon) + '% per tahun' : 'belum diisi'}</dd>
        <dt>Jatuh tempo</dt><dd>${a.jatuhTempo ? tgl(a.jatuhTempo) : 'belum diisi'}</dd>
        ${sisa !== null ? `<dt>Sisa waktu</dt><dd>${sisa > 365 ? num(sisa / 365, 1) + ' tahun' : sisa > 0 ? sisa + ' hari' : 'sudah jatuh tempo'}</dd>` : ''}
        ${a.hargaPasar ? `<dt>Harga pasar PHEI</dt><dd>${num(a.hargaPasar, 4)}%</dd>` : ''}
      </dl></section>`;
  } else if (punyaGrafik(a)) {
    tengah = `<section class="gelap-kartu">
      <div class="chips" role="group">${[['1mo', '1 bln'], ['3mo', '3 bln'], ['1y', '1 thn']].map(([v, t]) => `<button type="button" class="chip" data-act="rentang" data-v="${v}" aria-pressed="${v === rentang}">${t}</button>`).join('')}</div>
      <div class="grafik" id="gAset"><p class="redup">Memuat grafik…</p></div></section>`;
  } else {
    tengah = `<section class="gelap-kartu"><p class="redup">Reksa dana ini belum ditautkan ke Pasardana, jadi belum ada NAB dan grafiknya.</p><button type="button" class="btn lime" data-act="atur">Tautkan sekarang</button></section>`;
  }

  return `${atas(a.kode, a.nama !== a.kode ? a.nama : a.jenis, bond || rd ? `<button type="button" class="bulat gelap" data-act="atur" aria-label="Atur aset">${ikon('atur')}</button>` : '<span class="bulat kosongan"></span>')}
  <div class="dua">
    <div>
      <section class="harga-kartu">
        <div><small>${rd ? 'NAB per unit' : 'Harga'}${a.tanggalHarga && a.sumberHarga !== 'par' ? ', ' + tgl(a.tanggalHarga, { day: 'numeric', month: 'short' }) : ''}</small>
          <b>${a.noPrice ? 'Belum ada' : hargaText(a.harga, a.satuan)}</b><span id="dUbah"></span></div>
        <dl><dt>Nilai</dt><dd>${rp(a.nilai)}</dd><dt>Untung</dt><dd class="${arah(a.pl)}">${pct(a.plPct)}</dd></dl>
      </section>
      ${tengah}
      <div class="dua-tombol"><button type="button" class="btn ungu" data-act="jual">Jual</button><button type="button" class="btn lime" data-act="beli">Beli</button></div>
    </div>
    <div>
      <div class="ubin-grid">
        ${ubin('Modal', rp(a.modal))}
        ${ubin('Untung / rugi', plus(a.pl), arah(a.pl))}
        ${ubin(bond ? 'Nilai nominal' : 'Dipegang', bond ? rp(a.unit) : num(a.unit) + (rd ? ' unit' : ' lembar'))}
        ${ubin(bond ? 'Harga beli' : 'Harga beli rata-rata', bond ? num(rata * 100, 2) + '%' : rp(rata))}
        ${totalDividen(punya) ? ubin('Dividen diterima', rp(totalDividen(punya)), 'naik') : ''}
        ${!bond && punyaGrafik(a) ? ubin(rd ? 'Terendah 1 tahun' : 'Rentang hari ini', '–', '', 'u1') + ubin(rd ? 'Tertinggi 1 tahun' : 'Rentang 1 tahun', '–', '', 'u2') : ''}
      </div>
      <dl class="info" id="dInfo">
        <dt>Jenis</dt><dd>${esc(a.jenis)}</dd>
        <dt>Sumber harga</dt><dd>${esc(a.sumberHarga || '–')}</dd>
        ${a.satuan === 'USD' ? `<dt>Kurs USD</dt><dd>${rp(DATA.kurs)}</dd>` : ''}
      </dl>
      <div class="judul"><h2>Riwayat</h2></div>
      <div class="daftar">${punya.map(barisTrx).join('')}</div>
    </div>
  </div>`;
}

// ---------- setelah HTML terpasang ----------
async function isiDetail(a) {
  if (!a || !punyaGrafik(a)) return;
  const diminta = rentang;
  const basi = () => !DATA || rute().h !== 'aset' || rute().arg !== a.kode || diminta !== rentang;
  let r;
  try { r = await riwayat(a, diminta); }
  catch (e) { if (!basi()) $('#gAset').innerHTML = `<p class="redup">${esc(e.message)}</p>`; return; }
  if (basi()) return;   // sudah pindah halaman / rentang

  const rd = a.jenis === 'Reksa Dana';
  const f = (v) => num(v, rd ? (v < 10 ? 4 : 2) : v < 1000 ? 2 : 0);
  const g = $('#gAset');
  if (r.titik.length > 1) gambar(g, r.titik, { lilin: r.tipe === 'lilin', format: f });
  else g.innerHTML = '<p class="redup">Data grafik belum cukup.</p>';

  const i = r.info, s = (id, v) => { const el = $('#' + id); if (el) el.textContent = v; };
  if (rd) { s('u1', f(i.tahun[0])); s('u2', f(i.tahun[1])); }
  else {
    const jarak = (x) => x.every((v) => v > 0) ? `${f(x[0])} – ${f(x[1])}` : '–';
    s('u1', jarak(i.hari)); s('u2', jarak(i.tahun));
  }
  $('#dUbah').innerHTML = `<em class="${arah(i.perubahan)}">${pct(i.perubahan)} ${rd ? 'dari NAB sebelumnya' : 'hari ini'}</em>`;
  const info = $('#dInfo');
  if (!info.dataset.diisi) {
    info.dataset.diisi = 1;
    const tambahan = [['Nama', i.nama], ['Bursa', i.bursa], ['Manajer investasi', i.manajer], ['Bank kustodian', i.kustodian], ['Volume', i.volume ? num(i.volume, 0) : '']];
    info.insertAdjacentHTML('beforeend', tambahan.filter((x) => x[1]).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join(''));
  }
}

const HALAMAN = { beranda, portofolio, transaksi: halamanTransaksi, lainnya, anggota: halamanAnggota };

function render() {
  if (!DATA || sedangReset) return;
  document.body.classList.toggle('hanya-baca', !!DATA.lihat);
  $('#melihat').hidden = !DATA.lihat;
  if (DATA.lihat) $('#melihat span').textContent = 'Portofolio ' + DATA.lihat.nama;
  const { h, arg } = rute();
  const halaman = h === 'aset' ? 'detail' : HALAMAN[h] ? h : 'beranda';
  $('#view').innerHTML = halaman === 'detail' ? detail(arg) : HALAMAN[halaman]();
  document.body.dataset.halaman = halaman;
  $$('#nav a').forEach((x) => x.toggleAttribute('aria-current', x.dataset.h === (halaman === 'anggota' ? 'lainnya' : halaman)));
  if (halaman === 'beranda') isiMini($('#view'), DATA.assets);
  if (halaman === 'portofolio' && DATA.history.length > 1) gambar($('#gPorto'), titikPeriode());
  if (halaman === 'detail') isiDetail(asetRute());
  if (halaman === 'anggota' && DATA.admin) isiAnggota();
}

addEventListener('hashchange', () => transisi(() => { render(); scrollTo(0, 0); }));
// gambar ulang grafik hanya kalau lebar berubah (bukan saat bilah alamat HP naik-turun)
let ukur, lebar = innerWidth;
addEventListener('resize', () => {
  if (innerWidth === lebar) return;
  lebar = innerWidth;
  clearTimeout(ukur);
  ukur = setTimeout(() => { if (DATA && ['portofolio', 'aset'].includes(rute().h)) render(); }, 200);
});

// ---------- aksi ----------
// Pindah antara portofolio sendiri dan milik anggota.
async function ganti(id) {
  lihat = id; saring = 'Semua'; saringTrx = 'Semua';
  location.hash = '#/';
  await muat();
}

function setTema(t) {
  document.documentElement.dataset.theme = t;
  $('meta[name=theme-color]').content = t === 'dark' ? '#100f16' : '#ffffff';
}

// Di halaman detail, Beli/Jual langsung terisi asetnya.
function mulai(tipe) {
  if (lihat) return;
  const a = rute().h === 'aset' && asetRute();
  bukaTransaksi(a ? { tipe, jenis: a.jenis, kode: a.kode } : { tipe });
}

const AKSI = {
  beli: () => mulai('Beli'),
  jual: () => mulai('Jual'),
  impor: bukaImpor,
  segar: perbaruiHarga,
  muat,
  ubah: (el) => {
    const t = transaksi().find((x) => x.id === el.dataset.id);
    if (lihat) return;
    if (!t?.id) return toast('Baris tanpa ID: ubah di spreadsheet.');
    if (t.tipe === 'Dividen') toast(`Dividen ${t.kode} ${rp(t.nominal)}`, { label: 'Hapus', fn: () => hapusTransaksi(t) });
    else bukaTransaksi(t);
  },
  atur: () => !lihat && bukaAtur(asetRute()),
  anggota: () => { location.hash = '#/anggota'; },
  logo: bukaLogo,
  lihat: (el) => ganti(el.dataset.id),
  kembaliSaya: () => ganti(''),
  resetAkun: (el) => aksiAnggota({ aksi: 'reset', id: el.dataset.id }),
  statusAkun: (el) => aksiAnggota({ aksi: 'status', id: el.dataset.id, status: el.dataset.v }),
  saring: (el) => { saring = el.dataset.v; render(); },
  saringTrx: (el) => { saringTrx = el.dataset.v; render(); },
  periode: (el) => { periode = el.dataset.v; render(); },
  rentang: (el) => {
    rentang = el.dataset.v;
    $$('[data-act=rentang]').forEach((b) => b.setAttribute('aria-pressed', b === el));
    isiDetail(asetRute());
  },
  klass: (el) => { saring = el.dataset.v; location.hash = '#/'; },
  tema: () => {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    setTema(t);
    try { localStorage.setItem('inv_theme', t); } catch { }
    render();
  },
  keluar: async () => {
    lihat = '';
    try { await api('/api/auth/logout', {}); keLogin(''); location.href = '/'; }
    catch (e) { toast(e.message); }
  },
};

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  if (DATA) AKSI[el.dataset.act]?.(el);
  else if (el.dataset.act === 'muat') muat();
});

// ---------- mulai ----------
try { setTema(localStorage.getItem('inv_theme') || 'light'); } catch { }
$$('dialog').forEach(pasangSheet);
$$('[data-ikon]').forEach((el) => el.insertAdjacentHTML('afterbegin', ikon(el.dataset.ikon)));
pasangForm({ data: () => DATA, muatUlang: muat, hapusTransaksi, perbaruiHarga });

pasangLogo();
pasangMasuk(async () => { await muat(); location.hash = '#/'; });
addEventListener('hashchange', () => {
  // link reset password dibuka saat aplikasi sudah terbuka
  if (location.hash.startsWith('#/reset/')) { sedangReset = true; $('#app').hidden = true; $('#login').hidden = false; modeMasuk('reset'); }
  else sedangReset = false;
});
tampilkanLogo();

sedangReset = bacaPengalihan();
if (sedangReset) $('#login').hidden = false;
else {
  // Tampilkan data terakhir dulu, lalu segarkan di belakang layar.
  try { DATA = JSON.parse(localStorage.getItem(SIMPAN)); } catch { }
  if (DATA) { $('#app').hidden = false; render(); }
  muat();
}
