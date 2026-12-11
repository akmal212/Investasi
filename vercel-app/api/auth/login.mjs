import crypto from 'node:crypto';
import { wrap, originOf, redirect } from '../../lib/http.mjs';
import { missingEnv } from '../../lib/env.mjs';
import { sign, buatCookie } from '../../lib/auth.mjs';
import { loginUrl } from '../../lib/google.mjs';

export const GET = wrap(async (req) => {
  const miss = missingEnv();
  if (miss.length) return redirect('/?galat=' + encodeURIComponent('Setelan server belum lengkap: ' + miss.join(', ')));
  const state = sign({ p: 'oauth', n: crypto.randomBytes(8).toString('hex') }, 600);
  return redirect(loginUrl(originOf(req) + '/api/auth/callback', state), [buatCookie(req, 'oauth', state, 600)]);
});
