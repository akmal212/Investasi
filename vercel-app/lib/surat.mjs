// Email lewat Gmail SMTP (App Password). MAIL_TEST_URL hanya untuk tes lokal.
import { cfg } from './env.mjs';

export const suratAktif = () => { const c = cfg(); return !!(c.mailUrl || (c.smtpUser && c.smtpPass)); };

export async function kirimSurat(to, subject, text) {
  const c = cfg();
  if (c.mailUrl) return fetch(c.mailUrl, { method: 'POST', body: JSON.stringify({ to, subject, text }) });
  const { default: nodemailer } = await import('nodemailer');
  const t = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: c.smtpUser, pass: c.smtpPass.replace(/\s/g, '') } });
  await t.sendMail({ from: `Investasi <${c.smtpUser}>`, to, subject, text });
}
