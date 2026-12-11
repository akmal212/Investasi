// Hitungan untuk grafik dan ringkasan. Fungsi murni: tanpa DOM, tanpa jaringan.
const HARI = 86400000;
export const KELAS = ['Saham', 'ETF', 'Reksa Dana', 'Obligasi'];
const pad = (n) => String(n).padStart(2, '0');
const iso = (y, b, d) => `${y}-${pad(b)}-${pad(d)}`;
export const isoHari = (d = new Date()) => iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
const waktu = (tanggal) => Date.parse(tanggal + 'T12:00:00');

// Modal yang tertanam dari waktu ke waktu: [[waktu, rupiah]]. Jual mengurangi modal rata-rata.
export function deretModal(transaksi, sekarang = Date.now()) {
  const pos = new Map(), out = [];
  const urut = [...transaksi].filter((t) => t.tipe !== 'Dividen')
    .sort((a, b) => (a.tanggal + a.jam + (a.tipe === 'Jual')).localeCompare(b.tanggal + b.jam + (b.tipe === 'Jual')));
  let total = 0;
  for (const t of urut) {
    const p = pos.get(t.kode) || { unit: 0, modal: 0 };
    total -= p.modal;
    if (t.tipe === 'Jual') {
      const sisa = Math.max(p.unit - t.unit, 0);
      p.modal = p.unit > 0 ? p.modal * sisa / p.unit : 0;
      p.unit = sisa;
    } else { p.unit += t.unit; p.modal += t.nominal; }
    total += p.modal;
    pos.set(t.kode, p);
    const w = waktu(t.tanggal);
    if (out.length && out[out.length - 1][0] === w) out[out.length - 1][1] = Math.max(total, 0);
    else out.push([w, Math.max(total, 0)]);
  }
  if (out.length && sekarang - out[out.length - 1][0] > HARI / 2) out.push([sekarang, out[out.length - 1][1]]);
  return out;
}

// Perubahan untung/rugi dibanding catatan harian (setoran baru tidak dihitung sebagai untung).
// jarak = 1: catatan terakhir sebelum hari ini; 30: catatan sekitar sebulan lalu.
export function perubahan(history, total, modal, jarak, sekarang = Date.now()) {
  const awalHari = new Date(sekarang).setHours(0, 0, 0, 0);
  const lalu = history.filter((p) => p[0] < awalHari && p[0] >= awalHari - Math.max(jarak, 5) * HARI - HARI);
  const p = jarak === 1 ? lalu[lalu.length - 1] : lalu[0];
  if (!p || !p[1]) return null;
  const selisih = (total - modal) - (p[1] - p[2]);
  return { selisih, persen: selisih / p[1], sejak: p[0] };
}

// Perkiraan kupon yang akan datang, sebelum pajak: SBN ritel tiap tanggal 10,
// FR tiap 6 bulan pada tanggal dan bulan jatuh temponya.
export function jadwalKupon(aset, hariIni = isoHari(), bulan = 12) {
  const [y, m] = hariIni.split('-').map(Number);
  const out = [];
  for (const a of aset) {
    if (a.kupon === null || a.kupon === undefined || !(a.kuponBulan > 0)) continue;
    const fr = a.jenis === 'Obligasi FR';
    if (fr && !a.jatuhTempo) continue;
    const [, jtBulan, jtHari] = (a.jatuhTempo || '').split('-').map(Number);
    for (let i = 0; i <= bulan; i++) {
      const tahun = y + Math.floor((m - 1 + i) / 12), b = (m - 1 + i) % 12 + 1;
      if (fr && (b - jtBulan) % 6 !== 0) continue;
      const tanggal = iso(tahun, b, fr ? jtHari : 10);
      if (tanggal < hariIni || (a.jatuhTempo && tanggal > a.jatuhTempo)) continue;
      out.push({ tanggal, kode: a.kode, jumlah: fr ? a.kuponBulan * 6 : a.kuponBulan });
    }
  }
  return out.sort((a, b) => a.tanggal.localeCompare(b.tanggal));
}

// 12 bulan: mulai = -11 (sampai bulan ini) atau 1 (mulai bulan depan).
export function perBulan(daftar, mulai, hariIni = isoHari()) {
  const [y, m] = hariIni.split('-').map(Number);
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(y, m - 1 + mulai + i, 1), kunci = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    return { bulan: kunci, nilai: daftar.filter((x) => x.tanggal.startsWith(kunci)).reduce((s, x) => s + x.jumlah, 0) };
  });
}

export const dividenDiterima = (transaksi) => transaksi.filter((t) => t.tipe === 'Dividen').map((t) => ({ tanggal: t.tanggal, kode: t.kode, jumlah: t.nominal }));

// Alokasi per jenis, dibandingkan dengan porsi target (persen) bila ada.
export function alokasiKelas(aset, porsi = {}) {
  const total = aset.reduce((s, a) => s + a.nilai, 0);
  const nama = [...KELAS, ...new Set(aset.map((a) => a.klass).filter((k) => !KELAS.includes(k)))];
  return nama.map((n) => {
    const milik = aset.filter((a) => a.klass === n);
    const nilai = milik.reduce((s, a) => s + a.nilai, 0), modal = milik.reduce((s, a) => s + a.modal, 0);
    const target = Number(porsi[n]) || 0;
    return { nama: n, nilai, modal, n: milik.length, persen: total ? nilai / total : 0, target, selisih: target ? total * target / 100 - nilai : 0 };
  }).filter((k) => k.n || k.target);
}
