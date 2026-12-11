// Semua setelan dari Environment Variables (Vercel > Settings > Environment Variables).
const env = (k, d = '') => (process.env[k] ?? d).trim();

export function cfg() {
  return {
    clientId: env('GOOGLE_CLIENT_ID'),
    clientSecret: env('GOOGLE_CLIENT_SECRET'),
    secret: env('SESSION_SECRET'),
    cronSecret: env('CRON_SECRET'),
    adminEmails: (env('ADMIN_EMAILS') || env('ALLOWED_EMAILS')).toLowerCase().split(',').map((s) => s.trim()).filter(Boolean),
    smtpUser: env('SMTP_USER'),
    smtpPass: env('SMTP_PASS'),
    mailUrl: env('MAIL_TEST_URL'),
    kursKey: env('EXCHANGERATE_API_KEY'),
    publicUrl: env('PUBLIC_URL').replace(/\/+$/, ''),
    // Alamat layanan luar. Hanya diganti saat tes lokal.
    authUrl: env('GOOGLE_AUTH_URL', 'https://accounts.google.com/o/oauth2/v2/auth'),
    tokenUrl: env('GOOGLE_TOKEN_URL', 'https://oauth2.googleapis.com/token'),
    driveApi: env('GOOGLE_DRIVE_API', 'https://www.googleapis.com/drive/v3'),
    uploadApi: env('GOOGLE_UPLOAD_API', 'https://www.googleapis.com/upload/drive/v3'),
    sheetsApi: env('GOOGLE_SHEETS_API', 'https://sheets.googleapis.com/v4'),
    yahooUrl: env('YAHOO_URL', 'https://query1.finance.yahoo.com/v8/finance/chart'),
    yahooCariUrl: env('YAHOO_CARI_URL', 'https://query1.finance.yahoo.com/v1/finance/search'),
    antamUrl: env('ANTAM_URL', 'https://anekalogam.co.id/id'),
    kursUrl: env('KURS_URL', 'https://v6.exchangerate-api.com/v6'),
    pasardanaUrl: env('PASARDANA_URL', 'https://pasardana.id/api/FundSearchResult/GetAll'),
    snapshotUrl: env('PASARDANA_SNAPSHOT_URL', 'https://pasardana.id/api/FundService/GetSnapshot'),
    pheiUrl: env('PHEI_URL', 'https://www.phei.co.id/Data/HPW-dan-Imbal-Hasil'),
    djpprUrl: env('DJPPR_URL', 'https://api-djppr.kemenkeu.go.id/web/api/v1/page?url=datahistoristingkatkuponsbrdantingkatimbalanst'),
  };
}

export function missingEnv() {
  const c = cfg(), m = [];
  if (!c.clientId) m.push('GOOGLE_CLIENT_ID');
  if (!c.clientSecret) m.push('GOOGLE_CLIENT_SECRET');
  if (c.secret.length < 16) m.push('SESSION_SECRET');
  if (!c.adminEmails.length) m.push('ADMIN_EMAILS');
  return m;
}
