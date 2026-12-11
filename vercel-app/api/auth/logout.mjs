import { wrap, json, readJson } from '../../lib/http.mjs';
import { buatCookie } from '../../lib/auth.mjs';

export const POST = wrap(async (req) => {
  await readJson(req, 256);
  return json(200, { ok: true }, { 'set-cookie': buatCookie(req, 'sesi', '', 0) });
});
