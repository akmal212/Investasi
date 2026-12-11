// Server lokal: public/ + semua fungsi api/.
//   npm run dev        → Google & sumber harga tiruan
//   npm run dev:asli   → Google & sumber asli, setelan dari .env.local
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { startMock, envMock } from './mock.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

export async function startDev({ port = 8888, asli = false, storeDir = path.join(root, '.localdb') } = {}) {
  let mock = null;
  if (asli) {
    process.loadEnvFile(path.join(root, '.env.local'));
  } else {
    fs.rmSync(storeDir, { recursive: true, force: true });   // sheet tiruan hilang saat restart
    mock = await startMock(0);
    Object.assign(process.env, envMock(mock.url));
  }
  process.env.LOCAL_STORE_DIR = storeDir;

  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://localhost');
    if (u.pathname.startsWith('/api/')) {
      let file = path.join(root, u.pathname + '.mjs');
      if (u.pathname.startsWith('/api/auth/')) file = path.join(root, 'api/auth/[aksi].mjs');   // rute dinamis Vercel
      if (!/^\/api\/[\w/-]+$/.test(u.pathname) || !fs.existsSync(file)) { res.writeHead(404); return res.end('404'); }
      const handler = (await import(pathToFileURL(file).href))[req.method];
      if (!handler) { res.writeHead(405); return res.end('405'); }
      const chunks = []; for await (const c of req) chunks.push(c);
      const r = await handler(new Request('http://' + req.headers.host + req.url, {
        method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined,
      }));
      const headers = Object.fromEntries(r.headers);
      const cookies = r.headers.getSetCookie();
      if (cookies.length) headers['set-cookie'] = cookies;
      res.writeHead(r.status, headers);
      return res.end(Buffer.from(await r.arrayBuffer()));
    }
    const p = path.join(root, 'public', u.pathname === '/' ? 'index.html' : u.pathname);
    if (!p.startsWith(path.join(root, 'public') + path.sep) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' });
    fs.createReadStream(p).pipe(res);
  });
  await new Promise((r) => server.listen(port, r));
  const url = 'http://localhost:' + server.address().port;
  return { url, mock, close() { server.close(); mock?.close(); } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const d = await startDev({ asli: process.argv.includes('--asli') });
  console.log('Buka ' + d.url);
}
