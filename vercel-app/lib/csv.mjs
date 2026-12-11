// Impor CSV: ekspor tab Transaksi versi Apps Script, atau CSV buatan sendiri.
import { validasiTransaksi, kodeBaku } from './hitung.mjs';

const BULAN = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, agu: 8, agt: 8, ags: 8, sep: 9, oct: 10, okt: 10, nov: 11, nop: 11, dec: 12, des: 12 };
const KOLOM = {
  id: ['id'], tanggal: ['tanggalbeli', 'tanggal', 'tanggaltransaksi'], jam: ['jam', 'waktu'], tipe: ['tipe'], jenis: ['jenis'],
  kode: ['kodenama', 'kode'], nama: ['namalengkap', 'nama'], unit: ['unit'], nominal: ['nominalrp', 'nominal'], catatan: ['catatan'],
};
const WAJIB = ['tanggal', 'jenis', 'kode', 'unit', 'nominal'];

export function parseCsv(text) {
  text = String(text || '').replace(/^﻿/, '');
  const head = text.split(/\r?\n/, 1)[0];
  const sep = [';', '\t', ','].sort((a, b) => head.split(b).length - head.split(a).length)[0];
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else q = false;
    } else if (c === '"' && !cell) q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

const bersih = (s) => String(s ?? '').replace(/rp|usd|\$|\s/gi, '').replace(/[.,]$/, '');

// Tebak tanda desimal file. Kolom Nominal paling bisa dipercaya karena isinya bulat.
export function tandaDesimal(nominals, units) {
  const lain = (s) => s === '.' ? ',' : '.';
  const terakhir = (s) => s.lastIndexOf(',') > s.lastIndexOf('.') ? ',' : '.';
  for (const s of nominals.map(bersih)) {
    if (s.includes('.') && s.includes(',')) return terakhir(s);
    const m = /^\d{1,3}([.,])\d{3}(\1\d{3})*$/.exec(s);
    if (m) return lain(m[1]);
  }
  for (const s of units.map(bersih)) {
    if (s.includes('.') && s.includes(',')) return terakhir(s);
    const m = /^0([.,])\d+$/.exec(s) || /([.,])(\d{1,2}|\d{4,})$/.exec(s);
    if (m) return m[1];
  }
  return ',';
}

export function angkaCsv(raw, desimal) {
  const s = bersih(raw), grup = desimal === ',' ? '.' : ',';
  const bulat = s.split(desimal)[0];
  if (bulat.includes(grup) && !new RegExp(`^-?\\d{1,3}(\\${grup}\\d{3})+$`).test(bulat)) return NaN;
  return s ? Number(s.split(grup).join('').replace(desimal, '.')) : NaN;
}

const z = (n) => String(n).padStart(2, '0');

// "20 Nov 2026", "20/11/2026 14:00:26", "2026-11-20" → {tanggal, jam}
export function waktuCsv(raw) {
  const s = String(raw || '').trim();
  const t = /(?:\s|T)(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?$/.exec(s);
  const d = t ? s.slice(0, t.index) : s;
  let m, y, mo, day;
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(d))) [, y, mo, day] = m;
  else if ((m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(d))) [, day, mo, y] = m;
  else if ((m = /^(\d{1,2})[\s-]([A-Za-z]{3,})\.?[\s-](\d{4})$/.exec(d))) { day = m[1]; mo = BULAN[m[2].slice(0, 3).toLowerCase()]; y = m[3]; }
  return { tanggal: y && mo ? `${y}-${z(mo)}-${z(day)}` : '', jam: t ? `${z(t[1])}:${t[2]}` : '' };
}

const cocok = (map, v) => map.find((x) => x.toLowerCase() === String(v || '').trim().toLowerCase());

// Mengembalikan [{nomor, ok, value | error, id}] — nomor = baris di file.
export function bacaTransaksiCsv(text, jenisList) {
  const rows = parseCsv(text);
  if (rows.length < 2) throw Object.assign(new Error('CSV kosong atau hanya berisi judul kolom.'), { status: 400 });
  const head = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const col = {};
  for (const [k, alias] of Object.entries(KOLOM)) col[k] = head.findIndex((h) => alias.includes(h));
  const hilang = WAJIB.filter((k) => col[k] < 0);
  if (hilang.length) throw Object.assign(new Error('Kolom tidak ditemukan: ' + hilang.join(', ')), { status: 400 });

  const ambil = (r, k) => col[k] < 0 ? '' : String(r[col[k]] ?? '').trim();
  const data = rows.slice(1);
  const desimal = tandaDesimal(data.map((r) => ambil(r, 'nominal')), data.map((r) => ambil(r, 'unit')));

  return data.map((r, i) => {
    const w = waktuCsv(ambil(r, 'tanggal'));
    const jenis = cocok(jenisList, ambil(r, 'jenis')) || ambil(r, 'jenis');
    const jam = ambil(r, 'jam') ? ambil(r, 'jam').replace('.', ':').replace(/^(\d):/, '0$1:').slice(0, 5) : w.jam;
    const v = validasiTransaksi({
      tipe: cocok(['Beli', 'Jual'], ambil(r, 'tipe')) || 'Beli', jenis,
      kode: kodeBaku(jenis, ambil(r, 'kode')), nama: ambil(r, 'nama'),
      unit: angkaCsv(ambil(r, 'unit'), desimal), nominal: angkaCsv(ambil(r, 'nominal'), desimal),
      tanggal: w.tanggal, jam, catatan: ambil(r, 'catatan'),
    });
    return { nomor: i + 2, id: ambil(r, 'id').replace(/[^\w-]/g, '').slice(0, 40), ...v };
  });
}
