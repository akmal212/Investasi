// Google Spreadsheet sebagai database.
import { cfg } from './env.mjs';
import { gapi } from './google.mjs';
import { JENIS_LIST } from './hitung.mjs';
import { cariFile, pindah, SHEET } from './drive.mjs';

const HDR = {
  Transaksi: ['ID', 'Tanggal', 'Jam', 'Tipe', 'Jenis', 'Kode / Nama', 'Nama Lengkap', 'Unit', 'Nominal (Rp)', 'Catatan'],
  Aset: ['Jenis', 'Kode / Nama', 'Nama Lengkap', 'ID Sumber', 'Mata Uang', 'Kupon (%)', 'Jatuh Tempo',
    'Harga Terakhir', 'Tanggal Harga', 'Sumber Harga', 'Harga Pasar (info)'],
  Riwayat: ['Tanggal', 'Total (Rp)', 'Modal (Rp)', 'Saham', 'ETF', 'Reksa Dana', 'Obligasi'],
  Info: ['Kunci', 'Nilai'],
};
const kolom = (tab) => String.fromCharCode(64 + HDR[tab].length);

const angka = (v) => typeof v === 'number' ? v : Number(String(v ?? '').replace(',', '.')) || 0;
const angkaAtauKosong = (v) => v === '' || v == null ? '' : angka(v);
const teks = (v) => String(v ?? '').trim();

// Kalau diketik manual di Sheet, tanggal/jam berubah jadi angka serial.
export const tanggalDari = (v) => typeof v === 'number'
  ? new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86400000).toISOString().slice(0, 10)
  : teks(v);
export const jamDari = (v) => {
  if (typeof v !== 'number') return teks(v);
  const m = Math.round((v % 1) * 1440);
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
};

const BACA = {
  Transaksi: (r) => ({
    id: teks(r[0]), tanggal: tanggalDari(r[1]), jam: jamDari(r[2]), tipe: ['Jual', 'Dividen'].includes(r[3]) ? r[3] : 'Beli',
    jenis: teks(r[4]), kode: teks(r[5]), nama: teks(r[6]), unit: angka(r[7]), nominal: angka(r[8]), catatan: teks(r[9]),
  }),
  Aset: (r) => ({
    jenis: teks(r[0]), kode: teks(r[1]), nama: teks(r[2]), idSumber: teks(r[3]), mataUang: teks(r[4]),
    kupon: angkaAtauKosong(r[5]), jatuhTempo: tanggalDari(r[6] ?? ''), harga: angka(r[7]),
    tanggalHarga: tanggalDari(r[8] ?? ''), sumberHarga: teks(r[9]), hargaPasar: angkaAtauKosong(r[10]),
  }),
  Riwayat: (r) => ({ tanggal: tanggalDari(r[0]), total: angka(r[1]), modal: angka(r[2]), lain: r.slice(3, 7).map(angka) }),
};

const TULIS = {
  Transaksi: (t) => [t.id, t.tanggal, t.jam, t.tipe, t.jenis, t.kode, t.nama, t.unit, t.nominal, t.catatan],
  Aset: (a) => [a.jenis, a.kode, a.nama, a.idSumber, a.mataUang, a.kupon, a.jatuhTempo, a.harga || '', a.tanggalHarga, a.sumberHarga, a.hargaPasar],
  Riwayat: (h) => [h.tanggal, h.total, h.modal, ...h.lain],
};

export function buka(conn) {
  const rt = conn.refreshToken;
  const base = cfg().sheetsApi + '/spreadsheets/' + conn.sheetId;
  const range = (a1) => base + '/values/' + encodeURIComponent(a1);
  const panjang = {};
  // Indeks baris (0 = judul) berdasarkan ID, atau -1.
  const barisTransaksi = async (id) => {
    const ids = (await gapi(rt, range('Transaksi!A:A'))).values || [];
    return ids.findIndex((r, n) => n > 0 && teks(r[0]) === id);
  };

  return {
    url: 'https://docs.google.com/spreadsheets/d/' + conn.sheetId,

    async baca() {
      const q = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'SERIAL_NUMBER' });
      ['Transaksi', 'Aset', 'Riwayat', 'Info'].forEach((t) => q.append('ranges', `${t}!A2:${kolom(t)}`));
      const [trx, aset, riw, info] = (await gapi(rt, base + '/values:batchGet?' + q)).valueRanges.map((v) => v.values || []);
      panjang.Aset = aset.length; panjang.Info = info.length;
      return {
        transaksi: trx.map(BACA.Transaksi).filter((t) => t.kode && (JENIS_LIST.includes(t.jenis) || t.tipe === 'Dividen')),
        aset: aset.map(BACA.Aset).filter((a) => a.kode),
        riwayat: riw.map(BACA.Riwayat).filter((h) => h.tanggal && h.total > 0),
        info: Object.fromEntries(info.filter((r) => r[0]).map((r) => [r[0], r[1]])),
      };
    },

    async tambahTransaksi(list) {
      if (!list.length) return;
      await gapi(rt, range(`Transaksi!A:${kolom('Transaksi')}`) + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',
        { method: 'POST', body: { values: list.map(TULIS.Transaksi) } });
    },

    async ubahTransaksi(t) {
      const i = await barisTransaksi(t.id);
      if (i < 0) return false;
      await gapi(rt, range(`Transaksi!A${i + 1}:${kolom('Transaksi')}${i + 1}`) + '?valueInputOption=RAW', { method: 'PUT', body: { values: [TULIS.Transaksi(t)] } });
      return true;
    },

    async hapusTransaksi(id) {
      const i = await barisTransaksi(id);
      if (i < 0) return false;
      const meta = await gapi(rt, base + '?fields=sheets.properties(sheetId,title)');
      const sheetId = meta.sheets.find((s) => s.properties.title === 'Transaksi').properties.sheetId;
      await gapi(rt, base + ':batchUpdate', {
        method: 'POST', body: { requests: [{ deleteDimension: { range: { sheetId, dimension: 'ROWS', startIndex: i, endIndex: i + 1 } } }] },
      });
      return true;
    },

    // Satu baris per tanggal: timpa kalau sudah ada, kalau belum tambah di bawah.
    async simpanRiwayat(h) {
      const tanggal = (await gapi(rt, range('Riwayat!A:A') + '?valueRenderOption=UNFORMATTED_VALUE')).values || [];
      const i = tanggal.findIndex((r, n) => n > 0 && tanggalDari(r[0]) === h.tanggal);
      const body = { values: [TULIS.Riwayat(h)] };
      if (i < 0) await gapi(rt, range(`Riwayat!A:${kolom('Riwayat')}`) + ':append?valueInputOption=RAW', { method: 'POST', body });
      else await gapi(rt, range(`Riwayat!A${i + 1}:${kolom('Riwayat')}${i + 1}`) + '?valueInputOption=RAW', { method: 'PUT', body });
    },

    // Tulis ulang satu tab penuh (Aset / Info). Panggil baca() dulu.
    async tulis(tab, list) {
      const rows = list.map(TULIS[tab] || ((r) => r));
      while (rows.length < (panjang[tab] || 0)) rows.push(HDR[tab].map(() => ''));
      if (!rows.length) return;
      panjang[tab] = rows.length;
      await gapi(rt, range(`${tab}!A2:${kolom(tab)}${rows.length + 1}`) + '?valueInputOption=RAW', { method: 'PUT', body: { values: rows } });
    },
  };
}

// Pastikan spreadsheet punya semua tab + judul kolom. id kosong → cari/buat di folder parent.
export async function siapkanTab(rt, { id = '', nama = '', parent = '', hdr }) {
  const c = cfg();
  const tabs = Object.keys(hdr);
  if (!id && nama && parent) id = await cariFile(rt, { nama, mime: SHEET, parent });
  let kurang = [];
  if (id) {
    const meta = await gapi(rt, c.sheetsApi + '/spreadsheets/' + id + '?fields=sheets.properties(sheetId,title)');
    const ada = meta.sheets.map((s) => s.properties.title);
    kurang = tabs.filter((t) => !ada.includes(t));
  } else {
    const made = await gapi(rt, c.sheetsApi + '/spreadsheets', {
      method: 'POST',
      body: {
        properties: { title: nama, timeZone: 'Asia/Jakarta' },
        sheets: tabs.map((title) => ({ properties: { title, gridProperties: { frozenRowCount: 1 } } })),
      },
    });
    id = made.spreadsheetId;
    if (parent) await pindah(rt, id, parent);
  }
  if (kurang.length) {
    await gapi(rt, c.sheetsApi + '/spreadsheets/' + id + ':batchUpdate', {
      method: 'POST', body: { requests: kurang.map((title) => ({ addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } } })) },
    });
  }
  await gapi(rt, c.sheetsApi + '/spreadsheets/' + id + '/values:batchUpdate', {
    method: 'POST', body: { valueInputOption: 'RAW', data: tabs.map((t) => ({ range: `${t}!A1`, values: [hdr[t]] })) },
  });
  return id;
}

export const siapkanSheet = (rt, id, parent) => siapkanTab(rt, { id, parent, nama: 'Portofolio', hdr: HDR });
