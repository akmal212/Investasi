// Halaman & navigasi. Rute memakai #: beranda, portofolio, transaksi, lainnya, aset/KODE.
import { $, $$, esc, num, rp, plus, pct, arah, tgl, hargaText, isObligasi, ikon, api, toast, pasangSheet, pasangSaatKeluar, transisi, gantiSembunyi, tersembunyi } from './ui.js';
import { gambar, riwayat, punyaGrafik, belumDiBursa, isiMini } from './grafik.js';
import { pasangForm, bukaTransaksi, bukaAtur, bukaImpor, bukaTarget } from './form.js';
import { pasangMasuk, modeMasuk, bacaPengalihan } from './masuk.js';
import { isiAnggota, aksiAnggota, tampilkanLogo, bukaLogo, pasangLogo } from './admin.js';
import { S, transaksi, jumlah, barisTrx, isiDaftarAset, isiTabel, isiTransaksi, chips, kotakCari, kepala, kosong, kartu } from './bagian.js';
import { beranda, portofolio, isiGrafikBeranda } from './halaman.js';

const SIMPAN = 'inv_data';
let sedangReset = false;

const rute = () => {
  const [h, ...sisa] = location.hash.replace(/^#\/?/, '').split('/');
  return { h: h || 'beranda', arg: decodeURIComponent(sisa.join('/')) };
};
const asetRute = () => S.DATA.assets.find((a) => a.kode === rute().arg);

// ---------- data ----------
function keLogin(pesan) {
  try { localStorage.removeItem(SIMPAN); sessionStorage.clear(); } catch { }
  $$('dialog[open]').forEach((d) => d.close());
  $('#app').hidden = true;
  $('#login').hidden = false;
  if (S.DATA) modeMasuk('masuk', '', pesan);   // sesi habis di tengah pemakaian
  S.DATA = null; S.lihat = '';
}
pasangSaatKeluar(keLogin);

async function muat() {
  document.body.classList.add('sinkron');
  try {
    S.DATA = await api('/api/data' + (S.lihat ? '?user=' + encodeURIComponent(S.lihat) : ''));
    if (!S.DATA.lihat) try { localStorage.setItem(SIMPAN, JSON.stringify(S.DATA)); } catch { }
    $('#login').hidden = true; $('#app').hidden = false;
    render();
  } catch (e) {
    if (e.status !== 401) {
      $('#app').hidden = false;
      if (S.DATA) toast('Menampilkan data tersimpan. ' + e.message);
      else $('#view').innerHTML = `<div class="kosong"><p>${esc(e.message)}</p><button type="button" class="btn lime" data-act="muat">Coba lagi</button></div>`;
    }
  }
  document.body.classList.remove('sinkron');
}

let memperbarui = false;
async function perbaruiHarga() {
  if (memperbarui || S.lihat) return;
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
  const batal = () => { clearTimeout(S.tertunda.get(t.id)?.timer); S.tertunda.delete(t.id); render(); };
  const kirim = async (opsi) => {
    if (!S.tertunda.has(t.id)) return;
    clearTimeout(S.tertunda.get(t.id).timer);
    try { await api('/api/transaksi', { aksi: 'hapus', id: t.id }, opsi); await muat(); }
    catch (e) { toast(e.message); }
    S.tertunda.delete(t.id);
    render();
  };
  S.tertunda.set(t.id, { kirim, timer: setTimeout(kirim, 5000) });
  render();
  toast(`Transaksi ${t.kode.slice(0, 20)} dihapus`, { label: 'Batalkan', fn: batal });
}
addEventListener('pagehide', () => S.tertunda.forEach((x) => x.kirim({ keepalive: true })));

// ---------- halaman ----------
function halamanTransaksi() {
  const tahun = String(new Date().getFullYear());
  const ini = transaksi().filter((t) => t.tanggal.startsWith(tahun));
  const total = (tipe) => jumlah(ini.filter((t) => t.tipe === tipe), 'nominal');
  return `${kepala('Transaksi', `<button type="button" class="bulat gelap" data-act="beli" aria-label="Transaksi baru">${ikon('beli')}</button>`)}
  <div class="papan">
    <aside class="p4 samping">
      ${kartu('', 'Tahun ' + tahun, `<dl class="info polos"><dt>Pembelian</dt><dd>${rp(total('Beli'))}</dd><dt>Penjualan</dt><dd>${rp(total('Jual'))}</dd><dt>Pemasukan</dt><dd>${rp(total('Dividen'))}</dd><dt>Jumlah transaksi</dt><dd>${ini.length}</dd></dl>`)}
    </aside>
    <section class="p8">
      ${kotakCari('cariTrx', S.cariTrx, 'Cari kode atau nama')}
      ${chips('saringTrx', ['Semua', 'Beli', 'Jual', 'Dividen'], S.saringTrx)}
      <div class="daftar" id="daftarTrx">${isiTransaksi()}</div>
    </section>
  </div>`;
}

function lainnya() {
  const { DATA } = S;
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
  if (!S.DATA.admin) return beranda();
  return `${kepala('Anggota')}<div class="daftar" id="dAnggota"><div class="rangka pendek"></div></div>`;
}

function detail(kode) {
  const { DATA, rentang } = S;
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
  } else if (belumDiBursa(a)) {
    tengah = `<section class="gelap-kartu"><p class="redup">${esc(a.kode)} belum ada di Yahoo Finance, jadi nilainya masih sebesar modal. Kalau ini saham IPO, harga dan grafiknya terisi sendiri setelah tercatat. Kalau bukan, cek lagi penulisan kodenya.</p></section>`;
  } else if (punyaGrafik(a)) {
    tengah = `<section class="gelap-kartu">
      <div class="chips" role="group">${[['1mo', '1 bln'], ['3mo', '3 bln'], ['1y', '1 thn']].map(([v, t]) => `<button type="button" class="chip" data-act="rentang" data-v="${v}" aria-pressed="${v === rentang}">${t}</button>`).join('')}</div>
      <div class="grafik" id="gAset"><p class="redup">Memuat grafik…</p></div></section>`;
  } else {
    tengah = `<section class="gelap-kartu"><p class="redup">Reksa dana ini belum ditautkan ke Pasardana, jadi belum ada NAB dan grafiknya.</p><button type="button" class="btn lime" data-act="atur">Tautkan sekarang</button></section>`;
  }

  const dividen = jumlah(punya.filter((t) => t.tipe === 'Dividen'), 'nominal');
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
        ${dividen ? ubin('Pemasukan diterima', rp(dividen), 'naik') : ''}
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
  const diminta = S.rentang;
  const basi = () => !S.DATA || rute().h !== 'aset' || rute().arg !== a.kode || diminta !== S.rentang;
  let r;
  try { r = await riwayat(a, diminta); }
  catch (e) {
    if (!basi()) $('#gAset').innerHTML = `<div class="gagal"><p class="redup">${esc(e.message)}</p><button type="button" class="chip" data-act="rentang" data-v="${diminta}">Coba lagi</button></div>`;
    return;
  }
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
  const { DATA } = S;
  if (!DATA || sedangReset) return;
  document.body.classList.toggle('hanya-baca', !!DATA.lihat);
  $('#melihat').hidden = !DATA.lihat;
  if (DATA.lihat) $('#melihat span').textContent = 'Portofolio ' + DATA.lihat.nama;
  const { h, arg } = rute();
  const halaman = h === 'aset' ? 'detail' : HALAMAN[h] ? h : 'beranda';
  $('#view').innerHTML = halaman === 'detail' ? detail(arg) : HALAMAN[halaman]();
  document.body.dataset.halaman = halaman;
  $$('#nav a').forEach((x) => x.toggleAttribute('aria-current', x.dataset.h === (halaman === 'anggota' ? 'lainnya' : halaman === 'detail' ? 'portofolio' : halaman)));
  $('#navAkun').innerHTML = `<button type="button" data-act="sembunyi">${ikon(tersembunyi() ? 'mataTutup' : 'mata')}<span>${tersembunyi() ? 'Tampilkan nominal' : 'Sembunyikan nominal'}</span></button>
    <button type="button" data-act="segar">${ikon('segar')}<span>Perbarui harga</span></button>
    <p><b>${esc(DATA.nama || '')}</b><small>${esc(DATA.email)}</small></p>`;
  if (halaman === 'beranda') { isiMini($('#view'), DATA.assets); isiGrafikBeranda(); }
  if (halaman === 'detail') isiDetail(asetRute());
  if (halaman === 'anggota' && DATA.admin) isiAnggota();
}

// Kotak cari: hanya daftarnya yang digambar ulang supaya ketikan tidak terputus.
document.addEventListener('input', (ev) => {
  const { id, value } = ev.target;
  if (id === 'cariAset') { S.cari = value; $('#daftarAset').innerHTML = isiDaftarAset(); isiMini($('#daftarAset'), S.DATA.assets); }
  if (id === 'cariTabel') { S.cari = value; $('#tabelAset').innerHTML = isiTabel(); }
  if (id === 'cariTrx') { S.cariTrx = value; $('#daftarTrx').innerHTML = isiTransaksi(); }
});

// Tarik ke bawah dari atas halaman = perbarui harga.
let tarik = null;
addEventListener('touchstart', (e) => { tarik = scrollY <= 0 && !document.querySelector('dialog[open]') && !e.target.closest('.grafik') ? e.touches[0].clientY : null; }, { passive: true });
addEventListener('touchend', (e) => {
  if (tarik !== null && scrollY <= 0 && e.changedTouches[0].clientY - tarik > 110 && S.DATA && !$('#app').hidden) S.lihat ? muat() : perbaruiHarga();
  tarik = null;
}, { passive: true });

addEventListener('hashchange', () => transisi(() => { render(); scrollTo(0, 0); }));
// gambar ulang grafik hanya kalau lebar berubah (bukan saat bilah alamat HP naik-turun)
let ukur, lebar = innerWidth;
addEventListener('resize', () => {
  if (innerWidth === lebar) return;
  lebar = innerWidth;
  clearTimeout(ukur);
  ukur = setTimeout(() => { if (S.DATA && ['', 'beranda', 'aset'].includes(location.hash.replace(/^#\/?/, '').split('/')[0])) render(); }, 200);
});

// ---------- aksi ----------
// Pindah antara portofolio sendiri dan milik anggota.
async function ganti(id) {
  S.lihat = id; S.saring = 'Semua'; S.saringTrx = 'Semua'; S.cari = ''; S.cariTrx = '';
  location.hash = '#/';
  await muat();
}

function setTema(t) {
  document.documentElement.dataset.theme = t;
  $('meta[name=theme-color]').content = t === 'dark' ? '#100f16' : '#ffffff';
}

// Di halaman detail, Beli/Jual langsung terisi asetnya.
function mulai(tipe) {
  if (S.lihat) return;
  const a = rute().h === 'aset' && asetRute();
  bukaTransaksi(a ? { tipe, jenis: a.jenis, kode: a.kode } : { tipe });
}

const AKSI = {
  beli: () => mulai('Beli'),
  jual: () => mulai('Jual'),
  impor: () => !S.lihat && bukaImpor(),
  target: () => !S.lihat && bukaTarget(),
  sembunyi: () => { gantiSembunyi(); render(); },
  urut: (el) => {
    S.naik = S.urut === el.dataset.v ? !S.naik : el.dataset.v === 'kode';
    S.urut = el.dataset.v;
    $('#tabelAset').innerHTML = isiTabel();
  },
  batang: (el) => {
    const w = el.closest('.batang'), ket = $('.ket', w), lagi = el.getAttribute('aria-pressed') === 'true';
    $$('button', w).forEach((b) => b.setAttribute('aria-pressed', b === el && !lagi));
    ket.textContent = lagi ? ket.dataset.awal : el.dataset.teks;
  },
  segar: perbaruiHarga,
  muat,
  ubah: (el) => {
    const t = transaksi().find((x) => x.id === el.dataset.id);
    if (S.lihat) return;
    if (!t?.id) return toast('Baris tanpa ID: ubah di spreadsheet.');
    if (t.tipe === 'Dividen') toast(`Pemasukan ${t.kode} ${rp(t.nominal)}`, { label: 'Hapus', fn: () => hapusTransaksi(t) });
    else bukaTransaksi(t);
  },
  atur: () => !S.lihat && bukaAtur(asetRute()),
  anggota: () => { location.hash = '#/anggota'; },
  logo: bukaLogo,
  lihat: (el) => ganti(el.dataset.id),
  kembaliSaya: () => ganti(''),
  resetAkun: (el) => aksiAnggota({ aksi: 'reset', id: el.dataset.id }),
  statusAkun: (el) => aksiAnggota({ aksi: 'status', id: el.dataset.id, status: el.dataset.v }),
  saring: (el) => { S.saring = el.dataset.v; render(); },
  saringTrx: (el) => { S.saringTrx = el.dataset.v; render(); },
  periode: (el) => { S.periode = el.dataset.v; render(); },
  rentang: (el) => {
    S.rentang = el.dataset.v;
    $$('[data-act=rentang][aria-pressed]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === S.rentang));
    isiDetail(asetRute());
  },
  klass: (el) => {
    S.saring = el.dataset.v;
    if (rute().h === 'beranda') render(); else location.hash = '#/';
  },
  tema: () => {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    setTema(t);
    try { localStorage.setItem('inv_theme', t); } catch { }
    render();
  },
  keluar: async () => {
    S.lihat = '';
    try { await api('/api/auth/logout', {}); keLogin(''); location.href = '/'; }
    catch (e) { toast(e.message); }
  },
};

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  if (S.DATA) AKSI[el.dataset.act]?.(el);
  else if (el.dataset.act === 'muat') muat();
});

// ---------- mulai ----------
try { setTema(localStorage.getItem('inv_theme') || 'light'); } catch { }
$$('dialog').forEach(pasangSheet);
$$('[data-ikon]').forEach((el) => el.insertAdjacentHTML('afterbegin', ikon(el.dataset.ikon)));
pasangForm({ data: () => S.DATA, muatUlang: muat, hapusTransaksi, perbaruiHarga });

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
  try { S.DATA = JSON.parse(localStorage.getItem(SIMPAN)); } catch { }
  if (S.DATA) { $('#app').hidden = false; render(); }
  muat();
}
