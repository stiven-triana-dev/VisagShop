'use strict';
const publicUrl = require('./publicUrl');
const escape = (text) =>
  String(text).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

function configured() {
  return Boolean(process.env.BREVO_API_KEY && process.env.MAIL_FROM);
}

function resetMessage(name, link, minutes) {
  const text = [
    `Hola, ${name}:`,
    '',
    'Recibimos una solicitud para cambiar la contraseña de tu cuenta en VisagShop.',
    `Abre este enlace para elegir una nueva. Sirve una sola vez y vence en ${minutes} minutos:`,
    link,
    '',
    'Si no la pediste, ignora este correo: tu contraseña no cambia.',
  ].join('\n');
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111;max-width:520px">
<p>Hola, ${escape(name)}:</p>
<p>Recibimos una solicitud para cambiar la contraseña de tu cuenta en <strong>VisagShop</strong>.</p>
<p><a href="${escape(link)}" style="display:inline-block;background:#111;color:#fff;padding:12px 20px;text-decoration:none;font-weight:bold">ELEGIR CONTRASEÑA NUEVA</a></p>
<p>El enlace sirve una sola vez y vence en ${minutes} minutos.</p>
<p style="color:#555">Si no la pediste, ignora este correo: tu contraseña no cambia.</p>
</div>`;
  return { text, html };
}

async function sendPasswordReset({ to, name, link, minutes }) {
  if (!configured()) {
    if (process.env.NODE_ENV === 'production')
      console.error('Correo sin configurar: define BREVO_API_KEY y MAIL_FROM para enviar la recuperación.');
    else console.info(`Correo sin configurar. Enlace de recuperación para ${to}: ${link}`);
    return false;
  }
  const { text, html } = resetMessage(name, link, minutes);
  const response = await fetch(process.env.BREVO_API_URL || 'https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': process.env.BREVO_API_KEY,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: 'VisagShop', email: process.env.MAIL_FROM },
      to: [{ email: to, name }],
      subject: 'Recupera tu contraseña de VisagShop',
      textContent: text,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(await brevoFailure(response));
  return true;
}

async function brevoFailure(response) {
  let reason = '';
  try {
    const body = await response.json();
    reason = [body.code, body.message].filter(Boolean).join(': ');
  } catch {
    reason = '';
  }
  reason = reason.replace(/\s+/g, ' ').slice(0, 200);
  return `Brevo respondió ${response.status}${reason ? ` (${reason})` : ''}`;
}

async function checkKey() {
  if (!configured()) return null;
  try {
    const response = await fetch(
      process.env.BREVO_CHECK_URL || 'https://api.brevo.com/v3/smtp/templates?limit=1',
      {
        headers: { 'api-key': process.env.BREVO_API_KEY, accept: 'application/json' },
        signal: AbortSignal.timeout(10000),
      },
    );
    if (response.ok) {
      console.info('Brevo: la llave de correo está activa.');
      return true;
    }
    console.error(`Brevo: la llave de correo no funciona. ${await brevoFailure(response)}`);
    return false;
  } catch (error) {
    console.error(`Brevo: no se pudo revisar la llave de correo (${error.message}).`);
    return false;
  }
}

function keepKeyAlive(every = 24 * 60 * 60 * 1000) {
  if (!configured()) return null;
  checkKey();
  const timer = setInterval(checkKey, every);
  timer.unref();
  return timer;
}

module.exports = { configured, publicUrl, sendPasswordReset, resetMessage, checkKey, keepKeyAlive };
