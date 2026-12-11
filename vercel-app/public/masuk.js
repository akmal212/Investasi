// Halaman masuk: masuk, daftar, lupa password, reset password.
import { $, $$, api } from './ui.js';
import { tr } from './bahasa.js';

const JUDUL = {
  masuk: 'Semua investasimu, satu angka.',
  daftar: 'Buat akun baru.',
  lupa: 'Lupa password?',
  reset: 'Buat password baru.',
};

export function modeMasuk(mode, pesan = '', galat = '') {
  const el = $('#login');
  el.dataset.mode = mode;
  $('#loginJudul').textContent = tr(JUDUL[mode]);
  $$('#login form').forEach((f) => { f.hidden = f.dataset.mode !== mode; });
  $('#loginPesan').textContent = pesan;
  $('#loginHint').textContent = galat;
}

const tokenReset = () => /^#\/reset\/(.+)$/.exec(location.hash)?.[1] || '';

export function pasangMasuk(sesudahMasuk) {
  $$('#login [data-mode-ke]').forEach((b) => b.onclick = () => modeMasuk(b.dataset.modeKe));
  $$('#login form').forEach((form) => form.onsubmit = async (ev) => {
    ev.preventDefault();
    const mode = form.dataset.mode, btn = $('[type=submit]', form);
    const body = Object.fromEntries(new FormData(form));
    if (mode === 'reset') body.token = tokenReset();
    $('#loginPesan').textContent = ''; $('#loginHint').textContent = '';
    btn.disabled = true;
    try {
      const r = await api('/api/auth/' + mode, body);
      if (mode === 'masuk') { form.reset(); await sesudahMasuk(); }
      else {
        form.reset();
        if (mode === 'reset') history.replaceState(null, '', '/');
        modeMasuk('masuk', tr(r.pesan));
      }
    } catch (e) { $('#loginHint').textContent = e.message; }
    btn.disabled = false;
  });
}

// Link dari email atau pengalihan Google. Mengembalikan true kalau sedang reset password.
export function bacaPengalihan() {
  const q = new URLSearchParams(location.search);
  const pesan = q.get('pesan') || '', galat = q.get('galat') || '';
  if (pesan || galat) history.replaceState(null, '', location.pathname + location.hash);
  modeMasuk(tokenReset() ? 'reset' : 'masuk', tr(pesan), tr(galat));
  return !!tokenReset();
}
