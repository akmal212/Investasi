// Pemilik Drive (admin pertama) dan susunan folder:
// Investasi/ { Pengguna, logo, Data/<username>/ { Portofolio, Impor/ } }
import crypto from 'node:crypto';
import { encrypt, decrypt } from './auth.mjs';
import { simpan, baca } from './store.mjs';
import { buka, siapkanSheet, siapkanTab } from './db.mjs';
import { folder, cariFile, pindah, SHEET } from './drive.mjs';
import * as akun from './akun.mjs';

const NAMA = 'pemilik.json';

export async function ambilPemilik() {
  const raw = await baca(NAMA);
  if (!raw) return null;
  try { const p = JSON.parse(raw); return { ...p, refreshToken: decrypt(p.rt) }; } catch { return null; }
}

// Sambungan versi lama (satu spreadsheet per email).
async function sheetLama(rt, email) {
  const raw = await baca('koneksi-' + crypto.createHash('sha256').update(email).digest('hex').slice(0, 32) + '.json');
  try { if (raw) return JSON.parse(raw).sheetId; } catch { }
  return cariFile(rt, { nama: 'Investasi DB', mime: SHEET });
}

// Dipanggil saat admin memberi izin Drive. Aman diulang.
export async function siapkanPemilik(email, rt) {
  const akar = await folder(rt, 'Investasi');
  const data = await folder(rt, 'Data', akar);
  const usersId = await siapkanTab(rt, { nama: 'Pengguna', parent: akar, hdr: { Pengguna: akun.JUDUL } });
  await simpan(NAMA, JSON.stringify({ email, rt: encrypt(rt), akar, data, usersId }));
  akun.lupakanCache();

  let u = await akun.cariEmail(email, { segar: true });
  if (!u) u = await akun.tambah({ email, nama: email.split('@')[0], username: await akun.usernameBebas(email.split('@')[0]) });
  if (!u.sheetId) {
    const lama = await sheetLama(rt, email);
    if (lama) {
      const f = await folder(rt, u.username, data);
      await pindah(rt, lama, f, 'Portofolio');
      await akun.ubah(u.id, { sheetId: await siapkanSheet(rt, lama) });
    }
  }
}

export const folderUser = async (p, user) => folder(p.refreshToken, user.username, p.data);

// Database portofolio milik satu user (dibuat saat pertama dipakai).
export async function bukaDb(user) {
  const p = await ambilPemilik();
  let sheetId = user.sheetId;
  if (!sheetId) {
    const f = await folderUser(p, user);
    sheetId = await siapkanSheet(p.refreshToken, await cariFile(p.refreshToken, { nama: 'Portofolio', mime: SHEET, parent: f }), f);
    await akun.ubah(user.id, { sheetId });
    user.sheetId = sheetId;
  }
  return buka({ refreshToken: p.refreshToken, sheetId });
}
