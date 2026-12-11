import test from 'node:test';
import assert from 'node:assert/strict';
import { klassOf, nilaiRupiah, kuponPerBulan, ringkas, validasiTransaksi, susunAset, waktuJakarta } from '../lib/hitung.mjs';

const trx = (o) => ({ tipe: 'Beli', jenis: 'ETF', kode: 'QQQM', nama: '', unit: 1, nominal: 100, ...o });

test('kelompok dan nilai', () => {
  assert.equal(klassOf('Saham US'), 'Saham');
  assert.equal(klassOf('SBN Ritel'), 'Obligasi');
  assert.equal(nilaiRupiah('ETF', 0.1, 270, 16000, 1, 'USD'), 0.1 * 270 * 16000);
  assert.equal(nilaiRupiah('ETF', 0.1, 270, 0, 5000, 'USD'), 5000);           // kurs belum ada → modal
  assert.equal(nilaiRupiah('Reksa Dana', 100, 1510.53, 16000, 1, 'IDR'), 151053);
  assert.equal(nilaiRupiah('Obligasi FR', 2000000, 98.5, 16000, 1), 1970000);
  assert.equal(nilaiRupiah('Obligasi FR', 2000000, 0, 16000, 1950000), 1950000);
  assert.equal(kuponPerBulan(12000000, 6), 60000);
  assert.equal(ringkas([{ klass: 'ETF', nilai: 110, modal: 100 }]).byKlass.ETF.nilai, 110);
});

test('modal rata-rata setelah jual', () => {
  const [a] = susunAset([trx({ unit: 10, nominal: 1000 }), trx({ unit: 10, nominal: 2000 }), trx({ tipe: 'Jual', unit: 5, nominal: 900 })], [], 16000);
  assert.equal(a.unit, 15);
  assert.equal(a.modal, 2250);
  assert.equal(a.nilai, 2250);                                                 // belum ada harga → modal
  assert.equal(susunAset([trx({ unit: 0.3 }), trx({ tipe: 'Jual', unit: 0.1 }), trx({ tipe: 'Jual', unit: 0.2 })], [], 0).length, 0);
});

test('validasi', () => {
  const dasar = { jenis: 'Saham ID', kode: ' bbca ', unit: '10', nominal: 95000, tanggal: '2026-05-03', jam: '14:05' };
  const ok = validasiTransaksi(dasar);
  assert.ok(ok.ok);
  assert.equal(ok.value.kode, 'BBCA');
  assert.equal(ok.value.jam, '14:05');
  assert.equal(validasiTransaksi({ ...dasar, jenis: 'Reksa Dana', kode: 'Majoris Pasar Uang' }).value.kode, 'Majoris Pasar Uang');
  for (const salah of [{ jenis: 'Kripto' }, { kode: '' }, { unit: 0 }, { nominal: -5 }, { tanggal: '03/05/2026' }, { tanggal: '2026-02-30' }, { jam: '25:00' }, { jenis: 'SBN Ritel', kupon: 150 }]) {
    assert.equal(validasiTransaksi({ ...dasar, ...salah }).ok, false, JSON.stringify(salah));
  }
});

test('waktu Jakarta', () => {
  assert.deepEqual(waktuJakarta(new Date('2026-12-10T18:30:00Z')), { tanggal: '2026-12-11', jam: '01:30' });
});
