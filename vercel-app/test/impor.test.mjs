// Parser Bibit & Pluang dengan contoh karangan, lalu alur impor lewat API.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { uraiBibit } from '../lib/impor/bibit.mjs';
import { startDev } from '../dev/dev-server.mjs';
import { klien } from './bantu.mjs';

const BIBIT = [
  'Transaction History • 01 Jan 2026 – 11 Dec 2026',
  'Mutual Fund - IDR',
  '02 Mar 2026 Dana Contoh Buy 100 1,000.0000 100,000 -',
  '02 Mar 2026 Dana Contoh Buy 100 1,000.0000 100,000 -',
  '05 Mar 2026 Dana Contoh Switch Out 50 1,010.0000 - 50,500',
  'Total Rp200,000 Rp50,500',
  'SBN Retail - Transaction',
  '10 Mar 2026 ST000-T2 Buy 5 5,000,000 -',
  'Total Rp5,000,000 -',
  'FR Bonds - Transaction',
  '11 Mar 2026 14 Mar 2026 FR0109 Buy 1 94.75% 955,000 -',
  'Total Rp955,000 -',
  'Stocks - Transaction',
  '01 Apr 2026 ABCD Buy IPO 12 100 120,000 -',
  '05 Apr 2026 ABCD Refund IPO 2 100 - 20,000',
  '09 Apr 2026 ABCD Sell 4 110 - 43,900',
  'Total Rp120,000 Rp63,900',
];

test('parser Bibit', () => {
  const r = uraiBibit(BIBIT);
  assert.deepEqual(r.galat, []);
  const ringkas = r.transaksi.map((t) => [t.tipe, t.kode, t.unit, t.nominal]);
  assert.deepEqual(ringkas, [
    ['Beli', 'Dana Contoh', 100, 100000], ['Beli', 'Dana Contoh', 100, 100000], ['Jual', 'Dana Contoh', 50, 50500],
    ['Beli', 'ST000T2', 5000000, 5000000], ['Beli', 'FR0109', 1000000, 955000],
    ['Beli', 'ABCD', 1000, 100000], ['Jual', 'ABCD', 400, 43900],
  ]);
  assert.equal(new Set(r.transaksi.map((t) => t.id)).size, 7);          // baris kembar tetap dua
  assert.deepEqual(uraiBibit(BIBIT).transaksi.map((t) => t.id), r.transaksi.map((t) => t.id));
  const salah = uraiBibit(BIBIT.map((b) => b === 'Total Rp200,000 Rp50,500' ? 'Total Rp900,000 Rp50,500' : b));
  assert.equal(salah.galat.some((g) => g.fatal), true);
});

const KEPALA = '"Order Date","Order Time","Order Number","Transaction","Transaction Type","Product Name","Order Type","Source","Status","Currency","Order Price","Trigger Price","Quantity","Fees","Taxes","Total Amount","Paid From","Paid To","TP","SL","USD-IDR Conversion Rate*"';
const baris = (o, grup, tipe, produk, unit, total, kurs, status = 'SUCCESS') =>
  `"Thu, Apr 09, 2026","20:53:12",${o},"${grup}","${tipe}","${produk}","MARKET","x","${status}","USD",1,,${unit},,,${total},"USD Cash",,,,"${kurs}"`;
const PLUANG = ['"Name": ,"CONTOH"', '', '"Transaction History Report"', '', KEPALA,
  baris(1, 'US Stocks', 'BUY', 'QQQM', 0.5, 100, 16000),
  baris(2, 'Pocket', 'BUY', 'KANTONG CONTOH - AAPL', 0.1, 20, 16000),
  baris(3, 'US Stocks', 'SELL', 'QQQM', 0.2, 45, 16100),
  baris(4, 'US Stocks', 'SELL', 'QQQM', 0.2, '', 16100, 'CANCELLED'),
  baris(5, 'US Stocks', 'DIVIDEND RECEIVED', 'QQQM', 0.3, 0.03, 480),
  baris(6, '', 'FOREX', 'YIELD RECEIVED', 0.05, 881.95, 16000),
  baris(7, 'Top Up', 'TOP UP FROM QRIS', 'TOP UP', '', 100000, ''),
].join('\n');

test('impor Pluang lewat API: pratinjau, simpan, ulang, dividen', async (t) => {
  const storeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inv-'));
  const app = await startDev({ port: 0, storeDir });
  t.after(() => { app.close(); fs.rmSync(storeDir, { recursive: true, force: true }); });
  const { req, loginGoogle } = klien(app);
  await loginGoogle('saya@contoh.com');

  const impor = async (o) => (await req('/api/transaksi', { body: { aksi: 'impor', file: Buffer.from(PLUANG).toString('base64'), ...o } })).j;
  let r = await impor();
  assert.deepEqual([r.sumber, r.baru, r.jumlahGalat, r.tersimpan], ['Pluang', 5, 0, false]);
  r = await impor({ simpan: true });
  assert.equal(r.tersimpan, true);
  r = await impor({ simpan: true });
  assert.deepEqual([r.baru, r.duplikat], [0, 5]);
  assert.equal([...app.mock.files.values()].filter((f) => / Pluang\.csv$/.test(f.name)).length, 1);   // arsip di Drive, hanya kalau ada yang baru

  const d = (await req('/api/data')).j;
  assert.deepEqual(d.assets.map((a) => [a.kode, a.jenis, a.unit]).sort(), [['AAPL', 'Saham US', 0.1], ['QQQM', 'ETF', 0.3]]);
  assert.equal(d.assets.find((a) => a.kode === 'QQQM').modal, 960000);
  assert.deepEqual(d.transactions.filter((x) => x.tipe === 'Dividen').map((x) => [x.kode, x.nominal]).sort(), [['QQQM', 480], ['YIELD USD', 882]]);
});
