import test from 'node:test';
import assert from 'node:assert/strict';
import { bacaTransaksiCsv, tandaDesimal, angkaCsv, waktuCsv } from '../lib/csv.mjs';
import { JENIS_LIST } from '../lib/hitung.mjs';

test('ekspor Sheet lokal Indonesia', () => {
  const csv = 'ID,Tanggal Beli,Tipe,Jenis,Kode / Nama,Nama Lengkap,Unit,Nominal (Rp),Catatan\n'
    + 'T1,20 Nov 2026,Beli,ETF,QQQM,,"0,133",420.000,\n'
    + 'T2,03 Mei 2026,Beli,SBN Ritel,ORI027T3,,"2.000.000,",2.000.000,"SIP, rutin"\n';
  const [a, b] = bacaTransaksiCsv(csv, JENIS_LIST);
  assert.ok(a.ok, a.error);
  assert.deepEqual([a.value.tanggal, a.value.unit, a.value.nominal], ['2026-11-20', 0.133, 420000]);
  assert.deepEqual([b.value.tanggal, b.value.unit, b.value.catatan], ['2026-05-03', 2000000, 'SIP, rutin']);
});

test('ekspor Sheet lokal US dan CSV titik koma', () => {
  const us = bacaTransaksiCsv('Tanggal Beli,Jenis,Kode,Unit,Nominal (Rp)\n20/11/2026 14:00:26,Reksa Dana,Dana A,"1,500.5","2,265,000"\n', JENIS_LIST)[0];
  assert.deepEqual([us.value.unit, us.value.nominal, us.value.jam], [1500.5, 2265000, '14:00']);
  const id = bacaTransaksiCsv('Tanggal;Jam;Jenis;Kode;Unit;Nominal\n2026-05-03;9.30;saham id;bbca;100;950000\n', JENIS_LIST)[0];
  assert.deepEqual([id.value.jenis, id.value.kode, id.value.jam, id.value.nominal], ['Saham ID', 'BBCA', '09:30', 950000]);
});

test('angka dan tanggal', () => {
  assert.equal(tandaDesimal(['950000'], ['0.133']), '.');
  assert.equal(angkaCsv('Rp420.000', ','), 420000);
  assert.ok(Number.isNaN(angkaCsv('1000.5', ',')));                            // ambigu → ditolak, bukan ditebak
  assert.equal(waktuCsv('1 Agustus 2026').tanggal, '2026-08-01');
});

test('baris rusak dilaporkan', () => {
  const [a] = bacaTransaksiCsv('Tanggal,Jenis,Kode,Unit,Nominal\nkemarin,ETF,QQQM,1,100\n', JENIS_LIST);
  assert.equal(a.ok, false);
  assert.equal(a.nomor, 2);
  assert.throws(() => bacaTransaksiCsv('a,b\n1,2\n', JENIS_LIST), /Kolom tidak ditemukan/);
});
