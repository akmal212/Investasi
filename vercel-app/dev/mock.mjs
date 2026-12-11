// Tiruan Google (login, Drive, Sheets) dan semua sumber harga, untuk uji lokal. Data di memori.
import http from 'node:http';
import fs from 'node:fs';

const fixture = (f) => fs.readFileSync(new URL('../test/fixtures/' + f, import.meta.url), 'utf8');

const FUNDS = [
  { Id: 3519, Name: 'Majoris Pasar Uang Syariah Indonesia', Type: 3, Currency: 0, Sharia: true, NetAssetValue: 1511.9498, LastUpdate: '2026-12-10T00:00:00' },
  { Id: 2310, Name: 'Majoris Pasar Uang Indonesia', Type: 3, Currency: 0, Sharia: false, NetAssetValue: 1661.6041, LastUpdate: '2026-12-10T00:00:00' },
  { Id: 77, Name: 'Contoh Saham Dollar', Type: 1, Currency: 1, Sharia: false, NetAssetValue: 1.5, LastUpdate: '2026-12-10T00:00:00' },
];
const YAHOO = { 'BBCA.JK': 6025, QQQM: 260.51, AAPL: 200, '^JKSE': 5200, '^GSPC': 6900, 'IDR=X': 18000, 'GC=F': 3700, 'SI=F': 43, 'PL=F': 1280, 'PA=F': 890, 'HG=F': 5.5, 'ALI=F': 2700 };

const hari = (n) => Array.from({ length: n }, (_, i) => Math.floor(Date.now() / 1000) - (n - 1 - i) * 86400);

export async function startMock(port) {
  const sheets = new Map(); // id -> {title, tabs: Map(nama -> rows)}
  const state = { email: 'saya@contoh.com', down: new Set(), kursDipanggil: 0, mail: [] };
  const files = new Map(); // id -> {name, mimeType, parents}
  let seq = 0;

  const parseRange = (a1) => {
    const m = /^([^!]+)!([A-Z])(\d*)(?::([A-Z])(\d*))?$/.exec(a1);
    return { tab: m[1], c1: m[2].charCodeAt(0) - 65, r1: Number(m[3] || 1) - 1, c2: (m[4] || m[2]).charCodeAt(0) - 65 };
  };
  const kosong = (row) => !row || row.every((v) => v === '' || v == null);
  const trim = (rows) => { while (rows.length && kosong(rows[rows.length - 1])) rows.pop(); return rows; };
  const baca = (book, a1) => {
    const r = parseRange(a1);
    return trim((book.tabs.get(r.tab) || []).slice(r.r1).map((row) => (row || []).slice(r.c1, r.c2 + 1)));
  };
  const tulis = (book, a1, values) => {
    const r = parseRange(a1), rows = book.tabs.get(r.tab);
    values.forEach((v, i) => { const row = rows[r.r1 + i] ||= []; v.forEach((x, j) => { row[r.c1 + j] = x; }); });
  };

  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x');
    const path = decodeURIComponent(u.pathname);
    const chunks = []; for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks).toString('utf8');
    const send = (code, obj, type = 'application/json') => {
      res.writeHead(code, { 'content-type': type });
      res.end(typeof obj === 'string' ? obj : JSON.stringify(obj));
    };

    if (path === '/mail') { state.mail.push(JSON.parse(raw)); return send(200, {}); }

    // ---- sumber harga ----
    const sumber = /^\/(yahoo|cari|antam|kurs|pasardana|phei|djppr)(?:\/(.*))?$/.exec(path);
    if (sumber) {
      const [, nama, sisa] = sumber;
      if (state.down.has(nama)) return send(503, { error: 'down' });
      if (nama === 'pasardana' && sisa === 'snapshot') {
        const f = FUNDS.find((x) => String(x.Id) === u.searchParams.get('fundId'));
        return send(200, {
          Name: f.Name, InvestmentManagerName: 'Majoris Asset Management, PT', CustodianBankName: 'Bank Negara Indonesia',
          NetAssetValues: hari(250).map((t, i) => ({ Date: new Date(t * 1000).toISOString().slice(0, 19), Value: f.NetAssetValue * (0.955 + i * 0.00018 + Math.sin(i / 11) * 0.002) })),
        });
      }
      if (nama === 'yahoo') {
        const p = YAHOO[sisa];
        if (!p) return send(404, { chart: { result: null } });
        const n = { '1mo': 22, '3mo': 64, '1y': 52 }[u.searchParams.get('range')] || 1;
        const close = (i) => p * (1 + Math.sin(i / 5) * 0.05 + Math.sin(i * 1.7) * 0.012 - (n - 1 - i) * 0.0012);
        const q = { open: [], high: [], low: [], close: [] };
        for (let i = 0; i < n; i++) {
          const o = close(i - 1), c = close(i);
          q.open.push(o); q.close.push(c); q.high.push(Math.max(o, c) * 1.012); q.low.push(Math.min(o, c) * 0.988);
        }
        return send(200, { chart: { result: [{
          meta: { instrumentType: /^(QQQ|QQQM|SPY|VOO|VTI|VEA|SOXX)$/.test(sisa) ? 'ETF' : sisa[0] === '^' ? 'INDEX' : 'EQUITY', currency: /\.JK$|^IDR=X$|^\^JKSE$/.test(sisa) ? 'IDR' : 'USD', regularMarketPrice: p, regularMarketTime: 1796894002, longName: 'Contoh ' + sisa, fullExchangeName: 'Jakarta', regularMarketChangePercent: 2.55, regularMarketDayLow: p * 0.98, regularMarketDayHigh: p * 1.01, fiftyTwoWeekLow: p * 0.7, fiftyTwoWeekHigh: p * 1.35, regularMarketVolume: 93600300 },
          timestamp: hari(n), indicators: { quote: [q] },
        }] } });
      }
      if (nama === 'cari') {
        const q = (u.searchParams.get('q') || '').toLowerCase();
        return send(200, { quotes: [['BBCA.JK', 'Bank Central Asia Tbk', 'Jakarta', 'EQUITY'], ['AAPL', 'Apple Inc.', 'NASDAQ', 'EQUITY'], ['QQQM', 'Invesco NASDAQ 100 ETF', 'NASDAQ', 'ETF']]
          .filter((x) => (x[0] + ' ' + x[1]).toLowerCase().includes(q)).map(([symbol, longname, exchDisp, quoteType]) => ({ symbol, longname, exchDisp, quoteType })) });
      }
      if (nama === 'antam') return send(200, fixture('antam.html'), 'text/html');
      if (nama === 'kurs') { state.kursDipanggil++; return send(200, { conversion_rates: { IDR: 16500 } }); }
      if (nama === 'pasardana') {
        const q = (u.searchParams.get('Keywords') || '').toLowerCase();
        return send(200, FUNDS.filter((f) => f.Name.toLowerCase().includes(q)));
      }
      if (nama === 'phei') return send(200, fixture('phei.html'), 'text/html');
      return send(200, fixture('djppr.json'));
    }

    // ---- Google ----
    if (path === '/auth') {
      const red = new URL(u.searchParams.get('redirect_uri'));
      const drive = /drive\.file/.test(u.searchParams.get('scope'));
      red.searchParams.set('code', (drive ? 'drive:' : 'id:') + state.email);
      red.searchParams.set('state', u.searchParams.get('state'));
      res.writeHead(302, { location: red.toString() }); return res.end();
    }
    if (path === '/token') {
      const p = new URLSearchParams(raw);
      if (p.get('grant_type') !== 'authorization_code') return send(200, { access_token: 'at', expires_in: 3600 });
      const [jenis, email] = p.get('code').split(':');
      const drive = jenis === 'drive';
      const idt = 'x.' + Buffer.from(JSON.stringify({ email, email_verified: true })).toString('base64url') + '.y';
      return send(200, { access_token: 'at', ...(drive ? { refresh_token: 'rt-' + email } : {}), id_token: idt, expires_in: 3600, scope: 'openid email' + (drive ? ' https://www.googleapis.com/auth/drive.file' : '') });
    }
    if (req.headers.authorization !== 'Bearer at') return send(401, {});
    if (path === '/upload/files') {
      const meta = JSON.parse(/\r\n\r\n(\{.*?\})\r\n/.exec(raw)[1]);
      const id = 'file' + (++seq);
      files.set(id, { ...meta, mimeType: 'upload' });
      return send(200, { id });
    }
    const body = raw ? JSON.parse(raw) : null;
    if (path === '/drive/files' && req.method === 'GET') {
      const q = u.searchParams.get('q'), ambil = (re) => re.exec(q)?.[1];
      const nama = ambil(/name='((?:[^'\\]|\\.)*)'/), mime = ambil(/mimeType='([^']*)'/), induk = ambil(/'([^']*)' in parents/);
      return send(200, { files: [...files].filter(([, f]) => f.name === nama && (!mime || f.mimeType === mime) && (!induk || f.parents.includes(induk))).map(([id]) => ({ id })) });
    }
    if (path === '/drive/files') {
      const id = 'folder' + (++seq);
      files.set(id, body);
      return send(200, { id });
    }
    const df = /^\/drive\/files\/([^/]+)$/.exec(path);
    if (df) {
      const f = files.get(df[1]);
      if (!f) return send(404, {});
      if (req.method === 'PATCH') {
        if (body.name) f.name = body.name;
        if (u.searchParams.get('addParents')) f.parents = [u.searchParams.get('addParents')];
      }
      return send(200, { id: df[1], parents: f.parents });
    }
    if (path === '/sheets/spreadsheets') {
      const id = 'sheet' + (++seq);
      sheets.set(id, { tabs: new Map(body.sheets.map((s) => [s.properties.title, []])) });
      files.set(id, { name: body.properties.title, mimeType: 'application/vnd.google-apps.spreadsheet', parents: ['root'] });
      return send(200, { spreadsheetId: id });
    }
    const m = /^\/sheets\/spreadsheets\/([^/:]+)(.*)$/.exec(path);
    const book = m && sheets.get(m[1]);
    if (!book) return send(404, {});
    const rest = m[2];
    if (!rest) return send(200, { sheets: [...book.tabs.keys()].map((title, i) => ({ properties: { title, sheetId: i } })) });
    if (rest === ':batchUpdate') {
      for (const q of body.requests) {
        if (q.addSheet) book.tabs.set(q.addSheet.properties.title, []);
        if (q.deleteDimension) {
          const g = q.deleteDimension.range;
          [...book.tabs.values()][g.sheetId].splice(g.startIndex, g.endIndex - g.startIndex);
        }
      }
      return send(200, {});
    }
    if (rest === '/values:batchGet') return send(200, { valueRanges: u.searchParams.getAll('ranges').map((a) => ({ values: baca(book, a) })) });
    if (rest === '/values:batchUpdate') { body.data.forEach((d) => tulis(book, d.range, d.values)); return send(200, {}); }
    const v = /^\/values\/(.+?)(:append)?$/.exec(rest);
    if (v && req.method === 'GET') return send(200, { values: baca(book, v[1]) });
    if (v && v[2]) { const rows = book.tabs.get(parseRange(v[1]).tab); trim(rows); rows.push(...body.values); return send(200, {}); }
    if (v && req.method === 'PUT') { tulis(book, v[1], body.values); return send(200, {}); }
    send(404, { error: 'mock: ' + req.method + ' ' + path });
  });

  await new Promise((r) => server.listen(port, r));
  const url = 'http://127.0.0.1:' + server.address().port;
  return { url, state, sheets, files, close: () => server.close() };
}

// Environment yang mengarahkan aplikasi ke tiruan di atas.
export const envMock = (url) => ({
  GOOGLE_CLIENT_ID: 'dev', GOOGLE_CLIENT_SECRET: 'dev', SESSION_SECRET: 'rahasia-lokal-minimal-16', CRON_SECRET: 'cron-lokal',
  ADMIN_EMAILS: 'saya@contoh.com', MAIL_TEST_URL: url + '/mail', GOOGLE_UPLOAD_API: url + '/upload', EXCHANGERATE_API_KEY: 'dev',
  GOOGLE_AUTH_URL: url + '/auth', GOOGLE_TOKEN_URL: url + '/token', GOOGLE_DRIVE_API: url + '/drive', GOOGLE_SHEETS_API: url + '/sheets',
  YAHOO_URL: url + '/yahoo', YAHOO_CARI_URL: url + '/cari', ANTAM_URL: url + '/antam', KURS_URL: url + '/kurs', PASARDANA_URL: url + '/pasardana', PASARDANA_SNAPSHOT_URL: url + '/pasardana/snapshot', PHEI_URL: url + '/phei', DJPPR_URL: url + '/djppr',
});
