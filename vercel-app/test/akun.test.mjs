// Daftar → verifikasi → masuk, lupa password, hak admin, folder Drive, migrasi spreadsheet lama, logo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startDev } from '../dev/dev-server.mjs';
import { klien, bukuBernama } from './bantu.mjs';

test('akun dan folder', async (t) => {
  const storeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inv-'));
  const app = await startDev({ port: 0, storeDir });
  t.after(() => { app.close(); fs.rmSync(storeDir, { recursive: true, force: true }); });
  const mock = app.mock;

  // spreadsheet versi lama yang sudah berisi satu transaksi
  mock.files.set('lama', { name: 'Investasi DB', mimeType: 'application/vnd.google-apps.spreadsheet', parents: ['root'] });
  mock.sheets.set('lama', { tabs: new Map([['Transaksi', [['ID'], ['T1', '2026-01-05', '09:00', 'Beli', 'Saham ID', 'BBCA', '', 100, 500000, '']]], ['Aset', []], ['Riwayat', []], ['Info', []]]) });

  const admin = klien(app), budi = klien(app);
  const surat = () => mock.state.mail.at(-1);
  const tautan = () => new URL(/https?:\S+/.exec(surat().text)[0]);
  const bolehKirimLagi = () => bukuBernama(mock, 'Pengguna')[0].tabs.get('Pengguna').slice(1).forEach((r) => { r[12] = 0; });

  assert.equal((await budi.req('/api/auth/daftar', { body: { nama: 'Budi', username: 'budi', email: 'budi@contoh.com', sandi: 'rahasia123' } })).status, 503);

  assert.equal((await admin.loginGoogle('saya@contoh.com')).location, '/');
  let d = (await admin.req('/api/data')).j;
  assert.deepEqual([d.admin, d.transactions.length, d.assets[0].kode], [true, 1, 'BBCA']);
  assert.equal(mock.files.get('lama').name, 'Portofolio');            // dipindah, bukan disalin
  assert.equal(mock.files.get(mock.files.get('lama').parents[0]).name, 'saya');

  const daftar = (o) => budi.req('/api/auth/daftar', { body: { nama: 'Budi', username: 'budi', email: 'budi@contoh.com', sandi: 'rahasia123', ...o } });
  assert.equal((await daftar({ sandi: 'pendek1' })).status, 400);
  assert.equal((await daftar({ email: 'saya@contoh.com' })).status, 409);
  assert.equal((await daftar()).status, 200);
  assert.equal(surat().to, 'budi@contoh.com');
  assert.doesNotMatch(JSON.stringify(bukuBernama(mock, 'Pengguna')[0].tabs.get('Pengguna')), /rahasia123/);

  const masuk = (sandi, id = 'budi') => budi.req('/api/auth/masuk', { body: { id, sandi } });
  assert.equal((await masuk('rahasia123')).status, 403);                 // belum verifikasi
  const v = tautan();
  assert.match((await budi.req(v.pathname + v.search)).location, /pesan=/);
  assert.equal((await masuk('rahasia123', 'budi@contoh.com')).status, 200);
  d = (await budi.req('/api/data')).j;
  assert.deepEqual([d.admin, d.assets.length, d.sheetUrl], [false, 0, '']);

  assert.equal((await budi.req('/api/transaksi', { body: { aksi: 'tambah', jenis: 'ETF', kode: 'QQQM', unit: 1, nominal: 100, tanggal: '2026-12-01' } })).status, 200);
  const anggota = (await admin.req('/api/admin')).j.anggota;
  const idBudi = anggota.find((x) => x.username === 'budi').id, idAdmin = anggota.find((x) => x.saya).id;
  assert.equal(anggota.length, 2);
  assert.equal((await budi.req('/api/admin')).status, 403);
  assert.equal((await budi.req('/api/data?user=' + idAdmin)).status, 403);
  d = (await admin.req('/api/data?user=' + idBudi)).j;
  assert.deepEqual([d.lihat.nama, d.assets.map((a) => a.kode)], ['Budi', ['QQQM']]);
  assert.deepEqual((await admin.req('/api/data')).j.assets.map((a) => a.kode), ['BBCA']);

  // salah password berkali-kali → terkunci
  for (let i = 0; i < 5; i++) assert.equal((await masuk('salah1234')).status, 401);
  assert.equal((await masuk('rahasia123')).status, 429);

  // lupa password: jawaban sama untuk email tak dikenal, link sekali pakai, sesi lama putus
  bolehKirimLagi();
  const jumlah = mock.state.mail.length;
  const a = await budi.req('/api/auth/lupa', { body: { email: 'tidak.ada@contoh.com' } });
  const b = await budi.req('/api/auth/lupa', { body: { email: 'budi@contoh.com' } });
  assert.deepEqual([a.j, mock.state.mail.length], [b.j, jumlah + 1]);
  const token = tautan().hash.split('/').pop();
  const reset = () => budi.req('/api/auth/reset', { body: { token, sandi: 'barubaru99' } });
  assert.equal((await reset()).status, 200);
  assert.equal((await reset()).status, 400);
  assert.equal((await budi.req('/api/data')).status, 401);
  assert.equal((await masuk('barubaru99')).status, 200);

  // nonaktifkan
  const status = (id, s) => admin.req('/api/admin', { body: { aksi: 'status', id, status: s } });
  assert.equal((await status(idAdmin, 'nonaktif')).status, 400);
  assert.equal((await status(idBudi, 'nonaktif')).status, 200);
  assert.equal((await budi.req('/api/data')).status, 401);
  assert.equal((await masuk('barubaru99')).status, 403);
  assert.match((await klien(app).loginGoogle('budi@contoh.com')).location, /dinonaktifkan/);
  await status(idBudi, 'aktif');

  // Google tanpa daftar: akun dibuat otomatis, tanpa izin Drive
  const sari = klien(app);
  assert.equal((await sari.loginGoogle('sari@contoh.com')).location, '/');
  assert.equal((await sari.req('/api/data')).j.admin, false);

  // cron memperbarui semua user
  const c = await admin.req('/api/cron', { headers: { authorization: 'Bearer cron-lokal' } });
  assert.deepEqual([c.status, c.j.hasil.length], [200, 3]);

  // logo
  const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(20)]).toString('base64');
  assert.equal((await admin.req('/api/logo')).status, 404);
  assert.equal((await budi.req('/api/logo', { body: { data: png } })).status, 401);   // sesi budi sudah mati
  assert.equal((await sari.req('/api/logo', { body: { data: png } })).status, 403);
  assert.equal((await admin.req('/api/logo', { body: { data: Buffer.from('<svg/>').toString('base64') } })).status, 400);
  assert.equal((await admin.req('/api/logo', { body: { data: png } })).status, 200);
  assert.equal((await klien(app).req('/api/logo')).status, 200);
});
