import { wrap, originOf, urlOf, redirect } from '../../lib/http.mjs';
import { cfg } from '../../lib/env.mjs';
import { sign, verify, same, bacaCookie, buatCookie } from '../../lib/auth.mjs';
import { tukarKode } from '../../lib/google.mjs';
import { siapkanSheet } from '../../lib/db.mjs';
import { simpanKoneksi } from '../../lib/koneksi.mjs';

const HARI30 = 30 * 86400;

export const GET = wrap(async (req) => {
  const hapusOauth = buatCookie(req, 'oauth', '', 0);
  const gagal = (pesan) => redirect('/?galat=' + encodeURIComponent(pesan), [hapusOauth]);
  try {
    const q = urlOf(req).searchParams;
    if (q.get('error')) return gagal('Login dibatalkan.');
    const state = q.get('state') || '';
    if (!verify(state, 'oauth') || !same(state, bacaCookie(req, 'oauth'))) return gagal('Sesi login kedaluwarsa. Coba lagi.');

    const t = await tukarKode(q.get('code') || '', originOf(req) + '/api/auth/callback');
    if (!cfg().allowed.includes(t.email)) return gagal('Akun ' + (t.email || 'ini') + ' tidak diizinkan.');
    if (!/drive\.file/.test(t.scope)) return gagal('Izin Google Drive belum dicentang. Masuk lagi dan centang izinnya.');
    if (!t.refreshToken) return gagal('Google tidak memberi izin jangka panjang. Cabut akses aplikasi di myaccount.google.com/permissions, lalu masuk lagi.');

    const sheetId = await siapkanSheet(t.refreshToken);
    await simpanKoneksi({ email: t.email, refreshToken: t.refreshToken, sheetId });
    return redirect('/', [hapusOauth, buatCookie(req, 'sesi', sign({ p: 'sesi', email: t.email }, HARI30), HARI30)]);
  } catch (e) {
    console.error(e);
    return gagal(e.status ? e.message : 'Login gagal. Coba lagi.');
  }
});
