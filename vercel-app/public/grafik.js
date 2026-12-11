// Grafik SVG: lilin (saham/ETF), garis (reksa dana, portofolio), dan grafik mini.
import { $, esc, num, rp, api, tersembunyi, WARNA } from './ui.js';
import { tr, LOKAL } from './bahasa.js';

export const ringkas = (v) => tersembunyi() ? '•••' : Math.abs(v) >= 1e9 ? num(v / 1e9, 2) + 'M' : Math.abs(v) >= 1e6 ? num(v / 1e6, 2) + 'jt' : num(v, v < 1000 ? 2 : 0);
const hari = (t) => new Date(t).toLocaleDateString(LOKAL, { day: 'numeric', month: 'short', year: '2-digit' });

// titik lilin: [t,o,h,l,c]; garis: [t,v] atau [t,v,pembanding]
export function gambar(el, titik, { lilin = false, format = ringkas } = {}) {
  const W = el.clientWidth || 340, H = el.clientHeight || 210, kanan = 60, atas = 8, bawah = 8;
  const lebar = W - kanan;
  const semua = titik.flatMap((p) => lilin ? [p[2], p[3]] : p.slice(1).filter((v) => v > 0));
  let lo = Math.min(...semua), hi = Math.max(...semua);
  const sela = (hi - lo) * 0.06 || hi * 0.01 || 1;
  lo -= sela; hi += sela;
  const y = (v) => atas + (hi - v) / (hi - lo) * (H - atas - bawah);
  const slot = lebar / titik.length;
  const x = lilin ? (i) => (i + 0.5) * slot : (i) => titik.length > 1 ? i / (titik.length - 1) * (lebar - 4) + 2 : lebar / 2;
  const nilai = (p) => lilin ? p[4] : p[1];
  const akhir = nilai(titik[titik.length - 1]);

  let isi = [0.12, 0.5, 0.88].map((f) => {
    const v = lo + (hi - lo) * f;
    const teks = Math.abs(y(v) - y(akhir)) < 18 ? '' : `<text class="sumbu" x="${W}" y="${y(v) + 4}" text-anchor="end">${format(v)}</text>`;
    return `<line class="kisi" x1="0" x2="${lebar}" y1="${y(v)}" y2="${y(v)}"/>${teks}`;
  }).join('');

  if (lilin) {
    const badan = Math.max(Math.min(slot * 0.66, 12), 1.5);
    isi += titik.map((p, i) => {
      const [, o, h, l, c] = p, kelas = c >= o ? 'li-naik' : 'li-turun';
      return `<g class="${kelas}"><rect x="${x(i) - 0.7}" width="1.4" y="${y(h)}" height="${Math.max(y(l) - y(h), 1)}"/><rect x="${x(i) - badan / 2}" width="${badan}" y="${y(Math.max(o, c))}" height="${Math.max(Math.abs(y(o) - y(c)), 1.5)}" rx="1.5"/></g>`;
    }).join('');
  } else {
    const jalur = (k) => titik.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p[k]).toFixed(1)).join('');
    isi += `<path class="bidang" d="${jalur(1)}L${x(titik.length - 1)} ${H}L${x(0)} ${H}Z"/>`;
    if (titik[0].length > 2) isi += `<path class="banding" d="${jalur(2)}"/>`;
    isi += `<path class="utama" d="${jalur(1)}"/>`;
  }
  isi += `<line class="kini" x1="0" x2="${lebar}" y1="${y(akhir)}" y2="${y(akhir)}"/>
    <rect class="label-kini" x="${lebar + 2}" y="${y(akhir) - 10}" width="${kanan - 2}" height="20" rx="10"/>
    <text class="label-teks" x="${lebar + 2 + (kanan - 2) / 2}" y="${y(akhir) + 4}" text-anchor="middle">${format(akhir)}</text>
    <line class="silang" y1="0" y2="${H}" x1="-9" x2="-9"/>`;

  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${tr('Grafik harga, terakhir {n}', { n: format(akhir) })}">${isi}</svg><div class="baca" hidden></div>`;

  const garis = $('.silang', el), baca = $('.baca', el);
  const gerak = (ev) => {
    const r = el.getBoundingClientRect();
    const px = Math.min(Math.max(ev.clientX - r.left, 0), lebar);
    const i = Math.min(titik.length - 1, Math.max(0, lilin ? Math.floor(px / slot) : Math.round(px / lebar * (titik.length - 1))));
    const p = titik[i];
    garis.setAttribute('x1', x(i)); garis.setAttribute('x2', x(i));
    baca.hidden = false;
    baca.textContent = lilin ? `${hari(p[0])}  ${tr('buka')} ${format(p[1])}  ${tr('tinggi')} ${format(p[2])}  ${tr('rendah')} ${format(p[3])}  ${tr('tutup')} ${format(p[4])}`
      : `${hari(p[0])}  ${format(p[1])}` + (p[2] > 0 ? `  ${tr('modal')} ${format(p[2])}` : '');
  };
  const selesai = () => { baca.hidden = true; garis.setAttribute('x1', -9); garis.setAttribute('x2', -9); };
  el.onpointermove = el.onpointerdown = gerak;
  el.onpointerleave = el.onpointercancel = selesai;
}

export function mini(titik) {
  if (!titik || titik.length < 2) return '';
  const v = titik.map((p) => p[p.length === 5 ? 4 : 1]);
  const lo = Math.min(...v), hi = Math.max(...v);
  const d = v.map((n, i) => `${i ? 'L' : 'M'}${(i / (v.length - 1) * 62 + 1).toFixed(1)} ${(25 - (n - lo) / ((hi - lo) || 1) * 22).toFixed(1)}`).join('');
  return `<svg viewBox="0 0 64 28" class="${v[v.length - 1] >= v[0] ? 'naik' : 'turun'}"><path d="${d}"/></svg>`;
}

// Donat alokasi. data = [{ nama, nilai }], teks tengah = jumlah.
export function donat(data) {
  const total = data.reduce((s, d) => s + d.nilai, 0);
  if (!total) return '';
  const R = 52, K = 2 * Math.PI * R, sela = data.filter((d) => d.nilai).length > 1 ? 2 : 0;
  let jalan = 0;
  const busur = data.filter((d) => d.nilai).map((d) => {
    const p = d.nilai / total * K;
    const c = `<circle r="${R}" cx="70" cy="70" style="stroke:${WARNA[d.nama]}" stroke-dasharray="${Math.max(p - sela, 0.5)} ${K}" stroke-dashoffset="${-jalan}"><title>${esc(tr(d.nama))} ${(d.nilai / total * 100).toFixed(1)}%</title></circle>`;
    jalan += p;
    return c;
  }).join('');
  return `<svg class="donat" viewBox="0 0 140 140" role="img" aria-label="${tr('Alokasi aset')}"><g transform="rotate(-90 70 70)">${busur}</g>
    <text x="70" y="68">${esc(tersembunyi() ? 'Rp •••' : 'Rp ' + ringkas(total))}</text><text x="70" y="86" class="kecil">total</text></svg>`;
}

// Batang per bulan. data = [{ bulan: 'YYYY-MM', nilai }]. Ketuk batang untuk melihat angkanya.
export function batang(data, judul) {
  const maks = Math.max(...data.map((d) => d.nilai));
  const nama = (b, opsi) => new Date(b + '-15T12:00:00').toLocaleDateString(LOKAL, opsi);
  const total = data.reduce((s, d) => s + d.nilai, 0);
  const awal = tr('{n} dalam 12 bulan', { n: rp(total) });
  return `<div class="batang" role="group" aria-label="${esc(judul)}"><p class="ket" data-awal="${esc(awal)}">${esc(awal)}</p><div class="tiang">${data.map((d) => {
    const teks = `${nama(d.bulan, { month: 'long', year: 'numeric' })}: ${rp(d.nilai)}`;
    return `<button type="button" data-act="batang" data-teks="${esc(teks)}" title="${esc(teks)}" aria-label="${esc(teks)}"><i style="height:${maks ? Math.max(d.nilai / maks * 100, d.nilai ? 6 : 0) : 0}%"></i><small>${esc(nama(d.bulan, { month: 'narrow' }))}</small></button>`;
  }).join('')}</div></div>`;
}

// ---- riwayat harga per aset (disimpan di memori + sessionStorage per hari) ----
export const belumDiBursa = (a) => a.sumberHarga === 'belum ada di bursa';
export const punyaGrafik = (a) => !belumDiBursa(a) && (['Saham ID', 'Saham US', 'ETF'].includes(a.jenis) || (a.jenis === 'Reksa Dana' && !!a.idSumber));
const memori = new Map();

export function riwayat(a, rentang = '1mo') {
  const q = new URLSearchParams({ jenis: a.jenis, kode: a.jenis === 'Reksa Dana' ? 'rd' : a.kode, id: a.idSumber || '', rentang });
  const kunci = 'g:' + new Date().toDateString() + ':' + q;
  if (!memori.has(kunci)) {
    let simpanan = null;
    try { simpanan = JSON.parse(sessionStorage.getItem(kunci)); } catch { }
    const p = simpanan ? Promise.resolve(simpanan) : api('/api/grafik?' + q).then((r) => {
      try { sessionStorage.setItem(kunci, JSON.stringify(r)); } catch { }
      return r;
    });
    memori.set(kunci, p);
    p.catch(() => memori.delete(kunci));
  }
  return memori.get(kunci);
}

// Isi grafik mini satu per satu supaya sumbernya tidak dibanjiri.
let antrean = Promise.resolve();
export function isiMini(wadah, aset) {
  for (const el of wadah.querySelectorAll('[data-mini]')) {
    const a = aset.find((x) => x.kode === el.dataset.mini);
    if (!a || !punyaGrafik(a)) continue;
    antrean = antrean.then(() => el.isConnected && riwayat(a).then((r) => { el.innerHTML = mini(r.titik); })).catch(() => { });
  }
}
