// Parser "Transaction History" PDF dari Bibit.
import crypto from 'node:crypto';

const BULAN = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, agu: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12 };
const TGL = String.raw`(\d{1,2}) ([A-Za-z]{3}) (\d{4})`;
const NILAI = String.raw`([\d,]+|-)`;
const POLA = {
  rd: new RegExp(`^${TGL} (.+?) (Buy|Sell|Switch In|Switch Out) ([\\d,.]+) ([\\d,.]+) ${NILAI} ${NILAI}$`),
  sbn: new RegExp(`^${TGL} (\\S+) (Buy|Sell|Redemption|Early Redemption) ([\\d,.]+) ${NILAI} ${NILAI}$`),
  fr: new RegExp(`^${TGL} (?:${TGL} )?(FR\\d+|PBS\\d+) (Buy|Sell) ([\\d,.]+) ([\\d,.]+)% ${NILAI} ${NILAI}$`),
  saham: new RegExp(`^${TGL} ([A-Z]{4}(?:-[A-Z]+)?) (Buy|Sell|Buy IPO|Refund IPO) ([\\d,]+) ([\\d,.]+) ${NILAI} ${NILAI}$`),
};
const BAGIAN = [[/^Mutual Fund/, 'rd'], [/^SBN Retail/, 'sbn'], [/^FR Bonds/, 'fr'], [/^Stocks/, 'saham']];

const angka = (s) => s === '-' ? 0 : Number(s.replace(/,/g, ''));
const iso = (d, b, y) => `${y}-${String(BULAN[b.toLowerCase()]).padStart(2, '0')}-${d.padStart(2, '0')}`;
const sidik = (s) => 'BB-' + crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);

// baris = teks PDF per baris. Mengembalikan { transaksi, galat, catatan }.
export function uraiBibit(baris) {
  const transaksi = [], galat = [], catatan = [], urutan = new Map(), jumlah = {}, total = {};
  let bagian = '';

  const tambah = (mentah, t) => {
    const n = (urutan.get(mentah) || 0) + 1;
    urutan.set(mentah, n);
    transaksi.push({ id: sidik(mentah + '#' + n), jam: '00:00', catatan: 'Bibit', ...t });
  };

  for (const teks of baris.map((b) => b.replace(/\s+/g, ' ').trim())) {
    const judul = BAGIAN.find(([p]) => p.test(teks));
    if (judul) { bagian = judul[1]; continue; }

    const tot = /^Total (?:Rp([\d,]+)|-) (?:Rp([\d,]+)|-)$/.exec(teks);
    if (tot && bagian) { total[bagian] = [angka(tot[1] || '-'), angka(tot[2] || '-')]; continue; }
    if (!new RegExp('^' + TGL + ' ').test(teks) || !bagian) continue;

    const m = POLA[bagian].exec(teks);
    if (!m) { galat.push({ nomor: 0, pesan: 'Baris tidak terbaca: ' + teks }); continue; }
    const tanggal = iso(m[1], m[2], m[3]);
    const j = jumlah[bagian] ||= { beli: 0, jual: 0, n: 0 };
    let beli, jual;

    if (bagian === 'rd') {
      const [, , , , nama, tipe, unit, , b, s] = m;
      [beli, jual] = [angka(b), angka(s)];
      const masuk = tipe === 'Buy' || tipe === 'Switch In';
      tambah(teks, { tanggal, tipe: masuk ? 'Beli' : 'Jual', jenis: 'Reksa Dana', kode: nama, unit: angka(unit), nominal: masuk ? beli : jual });
    } else if (bagian === 'sbn') {
      const [, , , , kode, tipe, unit, b, s] = m;
      [beli, jual] = [angka(b), angka(s)];
      const masuk = tipe === 'Buy';
      // 1 unit SBN = nominal Rp1 juta
      tambah(teks, { tanggal, tipe: masuk ? 'Beli' : 'Jual', jenis: 'SBN Ritel', kode: kode.replace(/[\s-]/g, ''), unit: angka(unit) * 1e6, nominal: masuk ? beli : jual });
    } else if (bagian === 'fr') {
      const kode = m[7], tipe = m[8], unit = angka(m[9]);
      [beli, jual] = [angka(m[11]), angka(m[12])];
      const masuk = tipe === 'Buy';
      tambah(teks, { tanggal, tipe: masuk ? 'Beli' : 'Jual', jenis: 'Obligasi FR', kode, unit: unit * 1e6, nominal: masuk ? beli : jual });
    } else {
      const [, , , , kode, tipe, lot, harga, b, s] = m;
      [beli, jual] = [angka(b), angka(s)];
      if (tipe === 'Refund IPO') {
        // pengembalian pemesanan: kurangi pembelian IPO-nya, bukan penjualan
        const asal = [...transaksi].reverse().find((t) => t.ipo && t.kode === kode);
        if (!asal) galat.push({ nomor: 0, pesan: `Refund IPO ${kode} tanpa Buy IPO di file ini` });
        else { asal.unit -= angka(lot) * 100; asal.nominal -= jual; }
      } else {
        const masuk = tipe !== 'Sell';
        tambah(teks, { tanggal, tipe: masuk ? 'Beli' : 'Jual', jenis: 'Saham ID', kode, unit: angka(lot) * 100, nominal: masuk ? beli : jual, ipo: tipe === 'Buy IPO' });
      }
    }
    j.beli += beli; j.jual += jual; j.n++;
  }

  // Cocokkan dengan baris Total di PDF (toleransi pembulatan: Rp1 per baris).
  for (const [k, [b, s]] of Object.entries(total)) {
    const j = jumlah[k] || { beli: 0, jual: 0, n: 0 };
    if (Math.abs(j.beli - b) > j.n || Math.abs(j.jual - s) > j.n) {
      galat.push({ nomor: 0, fatal: true, pesan: `Total bagian ${k} tidak cocok dengan PDF (beli ${j.beli} vs ${b}, jual ${j.jual} vs ${s})` });
    }
  }
  if (Object.keys(total).length) catatan.push('Total transaksi cocok dengan baris Total di PDF.');
  if (galat.some((g) => g.fatal)) catatan.length = 0;

  return {
    transaksi: transaksi.filter((t) => t.unit > 0 && t.nominal > 0).map(({ ipo, ...t }) => t),
    galat, catatan,
  };
}

// Susun teks PDF menjadi baris (kiri ke kanan, atas ke bawah).
export async function barisPdf(buffer) {
  const { getDocumentProxy } = await import('unpdf');
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  const out = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const { items } = await (await pdf.getPage(p)).getTextContent();
    const baris = [];
    for (const it of items) {
      if (!it.str?.trim()) continue;
      const x = it.transform[4], y = it.transform[5];
      let b = baris.find((r) => Math.abs(r.y - y) < 3);
      if (!b) baris.push(b = { y, isi: [] });
      b.isi.push([x, it.str.trim()]);
    }
    for (const b of baris.sort((a, c) => c.y - a.y)) out.push(b.isi.sort((a, c) => a[0] - c[0]).map((i) => i[1]).join(' '));
  }
  return out;
}
