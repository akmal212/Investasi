// Sesi login: cookie bertanda tangan berisi ID akun + versi (naik = semua sesi putus).
import { sign, verify, bacaCookie, buatCookie } from './auth.mjs';
import { semua, adminEmail } from './akun.mjs';
import { galat } from './http.mjs';

const HARI30 = 30 * 86400;

export const cookieSesi = (req, u) => buatCookie(req, 'sesi', sign({ p: 'sesi', uid: u.id, v: u.versi }, HARI30), HARI30);

export async function wajibLogin(req) {
  const s = verify(bacaCookie(req, 'sesi'), 'sesi');
  if (!s?.uid) throw galat(401, 'Silakan masuk dulu.');
  const u = (await semua()).find((x) => x.id === s.uid);
  if (!u || u.status !== 'aktif' || u.versi !== s.v) throw galat(401, 'Sesi berakhir. Silakan masuk lagi.');
  return { ...u, admin: adminEmail(u.email) };
}

export async function wajibAdmin(req) {
  const u = await wajibLogin(req);
  if (!u.admin) throw galat(403, 'Khusus admin.');
  return u;
}
