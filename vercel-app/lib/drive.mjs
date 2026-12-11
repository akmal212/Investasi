// Folder & file di Google Drive (scope drive.file: hanya buatan aplikasi ini).
import { cfg } from './env.mjs';
import { gapi } from './google.mjs';

export const FOLDER = 'application/vnd.google-apps.folder';
export const SHEET = 'application/vnd.google-apps.spreadsheet';
const q = (s) => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");

export async function cariFile(rt, { nama, mime, parent }) {
  const syarat = [`name='${q(nama)}'`, 'trashed=false', mime && `mimeType='${mime}'`, parent && `'${q(parent)}' in parents`].filter(Boolean).join(' and ');
  const r = await gapi(rt, cfg().driveApi + '/files?' + new URLSearchParams({ q: syarat, fields: 'files(id)', orderBy: 'createdTime' }));
  return r.files?.[0]?.id || '';
}

// Cari folder; kalau belum ada, buat.
export async function folder(rt, nama, parent = 'root') {
  const ada = await cariFile(rt, { nama, mime: FOLDER, parent });
  if (ada) return ada;
  const r = await gapi(rt, cfg().driveApi + '/files', { method: 'POST', body: { name: nama, mimeType: FOLDER, parents: [parent] } });
  return r.id;
}

// Pindahkan file ke folder lain (sekalian ganti nama).
export async function pindah(rt, id, parent, nama) {
  const { parents = [] } = await gapi(rt, cfg().driveApi + '/files/' + id + '?fields=parents');
  const p = new URLSearchParams({ fields: 'id' });
  if (!parents.includes(parent)) { p.set('addParents', parent); if (parents.length) p.set('removeParents', parents.join(',')); }
  await gapi(rt, cfg().driveApi + '/files/' + id + '?' + p, { method: 'PATCH', body: nama ? { name: nama } : {} });
}

export async function unggah(rt, { nama, parent, mime, buffer }) {
  const batas = 'inv' + Date.now().toString(36);
  const body = Buffer.concat([
    Buffer.from(`--${batas}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: nama, parents: [parent] })}\r\n--${batas}\r\nContent-Type: ${mime}\r\n\r\n`),
    buffer,
    Buffer.from(`\r\n--${batas}--`),
  ]);
  const r = await gapi(rt, cfg().uploadApi + '/files?uploadType=multipart&fields=id', { method: 'POST', body, type: 'multipart/related; boundary=' + batas });
  return r.id;
}
