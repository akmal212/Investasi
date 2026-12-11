import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { uraiPhei, uraiDjppr, seriBaku } from '../lib/sumber.mjs';

const fixture = (f) => fs.readFileSync(new URL('fixtures/' + f, import.meta.url), 'utf8');

test('tabel PHEI', () => {
  const p = uraiPhei(fixture('phei.html'));
  assert.equal(p.tanggal, '2026-12-10');
  assert.deepEqual(p.seri.FR0109, { harga: 93.0716, kupon: 5.875 });
  assert.equal(p.seri.ORI027T3.harga, 98.25);
  assert.throws(() => uraiPhei('<html></html>'), /tidak ditemukan/);
});

test('kupon DJPPR', () => {
  const d = uraiDjppr(JSON.parse(fixture('djppr.json')));
  assert.equal(d.SBR014T4.kupon, 6.6);
  assert.equal(d[seriBaku('st014-t2')].kupon, 6.5);
});
