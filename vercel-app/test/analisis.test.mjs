// Hitungan grafik/ringkasan, lalu target + pemasukan + saham belum tercatat lewat HTTP.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { deretModal, perubahan, jadwalKupon, perBulan, alokasiKelas } from '../public/analisis.js';
import { startDev } from '../dev/dev-server.mjs';
import { klien } from './bantu.mjs';

const trx = (tanggal, tipe, unit, nominal, kode = 'BBCA') => ({ tanggal, jam: '10:00', tipe, unit, nominal, kode });

test('deret modal: jual memakai modal rata-rata, dividen diabaikan', () => {
  const d = deretModal([trx('2026-01-10', 'Beli', 10, 1000), trx('2026-03-01', 'Jual', 5, 900), trx('2026-02-01', 'Beli', 10, 3000), trx('2026-04-01', 'Dividen', 0, 50)], Date.parse('2026-03-01T12:00:00'));
  assert.deepEqual(d.map((p) => p[1]), [1000, 4000, 3000]);
});

test('perubahan untung/rugi tidak menghitung setoran baru', () => {
  const kini = Date.parse('2026-12-11T15:00:00');
  const h = [[Date.parse('2026-12-10T19:00:00'), 1100, 1000]];
  assert.equal(perubahan(h, 5150, 5000, 1, kini).selisih, 50);
  assert.equal(perubahan([], 5150, 5000, 1, kini), null);
});

test('jadwal kupon: SBN bulanan tanggal 10, FR enam bulanan', () => {
  const aset = [
    { kode: 'ST017T2', jenis: 'SBN Ritel', kupon: 6, kuponBulan: 100000, jatuhTempo: '2027-02-10' },
    { kode: 'FR0109', jenis: 'Obligasi FR', kupon: 6, kuponBulan: 5000, jatuhTempo: '2031-03-15' },
    { kode: 'FR9999', jenis: 'Obligasi FR', kupon: 6, kuponBulan: 5000, jatuhTempo: '' },
  ];
  const j = jadwalKupon(aset, '2026-12-11', 12);
  assert.deepEqual(j.filter((x) => x.kode === 'ST017T2').map((x) => x.tanggal), ['2027-01-10', '2027-02-10']);
  assert.deepEqual(j.filter((x) => x.kode === 'FR0109').map((x) => [x.tanggal, x.jumlah]), [['2027-03-15', 30000], ['2027-09-15', 30000]]);
  assert.equal(j.filter((x) => x.kode === 'FR9999').length, 0);
  assert.equal(perBulan(j, 0, '2026-12-11')[1].nilai, 100000);
});

test('alokasi dibanding target', () => {
  const al = alokasiKelas([{ klass: 'Saham', nilai: 700, modal: 600 }, { klass: 'Obligasi', nilai: 300, modal: 300 }], { Saham: 50, 'Reksa Dana': 50 });
  assert.deepEqual(al.map((k) => [k.nama, k.selisih]), [['Saham', -200], ['Reksa Dana', 500], ['Obligasi', 0]]);
});

test('target, pemasukan manual, dan saham belum tercatat', async (t) => {
  const storeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inv-'));
  const app = await startDev({ port: 0, storeDir });
  t.after(() => { app.close(); fs.rmSync(storeDir, { recursive: true, force: true }); });
  const { req, loginGoogle } = klien(app);
  await loginGoogle('saya@contoh.com');
  const data = async () => (await req('/api/data')).j;
  const kirim = (body) => req('/api/transaksi', { body });

  const salah = await kirim({ aksi: 'target', total: 1e8, porsi: { Saham: 60 } });
  assert.equal(salah.status, 400);
  assert.equal((await kirim({ aksi: 'target', total: 1e8, tanggal: '2028-01-01', porsi: { Saham: 60, Obligasi: 40 } })).status, 200);

  const dasar = { aksi: 'tambah', tanggal: '2026-12-09', jam: '10:00' };
  const ipo = await kirim({ ...dasar, tipe: 'Beli', jenis: 'Saham ID', kode: 'BARU', unit: 1000, nominal: 189000 });
  assert.equal(ipo.status, 200, ipo.j.pesan);
  assert.match(ipo.j.peringatan, /belum ada di bursa/);
  const kupon = await kirim({ ...dasar, tipe: 'Dividen', jenis: 'SBN Ritel', kode: 'ORI027T3', unit: 0, nominal: 11000 });
  assert.equal(kupon.status, 200, kupon.j.pesan);

  const d = await data();
  assert.deepEqual(d.target, { total: 1e8, tanggal: '2028-01-01', porsi: { Saham: 60, Obligasi: 40 } });
  assert.equal(d.assets.length, 1);
  assert.equal(d.assets[0].sumberHarga, 'belum ada di bursa');
  assert.equal(d.assets[0].nilai, 189000);

  const segar = await req('/api/harga', { body: { aksi: 'perbarui' } });
  assert.deepEqual(segar.j.failed, []);
  assert.deepEqual((await data()).target, d.target);   // pembaruan kurs tidak menghapus target
});
