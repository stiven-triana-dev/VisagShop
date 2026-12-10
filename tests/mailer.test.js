'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { withVerifiedSsl } = require('../database/connectionUrl');

let brevo;
let reply = { status: 200, body: { email: 'tienda@visag.test' } };
const seen = [];

before(async () => {
  brevo = http.createServer((req, res) => {
    seen.push({ method: req.method, url: req.url, key: req.headers['api-key'] });
    res.writeHead(reply.status, { 'content-type': 'application/json' }).end(JSON.stringify(reply.body));
  });
  await new Promise((resolve) => brevo.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${brevo.address().port}`;
  process.env.BREVO_API_KEY = 'llave-de-prueba';
  process.env.MAIL_FROM = 'tienda@visag.test';
  process.env.BREVO_API_URL = `${base}/v3/smtp/email`;
  process.env.BREVO_CHECK_URL = `${base}/v3/smtp/templates?limit=1`;
});
after(() => new Promise((resolve) => brevo.close(resolve)));

function capture(method) {
  const lines = [];
  const original = console[method];
  console[method] = (line) => lines.push(line);
  return { lines, restore: () => (console[method] = original) };
}

test('revisar la llave lista una plantilla transaccional sin enviar correos', async () => {
  const mailer = require('../services/mailer');
  reply = { status: 200, body: { email: 'tienda@visag.test' } };
  const info = capture('info');
  try {
    assert.equal(await mailer.checkKey(), true);
  } finally {
    info.restore();
  }
  const last = seen.at(-1);
  assert.deepEqual(last, { method: 'GET', url: '/v3/smtp/templates?limit=1', key: 'llave-de-prueba' });
  assert.ok(info.lines.some((line) => /llave de correo está activa/.test(line)));
});

test('si la llave ya no sirve, el registro dice el motivo sin mostrar la llave', async () => {
  const mailer = require('../services/mailer');
  reply = {
    status: 403,
    body: { code: 'permission_denied', message: 'api key is not authorized for resource "account"' },
  };
  const error = capture('error');
  try {
    assert.equal(await mailer.checkKey(), false);
  } finally {
    error.restore();
  }
  assert.ok(
    error.lines.some((line) =>
      /Brevo respondió 403 \(permission_denied: api key is not authorized for resource "account"\)/.test(
        line,
      ),
    ),
  );
  assert.ok(error.lines.every((line) => !line.includes('llave-de-prueba')));
});

test('un envío rechazado lleva el código y el motivo de Brevo', async () => {
  const mailer = require('../services/mailer');
  reply = { status: 403, body: { code: 'permission_denied', message: 'Your account is under review' } };
  await assert.rejects(
    mailer.sendPasswordReset({ to: 'ana@visag.test', name: 'Ana', link: 'https://x.test/r', minutes: 30 }),
    { message: 'Brevo respondió 403 (permission_denied: Your account is under review)' },
  );
  reply = { status: 500, body: 'sin json' };
  await assert.rejects(
    mailer.sendPasswordReset({ to: 'ana@visag.test', name: 'Ana', link: 'https://x.test/r', minutes: 30 }),
    { message: 'Brevo respondió 500' },
  );
});

test('sin llave no se revisa nada ni se programa la revisión diaria', async () => {
  const mailer = require('../services/mailer');
  const key = process.env.BREVO_API_KEY;
  delete process.env.BREVO_API_KEY;
  const before = seen.length;
  try {
    assert.equal(await mailer.checkKey(), null);
    assert.equal(mailer.keepKeyAlive(), null);
  } finally {
    process.env.BREVO_API_KEY = key;
  }
  assert.equal(seen.length, before);
});

test('la revisión diaria arranca de una vez y no impide que el proceso termine', async () => {
  const mailer = require('../services/mailer');
  reply = { status: 200, body: {} };
  const info = capture('info');
  const before = seen.length;
  const timer = mailer.keepKeyAlive(60_000);
  try {
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.equal(seen.length, before + 1);
    assert.equal(timer.hasRef(), false);
  } finally {
    clearInterval(timer);
    info.restore();
  }
});

test('las conexiones a PostgreSQL piden verificar el certificado', () => {
  const neon = 'postgresql://u:p@ep-x.neon.tech/db';
  assert.equal(withVerifiedSsl(`${neon}?sslmode=require`), `${neon}?sslmode=verify-full`);
  assert.equal(
    withVerifiedSsl(`${neon}?sslmode=require&channel_binding=require`),
    `${neon}?sslmode=verify-full&channel_binding=require`,
  );
  assert.equal(
    withVerifiedSsl(`${neon}?channel_binding=require&sslmode=prefer`),
    `${neon}?channel_binding=require&sslmode=verify-full`,
  );
  assert.equal(withVerifiedSsl(`${neon}?sslmode=verify-full`), `${neon}?sslmode=verify-full`);
  assert.equal(
    withVerifiedSsl('postgresql://visag:x@127.0.0.1:5432/postgres'),
    'postgresql://visag:x@127.0.0.1:5432/postgres',
  );
  assert.equal(withVerifiedSsl(`${neon}?sslmode=disable`), `${neon}?sslmode=disable`);
});
