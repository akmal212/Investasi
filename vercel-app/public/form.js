// Sheet: tambah/ubah transaksi, atur aset, impor CSV.
import { $, $$, esc, num, rp, tgl, isObligasi, api, toast, buka, tutup, bacaAngka, tulisAngka, formatAngka } from './ui.js';
import { tr } from './bahasa.js';

const JENIS = ['Saham ID', 'Saham US', 'ETF', 'Reksa Dana', 'Obligasi FR', 'SBN Ritel'];
const HINT = {
  'Saham ID': 'Kode IDX, misalnya BBCA.',
  'Saham US': 'Ticker, misalnya AAPL.',
  'ETF': 'ETF bursa Amerika, misalnya QQQM. ETF Indonesia pilih Saham ID.',
  'Reksa Dana': 'Ketik minimal 3 huruf, lalu pilih dari daftar.',
  'Obligasi FR': 'Seri, misalnya FR0109.',
  'SBN Ritel': 'Seri dengan tenornya, misalnya ORI027T3 atau SBR014T2.',
};

let ctx;                 // { data(), muatUlang(), hapusTransaksi(t), perbaruiHarga() }
let f = {};              // keadaan form transaksi
let seri = null;         // daftar seri obligasi
let pilihanRd = null;

const z = (n) => String(n).padStart(2, '0');
const aset = () => ctx.data()?.assets || [];

// Harga satu unit dalam Rupiah (untuk bantuan hitung total).
function hargaRp(a) {
  if (!a || !(a.harga > 0)) return 0;
  if (isObligasi(a.jenis)) return a.harga / 100;
  return a.satuan === 'USD' ? a.harga * ctx.data().kurs : a.harga;
}

// Aset yang sudah dipegang dan cocok dengan isian sekarang.
function asetCocok() {
  const k = $('#fKode').value.trim().toLowerCase();
  return aset().find((a) => a.jenis === f.jenis && (a.kode.toLowerCase() === k || (pilihanRd && a.idSumber === pilihanRd.id)));
}

function pasangCari(input, box, pilih, aktif = () => true) {
  let timer, urutan = 0;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    pilih(null);
    const q = aktif() ? input.value.trim() : '', ke = ++urutan;
    if (q.length < 3) { box.innerHTML = ''; return; }
    timer = setTimeout(async () => {
      box.innerHTML = `<p>${tr('Mencari…')}</p>`;
      try {
        const { hasil } = await api('/api/cari?q=' + encodeURIComponent(q));
        if (ke !== urutan) return;
        box.innerHTML = hasil.length ? hasil.map((x, i) => `<button type="button" data-i="${i}">${esc(x.nama)}
          <small>${esc([x.jenis, x.syariah ? tr('syariah') : '', 'NAB ' + (x.mataUang === 'USD' ? '$' : 'Rp ') + num(x.nab, 4), tgl(x.tanggal)].filter(Boolean).join(' · '))}</small></button>`).join('')
          : `<p>${tr('Tidak ditemukan. Coba kata yang lebih pendek.')}</p>`;
        $$('button', box).forEach((b) => b.onclick = () => {
          const x = hasil[b.dataset.i];
          input.value = x.nama; box.innerHTML = ''; pilih(x);
        });
      } catch (e) { if (ke === urutan) box.innerHTML = '<p>' + esc(e.message) + '</p>'; }
    }, 350);
  });
}

// ---------- form transaksi ----------
function segarkanForm() {
  const j = f.jenis, b = isObligasi(j), rd = j === 'Reksa Dana';
  $('#trxDlg').dataset.tipe = f.tipe;
  $$('#tipeSeg button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.v === f.tipe));
  $$('#fJenis button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.v === j));
  $('#lKode').textContent = tr(rd ? 'Nama reksa dana' : b ? 'Seri' : 'Kode saham atau ETF');
  $('#hKode').textContent = tr(HINT[j]);
  $('#lUnit').textContent = tr(b ? 'Nilai nominal (Rp)' : rd ? 'Unit penyertaan' : 'Lembar');
  const masuk = f.tipe === 'Dividen';   // pemasukan: tanpa jumlah unit
  $('#lNominal').textContent = tr(f.tipe === 'Jual' ? 'Total diterima (Rp)' : masuk ? 'Kupon / dividen diterima (Rp)' : 'Total dibayar (Rp)');
  $('#fUnit').closest('.f').hidden = masuk;
  $('.angka').classList.toggle('satu', masuk);
  $('#gBond').hidden = !b || masuk;
  $('#fKode').style.textTransform = rd ? 'none' : 'uppercase';

  // pintasan: aset yang sudah dimiliki
  const punya = aset().filter((a) => a.jenis === j).slice(0, 6);
  $('#fPunya').innerHTML = punya.map((a) => `<button type="button" class="chip" data-k="${esc(a.kode)}">${esc(a.kode)}</button>`).join('');
  $$('#fPunya button').forEach((x) => x.onclick = () => { $('#fKode').value = x.dataset.k; $('#fSaran').innerHTML = ''; pilihanRd = null; bantu(); });

  const daftar = b && seri ? Object.keys(seri).filter((k) => j === 'Obligasi FR' ? k.startsWith('FR') : !/^(FR|PBS)/.test(k)) : [];
  $('#kodeList').innerHTML = daftar.map((k) => `<option value="${esc(k)}">`).join('');
  if (b && !seri) {
    seri = {};
    api('/api/cari?seri=1').then((r) => { seri = r.seri; segarkanForm(); }).catch(() => { seri = null; });
  }
  bantu();
}

// Baris bantuan di bawah angka + tulisan tombol.
function bantu() {
  const a = asetCocok(), unit = f.tipe === 'Dividen' ? 0 : bacaAngka($('#fUnit').value), total = bacaAngka($('#fNominal').value);
  const chips = [];
  if (f.tipe === 'Jual' && a && !f.id) chips.push(['semua', tr('Jual semua ({n})', { n: num(a.unit) })]);
  const h = hargaRp(a);
  if (h && unit && !f.id) chips.push(['harga', tr('Pakai harga sekarang: {n}', { n: rp(unit * h) })]);
  let teks = '';
  if (f.jenis === 'Saham ID' && unit) teks = tr('{n} lot', { n: num(unit / 100, 2) });
  if (unit && total && !isObligasi(f.jenis)) teks += (teks ? ' · ' : '') + tr(f.jenis === 'Reksa Dana' ? '{n} per unit' : '{n} per lembar', { n: rp(total / unit) });
  $('#fBantu').innerHTML = chips.map(([k, t]) => `<button type="button" class="chip" data-b="${k}">${esc(t)}</button>`).join('') + (teks ? `<span>${esc(teks)}</span>` : '');
  $$('#fBantu button').forEach((x) => x.onclick = () => {
    if (x.dataset.b === 'semua') $('#fUnit').value = tulisAngka(a.unit);
    if (h) $('#fNominal').value = tulisAngka(Math.round(bacaAngka($('#fUnit').value) * h));
    bantu();
  });
  $('#fSave').textContent = f.id ? tr('Simpan perubahan') : tr(f.tipe === 'Dividen' ? 'Catat pemasukan' : f.tipe) + (total ? ' ' + rp(total) : '');
}

// awal: { tipe, jenis, kode } atau transaksi yang mau diubah
export function bukaTransaksi(awal = {}) {
  const now = new Date();
  f = { id: awal.id || '', tipe: awal.tipe || 'Beli', jenis: awal.jenis || f.jenis || 'Saham ID' };
  pilihanRd = awal.rd || null;
  $('#trxForm').reset();
  $('#trxJudul').textContent = tr(f.id ? 'Ubah transaksi' : 'Transaksi baru');
  $('#fKode').value = awal.kode || '';
  $('#fUnit').value = tulisAngka(awal.unit);
  $('#fNominal').value = tulisAngka(awal.nominal);
  $('#fTanggal').value = awal.tanggal || `${now.getFullYear()}-${z(now.getMonth() + 1)}-${z(now.getDate())}`;
  $('#fJam').value = awal.jam || `${z(now.getHours())}:${z(now.getMinutes())}`;
  $('#fCatatan').value = awal.catatan || '';
  $('#gCatatan').open = !!awal.catatan;
  $('#fHapus').hidden = !f.id;
  $('#fHapus').onclick = () => { tutup($('#trxDlg')); ctx.hapusTransaksi(awal); };
  $('#fHint').textContent = ''; $('#fSaran').innerHTML = '';
  $('#fSave').disabled = false;
  segarkanForm();
  buka($('#trxDlg'));
}

async function kirim(ev) {
  ev.preventDefault();
  const rd = f.jenis === 'Reksa Dana';
  const salah = (pesan, el) => { $('#fHint').textContent = tr(pesan); el?.focus(); };
  let kode = $('#fKode').value.trim(), idSumber = '', mataUang = '', nama = '';
  if (!kode) return salah(rd ? 'Isi nama reksa dananya' : 'Isi kodenya', $('#fKode'));
  if (rd) {
    // reksa dana yang sudah dimiliki: pakai kode lamanya supaya tidak jadi aset ganda
    const punya = asetCocok();
    if (punya) kode = punya.kode;
    else if (!pilihanRd && !f.id && f.tipe !== 'Dividen') return salah('Pilih reksa dananya dari daftar', $('#fKode'));
    if (pilihanRd) ({ id: idSumber, mataUang, nama } = pilihanRd);
  }
  const unit = bacaAngka($('#fUnit').value), nominal = bacaAngka($('#fNominal').value);
  if (!unit && f.tipe !== 'Dividen') return salah('Isi jumlahnya', $('#fUnit'));
  if (!nominal) return salah('Isi total rupiahnya', $('#fNominal'));

  const btn = $('#fSave'); btn.disabled = true; btn.textContent = tr('Menyimpan…');
  $('#fHint').textContent = '';
  try {
    const r = await api('/api/transaksi', {
      aksi: f.id ? 'ubah' : 'tambah', id: f.id, tipe: f.tipe, jenis: f.jenis, kode, nama, idSumber, mataUang, unit, nominal,
      tanggal: $('#fTanggal').value, jam: $('#fJam').value, catatan: $('#fCatatan').value,
      kupon: $('#fKupon').value, jatuhTempo: $('#fJT').value,
    });
    tutup($('#trxDlg'));
    const sebut = rd ? kode : kode.toUpperCase();
    toast(r.peringatan ? tr('Tersimpan. {n}', { n: tr(r.peringatan) }) : f.id ? tr('Perubahan disimpan') : tr('{t} {k} tercatat', { t: tr(f.tipe === 'Dividen' ? 'Pemasukan' : f.tipe), k: sebut.slice(0, 24) }));
    await ctx.muatUlang();
  } catch (e) { salah(e.message); }
  btn.disabled = false;
  bantu();
}

// ---------- atur aset (harga manual, tautan reksa dana, kupon) ----------
let diatur = null, taut = null;
export function bukaAtur(a) {
  diatur = a; taut = null;
  const fr = a.jenis === 'Obligasi FR', rd = a.jenis === 'Reksa Dana';
  $('#asetForm').reset();
  $('#aJudul').textContent = tr('Atur {n}', { n: a.kode });
  $('#aGHarga').hidden = !fr;
  $('#aGCari').hidden = !rd;
  $('#aGBond').hidden = !isObligasi(a.jenis);
  $('#aKupon').value = a.kupon ?? ''; $('#aJT').value = a.jatuhTempo || '';
  $('#aHint').textContent = ''; $('#aSaran').innerHTML = '';
  buka($('#asetDlg'));
}

async function simpanAtur(ev) {
  ev.preventDefault();
  const body = { aksi: 'aset', kode: diatur.kode };
  if (diatur.jenis === 'Reksa Dana') {
    if (!taut) { $('#aHint').textContent = tr('Pilih reksa dana dari daftar'); return; }
    Object.assign(body, { idSumber: taut.id, nama: taut.nama });
  } else {
    Object.assign(body, { harga: bacaAngka($('#aHarga').value) || '', kupon: $('#aKupon').value, jatuhTempo: $('#aJT').value });
  }
  const btn = $('#aSave'); btn.disabled = true; btn.textContent = tr('Menyimpan…');
  try {
    const r = await api('/api/harga', body);
    tutup($('#asetDlg'));
    toast(tr(r.peringatan || 'Tersimpan'));
    await ctx.muatUlang();
  } catch (e) { $('#aHint').textContent = e.message; }
  btn.disabled = false; btn.textContent = tr('Simpan');
}

// ---------- target ----------
const KELAS = ['Saham', 'ETF', 'Reksa Dana', 'Obligasi'];
const persen = () => KELAS.map((k, i) => Number($('#tPorsi' + i).value) || 0);
const jumlahPorsi = () => { const j = persen().reduce((a, b) => a + b, 0); $('#tJumlah').textContent = j ? tr('Jumlah {n}%', { n: num(j, 2) }) + (Math.abs(j - 100) > 0.01 ? tr(', harus 100%') : '') : tr('Boleh dikosongkan.'); };

export function bukaTarget() {
  const t = ctx.data().target || { porsi: {} };
  $('#targetForm').reset();
  $('#tTotal').value = t.total ? tulisAngka(t.total) : '';
  $('#tTanggal').value = t.tanggal || '';
  KELAS.forEach((k, i) => { $('#tPorsi' + i).value = t.porsi?.[k] ?? ''; });
  $('#tHint').textContent = '';
  jumlahPorsi();
  buka($('#targetDlg'));
}

async function simpanTarget(ev) {
  ev.preventDefault();
  const btn = $('#tSave'); btn.disabled = true; btn.textContent = tr('Menyimpan…');
  try {
    const p = persen();
    await api('/api/transaksi', { aksi: 'target', total: bacaAngka($('#tTotal').value), tanggal: $('#tTanggal').value, porsi: Object.fromEntries(KELAS.map((k, i) => [k, p[i]])) });
    tutup($('#targetDlg'));
    toast(tr('Target disimpan'));
    await ctx.muatUlang();
  } catch (e) { $('#tHint').textContent = e.message; }
  btn.disabled = false; btn.textContent = tr('Simpan target');
}

// ---------- impor file (Bibit PDF, Pluang CSV, CSV sendiri) ----------
let berkas = '';
export function bukaImpor() {
  berkas = '';
  $('#iFile').value = ''; $('#iHasil').textContent = ''; $('#iIkut').checked = false; $('#iMirip').hidden = true;
  $('#iSave').disabled = true; $('#iSave').textContent = tr('Simpan');
  buka($('#imporDlg'));
}

const keBase64 = (file) => new Promise((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(',')[1] || '');
  r.onerror = () => no(new Error(tr('File tidak bisa dibaca')));
  r.readAsDataURL(file);
});

const kirimImpor = (simpan) => api('/api/transaksi', { aksi: 'impor', file: berkas, ikutMirip: $('#iIkut').checked, simpan });

async function periksa() {
  const file = $('#iFile').files[0];
  $('#iSave').disabled = true;
  if (!file) return;
  $('#iHasil').textContent = tr('Membaca file…');
  try {
    if (file.size > 2.5 * 1024 * 1024) throw new Error(tr('File terlalu besar (maksimal 2,5 MB).'));
    berkas = await keBase64(file);
    await pratinjau();
  } catch (e) { $('#iHasil').textContent = e.message; }
}

async function pratinjau() {
  const r = await kirimImpor(false);
  const n = r.baru + r.diubah;
  $('#iMirip').hidden = !r.mirip;
  $('#iHasil').innerHTML = `<p>${esc(r.sumber)}: <b>${r.baru}</b> ${tr('transaksi baru')}, ${tr('{n} sudah ada', { n: r.duplikat })}${r.diubah ? tr(', {n} diperbarui', { n: r.diubah }) : ''}${r.jumlahGalat ? tr(', {n} bermasalah', { n: r.jumlahGalat }) : ''}.</p>` +
    r.catatan.map((c) => `<p>${esc(tr(c))}</p>`).join('') +
    r.contoh.map((t) => `<p class="contoh">${esc(`${tgl(t.tanggal)} · ${tr(t.tipe)} · ${t.kode}`)}<b>${rp(t.nominal)}</b></p>`).join('') +
    (r.galat.length ? '<ul>' + r.galat.map((g) => `<li>${g.nomor ? tr('Baris {n}: ', { n: g.nomor }) : ''}${esc(tr(g.pesan))}</li>`).join('') + '</ul>' : '');
  $('#iSave').disabled = !n || r.blok;
  $('#iSave').textContent = n ? tr('Simpan {n} transaksi', { n }) : tr('Simpan');
}

async function simpanImpor() {
  $('#iSave').disabled = true; $('#iSave').textContent = tr('Menyimpan…');
  try {
    const r = await kirimImpor(true);
    tutup($('#imporDlg'));
    toast(tr('{n} transaksi diimpor. Mengambil harga…', { n: r.baru + r.diubah }));
    await ctx.muatUlang();
    ctx.perbaruiHarga();
  } catch (e) { $('#iHasil').textContent = e.message; $('#iSave').disabled = false; $('#iSave').textContent = tr('Coba lagi'); }
}

function contohCsv(ev) {
  ev.preventDefault();
  const isi = 'Tanggal;Jam;Tipe;Jenis;Kode;Unit;Nominal;Catatan\n2026-05-03;09:30;Beli;Saham ID;BBCA;100;950000;\n2026-06-10;14:00;Beli;ETF;QQQM;0,133;420000;\n';
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([isi], { type: 'text/csv' })), download: 'contoh-transaksi.csv' });
  a.click();
  URL.revokeObjectURL(a.href);
}

export function pasangForm(konteks) {
  ctx = konteks;
  $('#fJenis').innerHTML = JENIS.map((j) => `<button type="button" class="chip" data-v="${j}">${tr(j)}</button>`).join('');
  $$('#fJenis button').forEach((b) => b.onclick = () => {
    f.jenis = b.dataset.v; pilihanRd = null;
    $('#fKode').value = ''; $('#fKupon').value = ''; $('#fSaran').innerHTML = '';
    segarkanForm();
  });
  $$('#tipeSeg button').forEach((b) => b.onclick = () => { f.tipe = b.dataset.v; segarkanForm(); });
  formatAngka($('#fUnit')); formatAngka($('#fNominal')); formatAngka($('#aHarga')); formatAngka($('#tTotal'));
  $('#tPorsi').innerHTML = KELAS.map((k, i) => `<div class="f"><label for="tPorsi${i}">${tr(k)} (%)</label><input id="tPorsi${i}" type="number" inputmode="decimal" min="0" max="100" step="any" placeholder="0"></div>`).join('');
  $('#tPorsi').addEventListener('input', jumlahPorsi);
  $('#targetForm').onsubmit = simpanTarget;
  ['#fUnit', '#fNominal', '#fKode'].forEach((s) => $(s).addEventListener('input', bantu));
  $('#fKode').addEventListener('change', () => {
    const s = seri?.[$('#fKode').value.toUpperCase().replace(/[\s-]/g, '')];
    if (isObligasi(f.jenis) && s?.kupon && !$('#fKupon').value) $('#fKupon').value = s.kupon;
  });
  pasangCari($('#fKode'), $('#fSaran'), (x) => { pilihanRd = x; bantu(); }, () => f.jenis === 'Reksa Dana');
  pasangCari($('#aCari'), $('#aSaran'), (x) => { taut = x; });
  $('#trxForm').onsubmit = kirim;
  $('#asetForm').onsubmit = simpanAtur;
  $('#iFile').onchange = periksa;
  $('#iIkut').onchange = () => pratinjau().catch((e) => { $('#iHasil').textContent = e.message; });
  $('#iSave').onclick = simpanImpor;
  $('#contohCsv').onclick = contohCsv;
}
