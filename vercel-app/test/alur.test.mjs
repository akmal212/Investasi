// Alur penuh lewat HTTP: login → tambah → harga → hapus → impor → cron.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startDev } from '../dev/dev-server.mjs';

test('alur penuh', async (t) => {
  const storeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inv-'));
  const app = await startDev({ port: 0, storeDir });
  t.after(() => { app.close(); fs.rmSync(storeDir, { recursive: true, force: true }); });

  const jar = {};
  async function req(p, { body, headers = {} } = {}) {
    const r = await fetch(app.url + p, {
      method: body ? 'POST' : 'GET', redirect: 'manual',
      headers: { cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    for (const c of r.headers.getSetCookie()) { const [k, v] = c.split(';')[0].split('='); jar[k] = v; }
    const text = await r.text();
    let j = {}; try { j = JSON.parse(text); } catch { }
    return { status: r.status, location: r.headers.get('location'), j };
  }
  async function login() {
    const a = await req('/api/auth/login');
    const g = await fetch(a.location, { redirect: 'manual' });
    const u = new URL(g.headers.get('location'));
    return req(u.pathname + u.search);
  }
  const data = async () => (await req('/api/data')).j;
  const aset = (d, kode) => d.assets.find((a) => a.kode === kode);

  assert.equal((await req('/api/data')).status, 401);

  app.mock.state.email = 'orang.lain@contoh.com';
  assert.match((await login()).location, /tidak%20diizinkan/);
  assert.equal((await req('/api/data')).status, 401);

  app.mock.state.email = 'saya@contoh.com';
  assert.equal((await login()).location, '/');
  assert.equal((await data()).assets.length, 0);

  const tambah = (o) => req('/api/transaksi', { body: { aksi: 'tambah', tanggal: '2026-12-01', jam: '10:15', ...o } });
  for (const o of [
    { jenis: 'Saham ID', kode: 'bbca', unit: 100, nominal: 550000 },
    { jenis: 'ETF', kode: 'qqqm', unit: 0.5, nominal: 2000000 },
    { jenis: 'Reksa Dana', kode: 'Majoris Pasar Uang Syariah Indonesia', idSumber: '3519', unit: 1000, nominal: 1500000 },
    { jenis: 'SBN Ritel', kode: 'ORI027T3', unit: 2000000, nominal: 2000000, jatuhTempo: '2029-07-15' },
    { jenis: 'SBN Ritel', kode: 'SBR014T4', unit: 1000000, nominal: 1000000 },
    { jenis: 'Obligasi FR', kode: 'FR0109', unit: 1000000, nominal: 950000 },
  ]) {
    const r = await tambah(o);
    assert.equal(r.status, 200, r.j.pesan);
    assert.equal(r.j.peringatan, '', o.kode);
  }

  let d = await data();
  assert.equal(d.kurs, 16500);
  assert.equal(app.mock.state.kursDipanggil, 1);                                // sekali sehari
  assert.equal(aset(d, 'BBCA').nilai, 602500);
  assert.equal(aset(d, 'QQQM').nilai, 0.5 * 260.51 * 16500);
  assert.equal(aset(d, 'Majoris Pasar Uang Syariah Indonesia').harga, 1511.9498);
  assert.deepEqual([aset(d, 'ORI027T3').nilai, aset(d, 'ORI027T3').hargaPasar, aset(d, 'ORI027T3').kupon], [2000000, 98.25, 6.65]);
  assert.equal(aset(d, 'SBR014T4').kupon, 6.6);
  assert.equal(aset(d, 'FR0109').nilai, 930716);
  assert.equal(d.transactions[0].jam, '10:15');

  assert.equal((await tambah({ jenis: 'Saham ID', kode: 'BBCA', tipe: 'Jual', unit: 500, nominal: 1 })).status, 400);
  assert.equal((await tambah({ jenis: 'ETF', kode: 'BBCA', unit: 1, nominal: 1 })).status, 400);

  // FR di luar benchmark: harga manual, dan tidak tertimpa saat diperbarui.
  assert.match((await tambah({ jenis: 'Obligasi FR', kode: 'FR0098', unit: 1000000, nominal: 1000000 })).j.peringatan, /harga manual/);
  assert.equal((await req('/api/harga', { body: { aksi: 'aset', kode: 'FR0098', harga: 98.5 } })).status, 200);
  let r = await req('/api/harga', { body: { aksi: 'perbarui' } });
  assert.deepEqual(r.j.failed, []);
  d = await data();
  assert.equal(aset(d, 'FR0098').nilai, 985000);
  assert.equal(d.history.length, 1);
  // hari sebelumnya tidak boleh tertimpa
  [...app.mock.sheets.values()][0].tabs.get('Riwayat').splice(1, 0, ['2026-01-01', 100, 90, 0, 0, 0, 0]);
  await req('/api/harga', { body: { aksi: 'perbarui' } });
  d = await data();
  assert.equal(d.history.length, 2);
  assert.equal(d.history[0][1], 100);

  // sumber mati → harga lama dipakai
  app.mock.state.down.add('yahoo');
  r = await req('/api/harga', { body: { aksi: 'perbarui' } });
  assert.equal(r.j.failed.length, 2);
  assert.equal(aset(await data(), 'BBCA').harga, 6025);
  app.mock.state.down.clear();

  // hapus
  const bbca = d.transactions.find((x) => x.kode === 'BBCA');
  assert.equal((await req('/api/transaksi', { body: { aksi: 'hapus', id: bbca.id } })).status, 200);
  d = await data();
  assert.equal(aset(d, 'BBCA'), undefined);
  assert.equal(d.transactions.length, 6);

  // impor: reksa dana lama tanpa ID ditautkan otomatis, impor ulang tidak dobel
  const csv = 'ID,Tanggal Beli,Tipe,Jenis,Kode / Nama,Unit,Nominal (Rp)\nLAMA1,20 Nov 2026,Beli,Reksa Dana,Contoh Saham,100,2.400.000\n';
  let imp = (await req('/api/transaksi', { body: { aksi: 'impor', csv } })).j;
  assert.deepEqual([imp.baru, imp.tersimpan], [1, false]);
  assert.equal((await data()).transactions.length, 6);
  await req('/api/transaksi', { body: { aksi: 'impor', csv, simpan: true } });
  imp = (await req('/api/transaksi', { body: { aksi: 'impor', csv, simpan: true } })).j;
  assert.deepEqual([imp.baru, imp.duplikat], [0, 1]);
  await req('/api/harga', { body: { aksi: 'perbarui' } });
  const usd = aset(await data(), 'Contoh Saham');
  assert.deepEqual([usd.idSumber, usd.satuan, usd.nilai], ['77', 'USD', 100 * 1.5 * 16500]);

  // grafik
  let g = (await req('/api/grafik?jenis=ETF&kode=QQQM&rentang=3mo')).j;
  assert.deepEqual([g.tipe, g.titik.length, g.titik[0].length], ['lilin', 64, 5]);
  g = (await req('/api/grafik?jenis=Reksa%20Dana&kode=x&id=3519&rentang=1mo')).j;
  assert.equal(g.tipe, 'garis');
  assert.ok(g.titik.length > 20 && g.titik.length < 40);
  assert.equal((await req('/api/grafik?jenis=Saham%20ID&kode=../x')).status, 400);

  // ubah transaksi
  const qqqm = (await data()).transactions.find((x) => x.kode === 'QQQM');
  const ubah = (o) => req('/api/transaksi', { body: { aksi: 'ubah', ...qqqm, ...o } });
  assert.equal((await ubah({ unit: 0.75 })).status, 200);
  d = await data();
  assert.equal(aset(d, 'QQQM').unit, 0.75);
  assert.equal(d.transactions.length, 7);
  assert.equal((await ubah({ tipe: 'Jual' })).status, 400);

  // pencarian, cron, CSRF
  assert.equal((await req('/api/cari?q=majoris')).j.hasil.length, 2);
  assert.ok((await req('/api/cari?seri=1')).j.seri.SBR014T4);
  assert.equal((await req('/api/cron')).status, 401);
  r = await req('/api/cron', { headers: { authorization: 'Bearer cron-lokal' } });
  assert.equal(r.status, 200);
  assert.equal(r.j.hasil[0].snapshot, true);
  assert.equal((await data()).history.length, 2);                               // satu baris per hari
  assert.equal((await req('/api/harga', { body: { aksi: 'perbarui' }, headers: { origin: 'https://jahat.example' } })).status, 403);
});
