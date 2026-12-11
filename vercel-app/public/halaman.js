// Halaman beranda dan portofolio.
import { esc, num, rp, plus, pct, arah, tgl, isObligasi, WARNA, ikon, tersembunyi } from './ui.js';
import { gambar, donat, batang } from './grafik.js';
import { tr } from './bahasa.js';
import { deretModal, perubahan, jadwalKupon, perBulan, dividenDiterima, alokasiKelas } from './analisis.js';
import { S, transaksi, jumlah, barisTrx, barisAset, isiDaftarAset, isiTabel, chips, kotakCari, kepala, kosong, kartu } from './bagian.js';

const PERIODE = { '1 bln': 30, '3 bln': 90, '1 thn': 365, 'Semua': 0 };
const tombolKecil = (aksi, teks) => `<button type="button" class="chip" data-act="${aksi}">${teks}</button>`;

// Nilai vs modal dari catatan harian; sebelum ada 2 catatan, modal disetor dari transaksi.
function deretGrafik() {
  const hariIni = new Date().toDateString();
  const h = S.DATA.history.filter((p) => new Date(p[0]).toDateString() !== hariIni);
  if (S.DATA.assets.length) h.push([Date.now(), jumlah(S.DATA.assets, 'nilai'), jumlah(S.DATA.assets, 'modal')]);
  const adaNilai = h.length >= 2;
  const titik = adaNilai ? h : deretModal(transaksi());
  const hari = PERIODE[S.periode];
  if (!hari || !titik.length) return { adaNilai, titik };
  const f = titik.filter((p) => p[0] >= titik[titik.length - 1][0] - hari * 86400000);
  return { adaNilai, titik: f.length >= 2 ? f : titik.slice(-2) };
}

export function isiGrafikBeranda() {
  const el = document.getElementById('gPorto');
  if (!el) return;
  const { titik } = deretGrafik();
  if (titik.length > 1) gambar(el, titik);
  else el.innerHTML = `<p class="redup">${tr('Grafik muncul setelah ada transaksi di tanggal sebelum hari ini.')}</p>`;
}

function kartuAlokasi(kelas, rinci) {
  const t = S.DATA.target, al = alokasiKelas(S.DATA.assets, t?.porsi);
  const isi = al.length ? `<div class="al">${donat(al)}<div class="al-daftar">${al.map((k) => `<button type="button" data-act="klass" data-v="${esc(k.nama)}">
      <i style="background:${WARNA[k.nama]}"></i><span>${esc(tr(k.nama))}</span><b>${num(k.persen * 100, 1)}%</b>
      ${rinci ? `<small>${rp(k.nilai)}${k.n ? `, <em class="${arah(k.nilai - k.modal)}">${plus(k.nilai - k.modal)}</em>` : ''}</small>` : ''}
      ${rinci && k.target ? `<span class="banding-porsi" style="--p:${k.persen * 100}%;--t:${k.target}%;--w:${WARNA[k.nama]}"></span>
      <small>${tr('target {n}%', { n: num(k.target, 1) })}, ${tersembunyi() ? tr('selisih disembunyikan') : Math.abs(k.selisih) < 1000 ? tr('sudah pas') : k.selisih > 0 ? tr('kurang {n}', { n: rp(k.selisih) }) : tr('lebih {n}', { n: rp(-k.selisih) })}</small>` : ''}
    </button>`).join('')}</div></div>` : `<p class="redup-k">${tr('Belum ada aset untuk dihitung.')}</p>`;
  return kartu(kelas, tr('Alokasi'), isi, rinci && !S.DATA.lihat ? tombolKecil('target', tr(t?.porsi && Object.keys(t.porsi).length ? 'Ubah target' : 'Atur target')) : '');
}

function kartuTarget(kelas) {
  const t = S.DATA.target, total = jumlah(S.DATA.assets, 'nilai');
  if (!t?.total) {
    return kartu(kelas, tr('Target'), `<p class="redup-k">${tr('Tentukan angka yang ingin kamu capai, lalu pantau progresnya di sini.')}</p>${S.DATA.lihat ? '' : `<button type="button" class="btn lime kecil" data-act="target">${tr('Buat target')}</button>`}`);
  }
  const p = total / t.total, kurang = Math.max(t.total - total, 0);
  const bulan = t.tanggal ? Math.ceil((new Date(t.tanggal) - Date.now()) / (30.4 * 86400000)) : 0;
  return kartu(kelas, tr('Target'), `<div class="angka-besar">${num(Math.min(p, 9.99) * 100, 1)}%</div>
    <div class="progres" role="progressbar" aria-valuenow="${Math.round(p * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.min(p, 1) * 100}%"></i></div>
    <p class="redup-k">${tr('dari {n}', { n: rp(t.total) })}${t.tanggal ? tr(' pada {n}', { n: tgl(t.tanggal) }) : ''}</p>
    <p>${!kurang ? tr('Target sudah tercapai.') : bulan > 0 ? tr('Perlu sekitar {n} per bulan selama {b} bulan, tanpa menghitung imbal hasil.', { n: `<b>${rp(kurang / bulan)}</b>`, b: bulan }) : tr('Kurang {n}.', { n: `<b>${rp(kurang)}</b>` })}</p>`,
    S.DATA.lihat ? '' : tombolKecil('target', tr('Ubah')));
}

const barisJadwal = (x) => `<li><span class="tgl"><b>${Number(x.tanggal.slice(8))}</b><small>${tgl(x.tanggal, { month: 'short' })}</small></span><span class="tengah"><b>${esc(x.kode)}</b><small>${x.ket}</small></span><b>${rp(x.jumlah)}</b></li>`;
const jadwal = (n) => jadwalKupon(S.DATA.assets).slice(0, n).map((x) => barisJadwal({ ...x, ket: tr('perkiraan kupon') })).join('');

function kartuBerikutnya(kelas) {
  const isi = jadwal(4);
  const diterima = jumlah(dividenDiterima(transaksi()), 'jumlah');
  const kurang = S.DATA.assets.filter((a) => kekurangan(a));
  const ajakan = kurang.length
    ? `<p class="redup-k">${tr('Lengkapi data ini supaya jadwal kuponnya muncul:')}</p><ul class="jadwal">${kurang.map((a) => `<li><a class="tengah" href="#/aset/${encodeURIComponent(a.kode)}"><b>${esc(a.kode)}</b><small class="peringatan">${kekurangan(a)}</small></a></li>`).join('')}</ul>`
    : `<p class="redup-k">${tr('Jadwal kupon muncul kalau kamu punya obligasi atau SBN.')}</p>`;
  return kartu(kelas, tr('Pemasukan berikutnya'), (isi ? `<ul class="jadwal">${isi}</ul>` : ajakan) +
    (diterima ? `<p class="redup-k">${tr('Sudah diterima:')} <b>${rp(diterima)}</b></p>` : ''));
}

// Data obligasi yang masih perlu diisi supaya jadwalnya bisa dihitung ('' = lengkap).
function kekurangan(a) {
  if (!isObligasi(a.jenis)) return '';
  const k = [a.kupon === null && tr('kupon'), !a.jatuhTempo && tr('jatuh tempo')].filter(Boolean);
  return k.length ? tr('isi {n}', { n: k.join(tr(' dan ')) }) : '';
}

// Akun baru: tiga langkah, bukan kartu-kartu kosong.
function panduan() {
  const langkah = [
    ['impor', 'gelap', 'impor', 'Impor riwayat', 'Unggah PDF dari Bibit atau CSV dari Pluang. Semua transaksi lama masuk sekaligus.'],
    ['beli', 'lime', 'beli', 'Catat pembelian', 'Isi satu per satu: saham, ETF, reksa dana, FR, atau SBN.'],
    ['target', 'ungu', 'porto', 'Buat target', 'Tentukan angka tujuan dan porsi tiap jenis aset.'],
  ];
  return `<section class="panduan p12"><h2>${tr('Mulai dari sini')}</h2><div>${langkah.map(([a, w, i, j, k]) => `<button type="button" class="${w}" data-act="${a}">${ikon(i)}<b>${tr(j)}</b><span>${tr(k)}</span></button>`).join('')}</div></section>`;
}

export function beranda() {
  const { DATA } = S;
  const total = jumlah(DATA.assets, 'nilai'), modal = jumlah(DATA.assets, 'modal'), pl = total - modal;
  const kupon = jumlah(DATA.assets, 'kuponBulan');
  const ada = [...new Set(DATA.assets.map((a) => a.klass))];
  if (S.saring !== 'Semua' && !ada.includes(S.saring)) S.saring = 'Semua';
  const nama = DATA.lihat?.nama || DATA.nama || DATA.email;
  const baru = !transaksi().length && !DATA.assets.length;

  const ubah = (label, jarak) => {
    const p = perubahan(DATA.history, total, modal, jarak);
    return p ? `<div class="ubin"><small>${tr(label)}</small><b class="${arah(p.selisih)}">${plus(p.selisih)}</b><small class="${arah(p.selisih)}">${pct(p.persen)}</small></div>` : '';
  };
  const naikTurun = DATA.assets.filter((a) => !a.noPrice && Math.abs(a.pl) >= 1).sort((a, b) => b.plPct - a.plPct);
  const untung = naikTurun.filter((a) => a.pl > 0).slice(0, 3), rugi = naikTurun.filter((a) => a.pl < 0).slice(-3).reverse();
  const { adaNilai } = deretGrafik();
  const terakhir = transaksi().slice(0, 5);

  return `
  <header class="kepala sapa">
    ${document.documentElement.dataset.logo ? `<img class="logo" src="${esc(document.documentElement.dataset.logo)}" alt="Logo">` : `<span class="avatar">${esc(nama[0].toUpperCase())}</span>`}
    <span class="tengah"><small>${tr('Halo,')}</small><b>${esc(nama)}</b></span>
    <button type="button" class="bulat" data-act="sembunyi" aria-pressed="${tersembunyi()}" aria-label="${tr(tersembunyi() ? 'Tampilkan nominal' : 'Sembunyikan nominal')}">${ikon(tersembunyi() ? 'mataTutup' : 'mata')}</button>
    <button type="button" class="bulat gelap" data-act="segar" aria-label="${tr('Perbarui harga')}">${ikon('segar')}</button>
  </header>
  <div class="papan">
    <div class="p4 urut1">
      <section class="saldo">
        <div class="atas"><span>${tr('Total aset')}</span><span class="pil">${kupon ? tr('Kupon {n}/bln', { n: rp(kupon) }) : tr('{n} aset', { n: DATA.assets.length })}</span></div>
        <div class="besar">${rp(total)}</div>
        <div class="bawah">${modal ? `<span>${plus(pl)}</span><b class="${arah(pl)}">${pct(pl / modal)}</b><span>${tr('dari modal {n}', { n: rp(modal) })}</span>` : `<span>${tr('Belum ada transaksi')}</span>`}</div>
      </section>
      <nav class="aksi">
        <button type="button" class="gelap" data-act="jual">${ikon('jual')}<span>${tr('Jual')}</span></button>
        <button type="button" class="ungu" data-act="impor">${ikon('impor')}<span>${tr('Impor')}</span></button>
        <button type="button" class="lime" data-act="beli">${ikon('beli')}<span>${tr('Beli')}</span></button>
      </nav>
      <div class="ubin-grid">${ubah('Untung/rugi sejak catatan terakhir', 1)}${ubah('Untung/rugi 30 hari', 30)}</div>
    </div>
    ${baru && !DATA.lihat ? panduan() : `
    <section class="gelap-kartu p8 urut2">
      <div class="g-atas"><h2>${tr(adaNilai ? 'Pertumbuhan' : 'Modal disetor')}</h2>${chips('periode', Object.keys(PERIODE), S.periode)}</div>
      <div class="grafik tinggi" id="gPorto"></div>
      <div class="kunci">${adaNilai ? `<span>${tr('Nilai')}</span><span class="k2">${tr('Modal')}</span>` : `<span>${tr('Modal')}</span><small>${tr('Garis nilai muncul setelah tercatat di dua hari berbeda.')}</small>`}</div>
    </section>
    ${kartuAlokasi('p4 urut4', false)}
    ${kartuTarget('p4 urut5')}
    ${kartuBerikutnya('p4 urut6')}
    <section class="p8 urut3">
      <div class="judul"><h2>${tr('Aset kamu')}</h2>${DATA.assets.length > 4 ? kotakCari('cariAset', S.cari, tr('Cari aset')) : ''}</div>
      ${ada.length > 1 ? chips('saring', ['Semua', ...ada], S.saring) : ''}
      <div class="daftar kisi-aset" id="daftarAset">${isiDaftarAset()}</div>
    </section>
    <div class="p4 urut7">
      ${untung.length ? `<div class="judul"><h2>${tr('Paling untung')}</h2></div><div class="daftar">${untung.map(barisAset).join('')}</div>` : ''}
      ${rugi.length ? `<div class="judul"><h2>${tr('Paling turun')}</h2></div><div class="daftar">${rugi.map(barisAset).join('')}</div>` : ''}
      ${terakhir.length ? `<div class="judul"><h2>${tr('Transaksi terakhir')}</h2><a class="chip" href="#/transaksi">${tr('Semua')}</a></div><div class="daftar">${terakhir.map(barisTrx).join('')}</div>` : ''}
    </div>`}
  </div>`;
}

export function portofolio() {
  const { DATA } = S;
  if (!DATA.assets.length && !transaksi().length) return kepala(tr('Portofolio')) + kosong(tr('Belum ada yang bisa dianalisis. Impor riwayat atau catat pembelian dulu.'), `<button type="button" class="btn lime" data-act="impor">${tr('Impor riwayat')}</button>`);
  const terima = dividenDiterima(transaksi()), akan = jadwalKupon(DATA.assets);
  const bond = DATA.assets.filter((a) => isObligasi(a.jenis));
  const tempo = bond.filter((a) => a.jatuhTempo).sort((a, b) => a.jatuhTempo.localeCompare(b.jatuhTempo));
  const kurang = bond.filter((a) => kekurangan(a));

  return `${kepala(tr('Portofolio'))}
  <div class="papan">
    <section class="p8">
      <div class="judul"><h2>${tr('{n} aset', { n: DATA.assets.length })}</h2>${kotakCari('cariTabel', S.cari, tr('Cari aset'))}</div>
      <div class="tabel" id="tabelAset">${isiTabel()}</div>
    </section>
    ${kartuAlokasi('p4', true)}
    ${kartu('p6', tr('Pemasukan diterima'), terima.length ? batang(perBulan(terima, -11), tr('Pemasukan per bulan')) : `<p class="redup-k">${tr('Belum ada catatan. Dividen dari impor Pluang masuk ke sini; kupon bisa kamu catat lewat Catat transaksi, pilih Pemasukan.')}</p>`)}
    ${kartu('p6', tr('Perkiraan kupon'), akan.length ? batang(perBulan(akan, 0), tr('Perkiraan kupon per bulan')) + `<p class="redup-k">${tr('Sebelum pajak, belum tentu sama persis dengan yang masuk rekening.')}</p>` : `<p class="redup-k">${tr('Muncul setelah ada obligasi atau SBN dengan kupon dan jatuh tempo.')}</p>`)}
    ${akan.length ? kartu('p6', tr('Jadwal kupon terdekat'), `<ul class="jadwal">${jadwal(6)}</ul>`) : ''}
    ${bond.length ? kartu('p6', tr('Jatuh tempo'), `<ul class="jadwal">${tempo.map((a) => `<li><span class="tgl"><b>${a.jatuhTempo.slice(0, 4)}</b><small>${tgl(a.jatuhTempo, { month: 'short' })}</small></span><a class="tengah" href="#/aset/${encodeURIComponent(a.kode)}"><b>${esc(a.kode)}</b><small>${esc(tr(a.jenis))}</small></a><b>${rp(a.unit)}</b></li>`).join('')}
      ${kurang.map((a) => `<li><a class="tengah" href="#/aset/${encodeURIComponent(a.kode)}"><b>${esc(a.kode)}</b><small class="peringatan">${kekurangan(a)}</small></a></li>`).join('')}</ul>`) : ''}
  </div>`;
}
