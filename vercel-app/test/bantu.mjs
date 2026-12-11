// Klien kecil dengan cookie untuk tes lewat HTTP.
export function klien(app) {
  const jar = {};
  async function req(p, { body, headers = {} } = {}) {
    const r = await fetch(app.url + p, {
      method: body ? 'POST' : 'GET', redirect: 'manual',
      headers: { cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    for (const c of r.headers.getSetCookie()) { const [k, v] = c.split(';')[0].split('='); jar[k] = v; }
    const text = await r.text();
    let j = {}; try { j = JSON.parse(text); } catch { }
    return { status: r.status, location: r.headers.get('location'), j };
  }
  // Ikuti pengalihan Google sampai kembali ke aplikasi.
  async function loginGoogle(email) {
    app.mock.state.email = email;
    let r = await req('/api/auth/login');
    while (r.location?.startsWith(app.mock.url)) {
      const u = new URL((await fetch(r.location, { redirect: 'manual' })).headers.get('location'));
      r = await req(u.pathname + u.search);
    }
    return r;
  }
  return { req, loginGoogle };
}

export const bukuBernama = (mock, nama) => [...mock.files].filter(([, f]) => f.name === nama).map(([id]) => mock.sheets.get(id));
