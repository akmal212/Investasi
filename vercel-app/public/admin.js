// Halaman Anggota (admin) dan ganti logo.
import { $, esc, api, toast, buka, tutup, ikon } from './ui.js';
import { tr, LOKAL } from './bahasa.js';

const waktu = (ms) => ms ? new Date(ms).toLocaleDateString(LOKAL, { day: 'numeric', month: 'short', year: 'numeric' }) : tr('belum pernah');
const STATUS = { aktif: 'Aktif', menunggu: 'Belum verifikasi', nonaktif: 'Nonaktif' };
let anggota = null;

export async function isiAnggota() {
  const wadah = $('#dAnggota');
  if (!wadah) return;
  try { anggota = (await api('/api/admin')).anggota; }
  catch (e) { wadah.innerHTML = `<p class="kosong">${esc(e.message)}</p>`; return; }
  if (!wadah.isConnected) return;
  wadah.innerHTML = anggota.map((a) => `<div class="orang">
    <div class="o-atas"><span class="avatar">${esc((a.nama || a.username)[0].toUpperCase())}</span>
      <span class="tengah"><b>${esc(a.nama)}${a.saya ? tr(' (kamu)') : ''}</b><small>${esc(a.username)} · ${esc(a.email)}</small>
      <small>${a.admin ? 'Admin' : tr(STATUS[a.status] || a.status)} · ${tr('masuk terakhir {n}', { n: waktu(a.masuk) })}</small></span></div>
    ${a.saya ? '' : `<div class="o-aksi">
      <button type="button" class="chip" data-act="lihat" data-id="${esc(a.id)}">${tr('Lihat portofolio')}</button>
      <button type="button" class="chip" data-act="resetAkun" data-id="${esc(a.id)}">Reset password</button>
      ${a.admin ? '' : `<button type="button" class="chip" data-act="statusAkun" data-id="${esc(a.id)}" data-v="${a.status === 'aktif' ? 'nonaktif' : 'aktif'}">${tr(a.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan')}</button>`}
    </div>`}
  </div>`).join('');
}

export async function aksiAnggota(body) {
  try {
    const r = await api('/api/admin', body);
    if (r.link) await navigator.clipboard?.writeText(r.link).catch(() => { });
    toast(r.link ? tr('Email belum disetel. Link reset sudah disalin.') : tr(r.pesan));
    await isiAnggota();
  } catch (e) { toast(e.message); }
}

// ---------- logo ----------
export function tampilkanLogo(versi = '') {
  const url = '/api/logo' + (versi ? '?v=' + versi : '');
  const img = new Image();
  const pasang = (ada) => {
    document.body.classList.toggle('berlogo', ada);
    document.querySelectorAll('img.logo').forEach((el) => { el.hidden = !ada; if (ada) el.src = url; });
    $('#favicon').href = ada ? url : 'data:,';
    document.documentElement.dataset.logo = ada ? url : '';
    const lambang = $('#lambang');   // logo di sidebar laptop
    if (lambang) lambang.innerHTML = ada ? `<img src="${url}" alt="">` : 'I';
  };
  img.onload = () => pasang(true);
  img.onerror = () => pasang(false);
  img.src = url;
}

// Perkecil di browser; PNG (atau WEBP kalau masih besar) supaya latar transparan tidak hilang.
async function kecilkan(file) {
  const bmp = await createImageBitmap(file);
  const skala = Math.min(1, 256 / Math.max(bmp.width, bmp.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * skala), height: Math.round(bmp.height * skala) });
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  let url = c.toDataURL('image/png');
  if (url.length > 380000) url = c.toDataURL('image/webp', 0.9);
  return url;
}

let dataLogo = '';
export function bukaLogo() {
  dataLogo = '';
  $('#logoFile').value = ''; $('#logoHint').textContent = ''; $('#logoSimpan').disabled = true;
  const url = document.documentElement.dataset.logo;
  $('#logoPratinjau').innerHTML = url ? `<img src="${esc(url)}" alt="${tr('Logo sekarang')}">` : ikon('impor');
  $('#logoHapus').hidden = !url;
  buka($('#logoDlg'));
}

async function kirimLogo(body) {
  $('#logoSimpan').disabled = true;
  try {
    const r = await api('/api/logo', body);
    tutup($('#logoDlg'));
    tampilkanLogo(Date.now());
    toast(tr(r.pesan));
  } catch (e) { $('#logoHint').textContent = e.message; }
}

export function pasangLogo() {
  $('#logoFile').onchange = async () => {
    const file = $('#logoFile').files[0];
    if (!file) return;
    try {
      const url = await kecilkan(file);
      dataLogo = url.split(',')[1];
      $('#logoPratinjau').innerHTML = `<img src="${url}" alt="${tr('Pratinjau logo')}">`;
      $('#logoSimpan').disabled = false;
      $('#logoHint').textContent = '';
    } catch { $('#logoHint').textContent = tr('Gambar tidak bisa dibaca.'); }
  };
  $('#logoSimpan').onclick = () => kirimLogo({ data: dataLogo });
  $('#logoHapus').onclick = () => kirimLogo({ hapus: true });
}
