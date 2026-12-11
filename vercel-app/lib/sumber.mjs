// Sumber harga. Semua selain exchangerate-api adalah halaman/API publik tidak resmi:
// kalau formatnya berubah, perbaiki di file ini saja.
import { cfg } from './env.mjs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

// Sekali gagal sambung dicoba sekali lagi; penyebab aslinya dicatat di log server.
async function ambil(url, apa) {
  let r;
  for (let coba = 1; !r; coba++) {
    try { r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json,text/html' }, signal: AbortSignal.timeout(20000) }); }
    catch (e) {
      console.error(`${apa} gagal (percobaan ${coba}):`, e.name, e.cause?.code || e.cause?.message || e.message);
      if (coba === 2) throw new Error(apa + ' tidak bisa dihubungi');
    }
  }
  if (!r.ok) throw Object.assign(new Error(apa + ' menolak (HTTP ' + r.status + ')'), { kode: r.status });
  return r;
}

const isoDariUnix = (detik) => new Date(detik * 1000).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });

// ---- Saham & ETF (Yahoo Finance) ----
export async function hargaYahoo(symbol) {
  const j = await (await ambil(cfg().yahooUrl + '/' + encodeURIComponent(symbol) + '?range=1d&interval=1d', 'Yahoo ' + symbol)).json();
  const m = j?.chart?.result?.[0]?.meta;
  if (!(m?.regularMarketPrice > 0)) throw new Error('Simbol ' + symbol + ' tidak ditemukan');
  return { harga: m.regularMarketPrice, tanggal: isoDariUnix(m.regularMarketTime) };
}

// Pluang tidak membedakan ETF dan saham; tanyakan ke Yahoo.
export async function jenisUs(kode) {
  try {
    const j = await (await ambil(cfg().yahooUrl + '/' + encodeURIComponent(kode.replace(/\./g, '-')) + '?range=1d&interval=1d', 'Yahoo ' + kode)).json();
    return j?.chart?.result?.[0]?.meta?.instrumentType === 'ETF' ? 'ETF' : 'Saham US';
  } catch { return 'Saham US'; }
}

// Data lilin + ringkasan untuk halaman detail. rentang: 1mo | 3mo | 1y
export async function riwayatYahoo(symbol, rentang) {
  const interval = rentang === '1y' ? '1wk' : '1d';
  const j = await (await ambil(`${cfg().yahooUrl}/${encodeURIComponent(symbol)}?range=${rentang}&interval=${interval}`, 'Yahoo ' + symbol)).json();
  const r = j?.chart?.result?.[0];
  if (!r) throw new Error('Simbol ' + symbol + ' tidak ditemukan');
  const q = r.indicators?.quote?.[0] || {}, m = r.meta;
  const titik = (r.timestamp || [])
    .map((t, i) => [t * 1000, q.open?.[i], q.high?.[i], q.low?.[i], q.close?.[i]])
    .filter((p) => p.every((v) => v > 0));
  return {
    titik,
    info: {
      nama: m.longName || m.shortName || '', bursa: m.fullExchangeName || '', mataUang: m.currency || '', tipe: m.instrumentType || '',
      harga: m.regularMarketPrice, waktu: (m.regularMarketTime || 0) * 1000, perubahan: (m.regularMarketChangePercent ?? 0) / 100,
      hari: [m.regularMarketDayLow, m.regularMarketDayHigh], tahun: [m.fiftyTwoWeekLow, m.fiftyTwoWeekHigh], volume: m.regularMarketVolume,
    },
  };
}

// Cari saham, ETF, dan indeks berdasarkan nama atau kode.
export async function cariYahoo(q) {
  const p = new URLSearchParams({ q, quotesCount: '10', newsCount: '0' });
  const j = await (await ambil(cfg().yahooCariUrl + '?' + p, 'Yahoo')).json();
  return (j?.quotes || []).filter((x) => ['EQUITY', 'ETF', 'INDEX'].includes(x.quoteType))
    .map((x) => ({ simbol: x.symbol, nama: x.longname || x.shortname || x.symbol, bursa: x.exchDisp || '', tipe: x.quoteType }));
}

// ---- Emas Antam (halaman Aneka Logam, pengecer) ----
export function uraiAntam(html) {
  const angka = (s) => Number(String(s || '').replace(/[^\d]/g, ''));
  const jual = Math.round(Number(/data-gram="1gram"[\s\S]{0,300}?data-price="([\d.]+)"/.exec(html)?.[1]));
  const beli = angka(/Harga Beli[\s\S]{0,300}?class="tprice">([^<]+)</.exec(html)?.[1]);
  if (!(jual > 0 && beli > 0)) throw new Error('Harga emas Antam tidak ditemukan');
  const t = /Terakhir Diperbarui:[\s\S]{0,120}?(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/.exec(html);
  const bulan = t && BULAN[t[2].slice(0, 3).toLowerCase()];
  return { jual, beli, tanggal: bulan ? `${t[3]}-${String(bulan).padStart(2, '0')}-${t[1].padStart(2, '0')}` : '' };
}

export const hargaAntam = async () => uraiAntam(await (await ambil(cfg().antamUrl, 'Aneka Logam')).text());

// ---- Kurs USD/IDR (exchangerate-api) ----
export async function kursUsd() {
  const { kursKey, kursUrl } = cfg();
  if (!kursKey) throw new Error('EXCHANGERATE_API_KEY belum diisi');
  // Pesan galat sengaja tidak memuat URL karena berisi API key.
  const j = await (await ambil(`${kursUrl}/${kursKey}/latest/USD`, 'ExchangeRate-API')).json();
  const kurs = j?.conversion_rates?.IDR;
  if (!(kurs > 0)) throw new Error('Kurs IDR tidak ada di respons');
  return kurs;
}

// ---- Reksa Dana (Pasardana) ----
async function pasardana(keywords, jumlah) {
  const q = new URLSearchParams({ pageBegin: '1', pageLength: String(jumlah), Keywords: keywords });
  const j = await (await ambil(cfg().pasardanaUrl + '?' + q, 'Pasardana')).json();
  if (!Array.isArray(j)) throw new Error('Format Pasardana berubah');
  return j;
}

const JENIS_RD = ['Campuran', 'Saham', 'Pendapatan Tetap', 'Pasar Uang', 'Terproteksi', 'Penyertaan Terbatas', 'DINFRA', 'Syariah Global', 'ETF'];
const fund = (x) => ({
  id: String(x.Id), nama: x.Name, nab: x.NetAssetValue, tanggal: String(x.LastUpdate || '').slice(0, 10),
  mataUang: x.Currency === 1 ? 'USD' : 'IDR', jenis: JENIS_RD[x.Type] || '', syariah: !!x.Sharia,
});

export async function cariReksadana(q, jumlah = 20) {
  return (await pasardana(q, jumlah)).filter((x) => x.Type != null && x.NetAssetValue > 0).map(fund);
}

// NAB berdasarkan ID; kalau nama fund sudah berubah, cari di seluruh daftar.
export async function navReksadana(id, nama) {
  const cocok = (list) => list.find((x) => String(x.Id) === String(id));
  const x = cocok(await pasardana(nama, 50)) || cocok(await pasardana('', 5000));
  if (!(x?.NetAssetValue > 0)) throw new Error('NAB tidak ditemukan di Pasardana');
  return fund(x);
}

// NAB setahun terakhir.
export async function riwayatReksadana(id, rentang) {
  const q = new URLSearchParams({ username: 'anonymous', fundId: id });
  const j = await (await ambil(cfg().snapshotUrl + '?' + q, 'Pasardana')).json();
  const semua = (j?.NetAssetValues || []).map((x) => [Date.parse(x.Date.slice(0, 10) + 'T12:00:00+07:00'), x.Value]).filter((p) => p[1] > 0);
  if (!semua.length) throw new Error('Riwayat NAB tidak tersedia');
  const akhir = semua[semua.length - 1], hari = { '1mo': 31, '3mo': 92, '1y': 366 }[rentang];
  const nilai = semua.map((p) => p[1]), lalu = semua[semua.length - 2];
  return {
    titik: semua.filter((p) => p[0] >= akhir[0] - hari * 86400000),
    info: {
      nama: j.Name || '', manajer: j.InvestmentManagerName || '', kustodian: j.CustodianBankName || '',
      perubahan: lalu ? akhir[1] / lalu[1] - 1 : 0, tahun: [Math.min(...nilai), Math.max(...nilai)],
    },
  };
}

// ---- Obligasi (PHEI): FR benchmark, ORI, SR, PBS ----
export const seriBaku = (s) => String(s).toUpperCase().replace(/[\s-]/g, '');
const BULAN = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, nop: 11, des: 12, dec: 12 };
const angkaId = (s) => Number(String(s).replace(/\./g, '').replace(',', '.'));
const teksSel = (s) => s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();

export function uraiPhei(html) {
  const seri = {};
  for (const [, tr] of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const c = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => teksSel(m[1]));
    if (!/^(FR|PBS|ORI|SR)\d+(T\d+)?$/.test(c[1] || '')) continue;
    const harga = angkaId(c[4]), kupon = angkaId(c[7]);
    if (harga > 0) seri[c[1]] = { harga, kupon: kupon > 0 ? kupon : '' };
  }
  if (!Object.keys(seri).length) throw new Error('Tabel harga PHEI tidak ditemukan');
  const t = /per\s+(\d{1,2})-([A-Za-z]+)-(\d{4})/.exec(html);
  const bulan = t && BULAN[t[2].slice(0, 3).toLowerCase()];
  return { tanggal: bulan ? `${t[3]}-${String(bulan).padStart(2, '0')}-${t[1].padStart(2, '0')}` : '', seri };
}

export const dataPhei = async () => uraiPhei(await (await ambil(cfg().pheiUrl, 'PHEI')).text());

// ---- Kupon SBR / ST / SWR (DJPPR) ----
export function uraiDjppr(json) {
  const out = {};
  (function jalan(o) {
    if (!o || typeof o !== 'object') return;
    if (o.widgetType === 'repeater') {
      for (const d of o.data || []) {
        const n = /TINGKAT\s+(?:KUPON|IMBALAN)\s+(.+)/i.exec(d['@nama_kupon/imbalan'] || '');
        const kupon = parseFloat(String(d['@kupon'] || '').replace(',', '.'));
        if (n && kupon > 0) out[seriBaku(n[1])] = { kupon, periode: String(d['@periode'] || '') };
      }
    }
    Object.values(o).forEach(jalan);
  })(JSON.parse(json?.Data?.PageContentLive || '[]'));
  if (!Object.keys(out).length) throw new Error('Data kupon DJPPR tidak ditemukan');
  return out;
}

export const dataDjppr = async () => uraiDjppr(await (await ambil(cfg().djpprUrl, 'DJPPR')).json());
