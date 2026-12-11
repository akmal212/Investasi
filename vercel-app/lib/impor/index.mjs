// Kenali jenis file (Bibit PDF, Pluang CSV, atau CSV biasa) dan ubah jadi daftar transaksi.
import { bacaTransaksiCsv } from '../csv.mjs';
import { JENIS_LIST, validasiTransaksi } from '../hitung.mjs';
import { jenisUs } from '../sumber.mjs';
import { galat as gagal } from '../http.mjs';
import { uraiBibit, barisPdf } from './bibit.mjs';
import { uraiPluang, iniPluang } from './pluang.mjs';

// jenisAda: Map kode → jenis yang sudah tercatat.
export async function bacaFile(buffer, jenisAda) {
  if (buffer.subarray(0, 5).toString() === '%PDF-') {
    let baris;
    try { baris = await barisPdf(buffer); } catch { throw gagal(400, 'PDF tidak bisa dibaca (rusak atau terkunci password).'); }
    if (!baris.some((b) => /Transaction History/.test(b))) throw gagal(400, 'Ini bukan Transaction History dari Bibit.');
    return validasi({ sumber: 'Bibit', ...uraiBibit(baris) });
  }

  const teks = buffer.toString('utf8');
  if (iniPluang(teks)) {
    const hasil = uraiPluang(teks);
    const cache = new Map();
    for (const t of hasil.transaksi) {
      if (t.jenis) continue;
      t.jenis = jenisAda.get(t.kode) || cache.get(t.kode);
      if (!t.jenis) cache.set(t.kode, t.jenis = await jenisUs(t.kode));
    }
    return validasi({ sumber: 'Pluang', ...hasil });
  }

  const baris = bacaTransaksiCsv(teks, JENIS_LIST);
  return {
    sumber: 'CSV', catatan: [],
    transaksi: baris.filter((b) => b.ok).map((b) => ({ ...b.value, id: b.id, nomor: b.nomor })),
    galat: baris.filter((b) => !b.ok).map((b) => ({ nomor: b.nomor, pesan: b.error })),
  };
}

function validasi(hasil) {
  const transaksi = [];
  for (const t of hasil.transaksi) {
    const r = validasiTransaksi(t);
    if (r.ok) transaksi.push({ ...r.value, id: t.id });
    else hasil.galat.push({ nomor: 0, pesan: `${t.kode}: ${r.error}` });
  }
  return { ...hasil, transaksi };
}
