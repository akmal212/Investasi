// Sambungan Google per email: refresh token terenkripsi + ID spreadsheet.
import crypto from 'node:crypto';
import { encrypt, decrypt } from './auth.mjs';
import { simpan, baca } from './store.mjs';
import { buka } from './db.mjs';
import { galat } from './http.mjs';

const nama = (email) => 'koneksi-' + crypto.createHash('sha256').update(email).digest('hex').slice(0, 32) + '.json';

export const simpanKoneksi = ({ email, refreshToken, sheetId }) =>
  simpan(nama(email), JSON.stringify({ email, rt: encrypt(refreshToken), sheetId }));

export async function ambilKoneksi(email) {
  const raw = await baca(nama(email));
  if (!raw) return null;
  try { const c = JSON.parse(raw); return { ...c, refreshToken: decrypt(c.rt) }; } catch { return null; }
}

export async function bukaDb(email) {
  const conn = await ambilKoneksi(email);
  if (!conn) throw galat(401, 'Sambungan Google belum ada. Masuk lagi.');
  return buka(conn);
}
