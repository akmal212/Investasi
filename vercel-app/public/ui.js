// Pembantu bersama: format, ikon, server, sheet, toast.
import { tr, bahasa, LOKAL } from './bahasa.js';
const DESIMAL = bahasa === 'en' ? '.' : ',', RIBUAN = bahasa === 'en' ? ',' : '.';
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const num = (n, d = 6) => Number(n).toLocaleString(LOKAL, { maximumFractionDigits: d });
// Mode "sembunyikan nominal" (untuk dibuka di tempat umum): semua rupiah lewat rp().
let tutupNominal = false;
try { tutupNominal = localStorage.getItem('inv_sembunyi') === '1'; } catch { }
export const tersembunyi = () => tutupNominal;
export function gantiSembunyi() {
  tutupNominal = !tutupNominal;
  try { localStorage.setItem('inv_sembunyi', tutupNominal ? '1' : '0'); } catch { }
}
export const rp = (n) => tutupNominal ? 'Rp ••••••' : (n < 0 ? '-' : '') + 'Rp ' + Math.round(Math.abs(n)).toLocaleString(LOKAL);
export const plus = (n) => (n >= 0 ? '+' : '') + rp(n);
export const pct = (n) => (n >= 0 ? '+' : '') + (n * 100).toFixed(2).replace('.', DESIMAL) + '%';
export const arah = (n) => n >= 0 ? 'naik' : 'turun';
export const tgl = (s, opsi = { day: 'numeric', month: 'short', year: 'numeric' }) => s ? new Date(s + 'T12:00:00').toLocaleDateString(LOKAL, opsi) : '';
export const hargaText = (n, satuan) => satuan === '% par' ? num(n, 4) + '%' : satuan === 'USD' ? '$' + num(n, 4) : 'Rp ' + num(n, 4);
export const isObligasi = (jenis) => jenis === 'Obligasi FR' || jenis === 'SBN Ritel';
export const WARNA = { 'Saham': 'var(--k-saham)', 'ETF': 'var(--k-etf)', 'Reksa Dana': 'var(--k-rd)', 'Obligasi': 'var(--k-obligasi)', 'Lainnya': '#94a3b8' };

const P = {
  beranda: '<path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4v-5H9v5H5a1 1 0 0 1-1-1z"/>',
  porto: '<path d="M12 4a8 8 0 1 0 8 8h-8z"/><path d="M15 3.5A8 8 0 0 1 20.5 9H15z"/>',
  trx: '<path d="M7 7h12l-3.5-3.5M17 17H5l3.5 3.5"/>',
  lain: '<path d="M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z"/>',
  jual: '<path d="M7 17 17 7M9 7h8v8"/>',
  beli: '<path d="M12 5v14M5 12h14"/>',
  mata: '<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.5"/>',
  mataTutup: '<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6zM4 4l16 16"/>',
  cari: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>',
  impor: '<path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/>',
  segar: '<path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4"/>',
  kembali: '<path d="M19 12H5m6-6-6 6 6 6"/>',
  atur: '<path d="M4 8h10m4 0h2M4 16h2m4 0h10"/><circle cx="16" cy="8" r="2"/><circle cx="8" cy="16" r="2"/>',
  tutup: '<path d="M6 6l12 12M18 6 6 18"/>',
  sheet: '<path d="M6 3h8l4 4v14H6zM9 12h6M9 16h6"/>',
  tema: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  pantau: '<path d="M4 19h16M5 15l4-5 4 3 6-8"/>',
  bintang: '<path d="m12 4 2.4 5 5.6.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.6-.8z"/>',
  terang: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
  keluar: '<path d="M14 5H6v14h8M11 12h9m0 0-3-3m3 3-3 3"/>',
  anggota: '<circle cx="9" cy="9" r="3"/><path d="M3 19a6 6 0 0 1 12 0M16 7a3 3 0 0 1 0 5.5M18 19a6 6 0 0 0-2-4.5"/>',
  logo: '<path d="M5 5h14v14H5zM5 16l4-4 4 4 2-2 4 4"/><circle cx="15" cy="9" r="1.5"/>',
  dividen: '<path d="M12 3v18M16 7.5C16 6 14.5 5 12 5S8 6 8 8s2 2.7 4 3.2 4 1.5 4 3.8-1.5 3-4 3-4-1-4-2.8"/>',
};
export const ikon = (n) => `<svg class="ik" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

// ---- server ----
let saatKeluar = () => { };
export const pasangSaatKeluar = (fn) => saatKeluar = fn;

export async function api(path, body, opsi = {}) {
  let r, j;
  try {
    r = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), ...opsi } : opsi);
    j = await r.json();
  } catch { throw new Error(tr('Tidak bisa menghubungi server. Cek koneksi internet.')); }
  if (r.status === 401) saatKeluar(tr(j.pesan));
  if (!r.ok) throw Object.assign(new Error(tr(j.pesan) || 'Error (' + r.status + ')'), { status: r.status });
  return j;
}

// ---- toast (dengan tombol aksi opsional) ----
let toastTimer;
export function toast(pesan, aksi) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(pesan)}</span>` + (aksi ? `<button type="button">${esc(aksi.label)}</button>` : '');
  if (aksi) $('button', t).onclick = () => { t.hidden = true; aksi.fn(); };
  // popover menaruh toast di atas dialog yang sedang terbuka
  t.hidden = false;
  if (t.showPopover) { if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { if (t.matches(':popover-open')) t.hidePopover(); t.hidden = true; }, aksi ? 5000 : 3800);
}

// ---- sheet (dialog dari bawah) ----
const tenang = matchMedia('(prefers-reduced-motion: reduce)');
export function buka(d) { d.classList.remove('nutup'); d.showModal(); d.tabIndex = -1; d.focus(); d.scrollTop = 0; }
export function tutup(d) {
  if (!d.open || d.classList.contains('nutup')) return;
  if (tenang.matches) return d.close();
  d.classList.add('nutup');
  setTimeout(() => { d.close(); d.classList.remove('nutup'); }, 180);
}
export function pasangSheet(d) {
  d.addEventListener('cancel', (e) => { e.preventDefault(); tutup(d); });
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) tutup(d); });
}
export const transisi = (fn) => document.startViewTransition && !tenang.matches ? document.startViewTransition(fn) : fn();

// ---- input angka dengan pemisah ribuan ----
export const bacaAngka = (s) => Number(String(s).split(RIBUAN).join('').replace(DESIMAL, '.')) || 0;
export const tulisAngka = (n) => n === '' || n == null ? '' : num(n, 8);
export function formatAngka(el) {
  el.addEventListener('input', (ev) => {
    let v = el.value;
    const pos = el.selectionStart ?? v.length;
    // pemisah ribuan yang diketik sendiri dianggap pemisah desimal
    const potong = v.split(RIBUAN);
    if (ev.data === RIBUAN) v = v.slice(0, pos - 1) + DESIMAL + v.slice(pos);
    else if (ev.inputType === 'insertFromPaste' && !v.includes(DESIMAL) && potong.length === 2 && !/\d{3}$/.test(potong[1])) v = v.replace(RIBUAN, DESIMAL);
    const buang = DESIMAL === ',' ? /[^\d,]/g : /[^\d.]/g;
    const digitSebelum = v.slice(0, pos).replace(buang, '').length;
    const [bulat, ...des] = v.replace(buang, '').split(DESIMAL);
    let out = bulat.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, RIBUAN);
    if (des.length) out = (out || '0') + DESIMAL + des.join('');
    el.value = out;
    let i = 0;
    for (let n = 0; i < out.length && n < digitSebelum; i++) if (out[i] !== RIBUAN) n++;
    try { el.setSelectionRange(i, i); } catch { }
  });
}
