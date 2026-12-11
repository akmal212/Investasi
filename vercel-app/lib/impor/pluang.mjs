// Parser "Transaction History Report" CSV dari Pluang.
import { parseCsv, waktuCsv } from '../csv.mjs';

export const iniPluang = (teks) => /"Order Date"\s*,\s*"Order Time"[\s\S]*"Product Name"/.test(teks);

const angka = (s) => Number(s) || 0;

// "Thu, Mar 26, 2026" → "2026-03-26"
const tanggalPluang = (s) => {
  const m = /([A-Za-z]{3}) (\d{1,2}), (\d{4})/.exec(s);
  return m ? waktuCsv(`${m[2]} ${m[1]} ${m[3]}`).tanggal : '';
};

// Jenis (ETF / Saham US) ditentukan pemanggil: di sini diisi '' dulu.
export function uraiPluang(teks) {
  const rows = parseCsv(teks);
  const h = rows.findIndex((r) => r[0].trim() === 'Order Date');
  if (h < 0) throw Object.assign(new Error('Format CSV Pluang tidak dikenali.'), { status: 400 });
  const nama = rows[h].map((x) => x.trim());
  const kolom = (n) => nama.findIndex((x) => x.startsWith(n));
  const K = {
    tanggal: kolom('Order Date'), jam: kolom('Order Time'), order: kolom('Order Number'), grup: kolom('Transaction'),
    tipe: kolom('Transaction Type'), produk: kolom('Product Name'), status: kolom('Status'), unit: kolom('Quantity'),
    total: kolom('Total Amount'), kurs: kolom('USD-IDR'),
  };
  const transaksi = [], galat = [];
  let dilewati = 0;

  for (let i = h + 1; i < rows.length; i++) {
    const r = rows[i], v = (k) => (r[K[k]] || '').trim();
    if (!v('tanggal')) continue;
    if (v('status') !== 'SUCCESS') { dilewati++; continue; }
    const dasar = { tanggal: tanggalPluang(v('tanggal')), jam: v('jam').slice(0, 5), catatan: 'Pluang' };
    const dagang = (v('grup') === 'US Stocks' || v('grup') === 'Pocket') && (v('tipe') === 'BUY' || v('tipe') === 'SELL');

    if (dagang) {
      const kode = v('produk').split(' - ').pop().toUpperCase();
      const unit = angka(v('unit')), nominal = Math.round(angka(v('total')) * angka(v('kurs')));
      if (!(unit > 0 && nominal > 0 && dasar.tanggal)) { galat.push({ nomor: i + 1, pesan: `${kode}: jumlah atau nilai kosong` }); continue; }
      transaksi.push({ id: `PL-${v('order')}-${kode}`, ...dasar, tipe: v('tipe') === 'SELL' ? 'Jual' : 'Beli', jenis: '', kode, unit, nominal });
    } else if (v('tipe') === 'DIVIDEND RECEIVED') {
      // baris dividen: nilai rupiah ada di kolom kurs
      const kode = v('produk').toUpperCase(), nominal = Math.round(angka(v('kurs')));
      if (nominal > 0) transaksi.push({ id: `PL-${v('order')}-DIV`, ...dasar, tipe: 'Dividen', jenis: '', kode, unit: 0, nominal });
    } else if (v('produk') === 'YIELD RECEIVED') {
      // yield saldo USD: nilai rupiah ada di Total Amount
      const nominal = Math.round(angka(v('total')));
      if (nominal > 0) transaksi.push({ id: `PL-${v('order')}-YIELD`, ...dasar, tipe: 'Dividen', jenis: 'Kas', kode: 'YIELD USD', unit: 0, nominal });
    } else dilewati++;
  }
  return { transaksi, galat, catatan: [`${dilewati} baris bukan beli/jual (top up, transfer, order batal) dilewati.`] };
}
