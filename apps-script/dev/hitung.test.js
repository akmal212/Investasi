const fs = require('fs'), vm = require('vm'), assert = require('assert');
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(require('path').join(__dirname,'..','Hitung.gs'), 'utf8'), ctx);
const run = s => vm.runInContext(s, ctx);
ctx.__t = {};

// klass
assert.strictEqual(run("klassOf_('Saham US')"), 'Saham');
assert.strictEqual(run("klassOf_('SBN Ritel')"), 'Obligasi');
assert.strictEqual(run("klassOf_('Obligasi FR')"), 'Obligasi');
assert.strictEqual(run("klassOf_('ETF')"), 'ETF');

// nilai
assert.strictEqual(run("nilaiRupiah_('ETF', 0.1, 270, 16000, 1)"), 0.1 * 270 * 16000);
assert.strictEqual(run("nilaiRupiah_('Reksa Dana', 100, 1510.53, 16000, 1)"), 151053);
assert.strictEqual(run("nilaiRupiah_('SBN Ritel', 1000000, 100, 16000, 1)"), 1000000);
assert.strictEqual(run("nilaiRupiah_('Obligasi FR', 2000000, 98.5, 16000, 1)"), 1970000);
assert.strictEqual(run("nilaiRupiah_('Obligasi FR', 2000000, 0, 16000, 1950000)"), 1950000); // belum ada harga â†’ modal

// kupon
assert.strictEqual(run("kuponPerBulan_(12000000, 6)"), 60000);

// ringkas
const r = run("ringkas_([{klass:'ETF',nilai:110,modal:100},{klass:'Obligasi',nilai:90,modal:100}])");
assert.strictEqual(r.total, 200); assert.strictEqual(r.pl, 0); assert.strictEqual(r.byKlass.ETF.nilai, 110);
assert.strictEqual(run("ringkas_([])").plPct, 0);

// validasi
const ok = run("validasiTransaksi_({jenis:'Saham ID',kode:' bbca ',unit:'10',nominal:95000,tanggal:'2026-05-03'})");
assert.ok(ok.ok); assert.strictEqual(ok.value.kode, 'BBCA'); assert.strictEqual(ok.value.tanggal.getDate(), 3);
assert.strictEqual(run("validasiTransaksi_({jenis:'Reksa Dana',kode:'Majoris Pasar Uang',unit:1,nominal:1,tanggal:'2026-05-03'})").value.kode, 'Majoris Pasar Uang');
for (const bad of [
  "{jenis:'Kripto',kode:'X',unit:1,nominal:1,tanggal:'2026-05-03'}",
  "{jenis:'ETF',kode:'',unit:1,nominal:1,tanggal:'2026-05-03'}",
  "{jenis:'ETF',kode:'QQQM',unit:0,nominal:1,tanggal:'2026-05-03'}",
  "{jenis:'ETF',kode:'QQQM',unit:1,nominal:-5,tanggal:'2026-05-03'}",
  "{jenis:'ETF',kode:'QQQM',unit:1,nominal:1,tanggal:'03/05/2026'}",
  "{jenis:'Reksa Dana',kode:'A',unit:1,nominal:1,tanggal:'2026-05-03',sumber:'https://evil.com/x'}",
  "{jenis:'SBN Ritel',kode:'ORI027',unit:1,nominal:1,tanggal:'2026-05-03',kupon:150}",
]) assert.strictEqual(run('validasiTransaksi_(' + bad + ')').ok, false, bad);
const b = run("validasiTransaksi_({jenis:'SBN Ritel',kode:'ori027',unit:1000000,nominal:1000000,tanggal:'2026-05-03',kupon:'6.4',jatuhTempo:'2029-07-15'})");
assert.ok(b.ok); assert.strictEqual(b.value.kupon, 6.4); assert.strictEqual(b.value.jatuhTempo.getFullYear(), 2029);
console.log('semua tes lolos');

