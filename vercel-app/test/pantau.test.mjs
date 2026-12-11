// Tab Pantau: parser Antam, pencarian, harga, riwayat, dan watchlist lewat HTTP.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startDev } from '../dev/dev-server.mjs';
import { klien } from './bantu.mjs';
import { uraiAntam } from '../lib/sumber.mjs';
import { kosongkanSimpanan } from '../lib/pantau.mjs';

const baca = (f) => fs.readFileSync(new URL('./fixtures/' + f, import.meta.url), 'utf8');

test('harga Antam', () => {
  assert.deepEqual(uraiAntam(baca('antam.html')), { jual: 2465000, beli: 2200000, tanggal: '2026-12-11' });
  assert.throws(() => uraiAntam('<html></html>'), /tidak ditemukan/);
});

test('pantau lewat API', async (t) => {
  const storeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inv-'));
  const app = await startDev({ port: 0, storeDir });
  t.after(() => { app.close(); fs.rmSync(storeDir, { recursive: true, force: true }); });
  kosongkanSimpanan();
  const { req, loginGoogle } = klien(app);

  assert.equal((await req('/api/pantau?id=antam')).status, 401);
  await loginGoogle('saya@contoh.com');

  const cari = async (q, k = '') => (await req(`/api/pantau?cari=${q}&kategori=${k}`)).j;
  assert.deepEqual((await cari('emas')).hasil.map((x) => x.id), ['y:GC=F', 'antam']);
  assert.ok((await cari('bank')).hasil.some((x) => x.id === 'y:BBCA.JK'));
  assert.ok((await cari('majoris', 'rd')).hasil.some((x) => x.id === 'rd:3519'));
  assert.ok((await cari('', 'obligasi')).hasil.some((x) => x.id === 'ob:FR0109'));

  const ids = ['y:BBCA.JK', 'y:QQQM', 'y:GC=F', 'rd:3519', 'ob:FR0109', 'ob:SBR014T4', 'antam', 'y:TIDAKADA', 'jelek'];
  const r = (await req('/api/pantau?id=' + encodeURIComponent(ids.join(',')))).j;
  const item = (id) => r.items.find((x) => x.id === id);
  assert.deepEqual(r.gagal.map((x) => x.id), ['y:TIDAKADA']);
  assert.deepEqual([item('y:BBCA.JK').harga, item('y:BBCA.JK').satuan, item('y:BBCA.JK').trx], [6025, 'Rp', { jenis: 'Saham ID', kode: 'BBCA' }]);
  assert.deepEqual([item('y:QQQM').satuan, item('y:QQQM').trx.jenis], ['USD', 'ETF']);
  assert.ok(Math.abs(item('y:GC=F').harga - 3700 / 31.1034768 * 18000) < 1);
  assert.equal(item('rd:3519').harga, 1511.9498);
  assert.equal(item('ob:FR0109').satuan, '% par');
  assert.deepEqual([item('ob:SBR014T4').harga, item('ob:SBR014T4').kupon], [100, 6.6]);
  assert.deepEqual([item('antam').harga, item('antam').buyback], [2465000, 2200000]);

  assert.equal((await req('/api/pantau?riwayat=' + encodeURIComponent('y:BBCA.JK') + '&rentang=3mo')).j.titik.length, 64);
  assert.equal((await req('/api/pantau?riwayat=antam')).status, 400);

  const ubah = (body) => req('/api/pantau', { body });
  assert.deepEqual((await ubah({ id: 'antam', pasang: true })).j.pantau, ['antam']);
  assert.deepEqual((await ubah({ id: 'rd:3519', pasang: true })).j.pantau, ['antam', 'rd:3519']);
  assert.deepEqual((await ubah({ id: 'antam', pasang: false })).j.pantau, ['rd:3519']);
  assert.deepEqual((await req('/api/data')).j.pantau, ['rd:3519']);
  assert.equal((await ubah({ id: 'x', pasang: true })).status, 400);
});
