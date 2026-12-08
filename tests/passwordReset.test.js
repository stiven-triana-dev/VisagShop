'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'visag-reset-'));
delete process.env.DATABASE_URL;
process.env.NODE_ENV = 'test';
process.env.VISAG_DATA_DIR = tmp;
process.env.BREVO_API_KEY = 'llave-de-prueba';
process.env.MAIL_FROM = 'tienda@visag.test';
process.env.PUBLIC_URL = 'https://tienda.visag.test/';

const mails = [];
let waiting = [];
let server, brevo, base;
let ip = 0;
const nextIp = () => `10.9.${Math.floor(++ip / 250)}.${(ip % 250) + 1}`;

before(async () => {
  brevo = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      mails.push({ key: req.headers['api-key'], body: JSON.parse(raw) });
      res.writeHead(201, { 'content-type': 'application/json' }).end('{"messageId":"x"}');
      waiting.forEach((resolve) => resolve());
      waiting = [];
    });
  });
  await new Promise((resolve) => brevo.listen(0, '127.0.0.1', resolve));
  process.env.BREVO_API_URL = `http://127.0.0.1:${brevo.address().port}/v3/smtp/email`;
  const { app } = require('../app');
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await new Promise((resolve) => brevo.close(resolve));
  fs.rmSync(tmp, { recursive: true, force: true });
});

async function post(url, body, { cookie, from = nextIp() } = {}) {
  const res = await fetch(base + url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: base,
      'X-Forwarded-For': from,
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify(body),
  });
  return { status: res.status, data: await res.json(), cookie: res.headers.get('set-cookie') };
}
const mailCount = async (count) => {
  const limit = Date.now() + 3000;
  while (mails.length < count && Date.now() < limit)
    await Promise.race([
      new Promise((resolve) => waiting.push(resolve)),
      new Promise((r) => setTimeout(r, 200)),
    ]);
  return mails.length;
};
const tokenOf = (mail) => /\/reset-password#([0-9a-f]{64})/.exec(mail.body.textContent)[1];
const resetsFile = () => path.join(tmp, 'password-resets.json');
const editResets = (change) =>
  fs.writeFileSync(
    resetsFile(),
    JSON.stringify(JSON.parse(fs.readFileSync(resetsFile(), 'utf8')).map(change)),
  );
const forget = (email) => post('/api/account/forgot-password', { email });
const reset = (token, password = 'Nueva#Clave2') =>
  post('/api/account/reset-password', { token, password, confirm: password });

let n = 0;
async function newAccount() {
  const email = `cliente${++n}@visag.test`;
  const made = await post('/api/account/register', {
    firstName: 'Lucía',
    lastName: 'Prueba',
    email,
    password: 'Vieja#Clave1',
    confirm: 'Vieja#Clave1',
  });
  assert.equal(made.status, 201);
  return { email, cookie: made.cookie.split(';')[0] };
}
async function askLink(email) {
  const before = mails.length;
  const r = await forget(email);
  assert.equal(r.status, 200);
  assert.equal(await mailCount(before + 1), before + 1, 'llegó el correo');
  return mails.at(-1);
}

test('pedir el enlace envía un correo por la API de Brevo y solo guarda la huella', async () => {
  const { email } = await newAccount();
  const mail = await askLink(email.toUpperCase());

  assert.equal(mail.key, 'llave-de-prueba');
  assert.deepEqual(mail.body.sender, { name: 'VisagShop', email: 'tienda@visag.test' });
  assert.deepEqual(mail.body.to, [{ email, name: 'Lucía' }]);
  assert.match(mail.body.subject, /Recupera tu contraseña/);
  const token = tokenOf(mail);
  assert.match(
    mail.body.htmlContent,
    new RegExp(`href="https://tienda\\.visag\\.test/reset-password#${token}"`),
  );
  assert.match(mail.body.textContent, /vence en 30 minutos/);
  const saved = fs.readFileSync(resetsFile(), 'utf8');
  assert.doesNotMatch(saved, new RegExp(token), 'el enlace no se guarda tal cual');
  assert.match(saved, new RegExp(crypto.createHash('sha256').update(token).digest('hex')));
});

test('la respuesta es igual exista o no el correo, y al desconocido no se le escribe', async () => {
  const { email } = await newAccount();
  const before = mails.length;
  const unknown = await forget('nadie@visag.test');
  const known = await forget(email);

  assert.deepEqual(unknown, known);
  assert.match(known.data.message, /Si el correo está registrado/);
  await mailCount(before + 1);
  await new Promise((r) => setTimeout(r, 150));
  assert.deepEqual(
    mails.slice(before).map((m) => m.body.to[0].email),
    [email],
  );
});

test('el enlace cambia la contraseña, cierra todas las sesiones y sirve una sola vez', async () => {
  const { email, cookie } = await newAccount();
  const other = (await post('/api/account/login', { email, password: 'Vieja#Clave1' })).cookie.split(';')[0];
  const token = tokenOf(await askLink(email));

  const done = await reset(token);
  assert.equal(done.status, 200);
  assert.equal(done.data.redirect, '/login');

  for (const c of [cookie, other]) {
    const me = await (await fetch(`${base}/api/account/me`, { headers: { Cookie: c } })).json();
    assert.equal(me.user, null, 'la sesión quedó cerrada');
  }
  assert.equal((await post('/api/account/login', { email, password: 'Vieja#Clave1' })).status, 401);
  assert.equal((await post('/api/account/login', { email, password: 'Nueva#Clave2' })).status, 200);

  const again = await reset(token, 'Otra#Clave3');
  assert.equal(again.status, 400);
  assert.match(again.data.error, /no es válido o ya venció/);
  assert.equal((await post('/api/account/login', { email, password: 'Nueva#Clave2' })).status, 200);
});

test('un enlace vencido o inventado no sirve', async () => {
  const { email } = await newAccount();
  const token = tokenOf(await askLink(email));
  editResets((r) => ({ ...r, expiresAt: Date.now() - 1000 }));

  assert.equal((await reset(token)).status, 400);
  assert.equal((await reset(crypto.randomBytes(32).toString('hex'))).status, 400);
  assert.equal((await post('/api/account/login', { email, password: 'Vieja#Clave1' })).status, 200);
});

test('pedir otro enlace anula el anterior, pero no antes de 2 minutos', async () => {
  const { email } = await newAccount();
  const first = tokenOf(await askLink(email));
  const before = mails.length;
  await forget(email);
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(mails.length, before, 'no se envía otro correo tan seguido');

  editResets((r) => ({ ...r, createdAt: r.createdAt - 3 * 60 * 1000 }));
  const second = tokenOf(await askLink(email));
  assert.notEqual(first, second);
  assert.equal((await reset(first)).status, 400, 'el primero quedó anulado');
  assert.equal((await reset(second)).status, 200);
});

test('valida la contraseña nueva y el formato del enlace en español', async () => {
  const weak = await post('/api/account/reset-password', {
    token: 'a'.repeat(64),
    password: 'corta',
    confirm: 'corta',
  });
  assert.equal(weak.status, 400);
  assert.match(weak.data.errors.password, /al menos 8 caracteres/);

  const distinct = await post('/api/account/reset-password', {
    token: 'a'.repeat(64),
    password: 'Nueva#Clave2',
    confirm: 'Nueva#Clave3',
  });
  assert.equal(distinct.data.errors.confirm, 'Las contraseñas no coinciden.');

  const bad = await post('/api/account/reset-password', {
    token: '<script>',
    password: 'Nueva#Clave2',
    confirm: 'Nueva#Clave2',
  });
  assert.match(bad.data.errors.token, /no es válido/);
  assert.match((await forget('no-es-correo')).data.errors.email, /correo electrónico válido/);
});

test('bloquea el sexto pedido de enlace desde la misma conexión', async () => {
  const from = '10.200.0.1';
  for (let i = 0; i < 5; i++)
    assert.equal(
      (await post('/api/account/forgot-password', { email: 'x@visag.test' }, { from })).status,
      200,
    );
  assert.equal((await post('/api/account/forgot-password', { email: 'x@visag.test' }, { from })).status, 429);
});

test('con sesión iniciada no se puede pedir ni usar un enlace', async () => {
  const { email, cookie } = await newAccount();
  assert.equal((await post('/api/account/forgot-password', { email }, { cookie })).status, 409);
  const page = await fetch(`${base}/reset-password`, { headers: { Cookie: cookie }, redirect: 'manual' });
  assert.equal(page.status, 303);
});

test('las páginas de recuperar y de contraseña nueva están listas y fuera de los buscadores', async () => {
  const recover = await (await fetch(`${base}/recover`)).text();
  assert.match(recover, /te enviaremos un enlace/);
  assert.doesNotMatch(recover, /no está disponible/);
  const res = await fetch(`${base}/reset-password`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
  assert.match(await res.text(), /data-mode="reset"/);
  assert.match(await (await fetch(`${base}/robots.txt`)).text(), /Disallow: \/reset-password/);
});

test('sin llave de Brevo no se envía nada y la respuesta no cambia', async () => {
  const { email } = await newAccount();
  const key = process.env.BREVO_API_KEY;
  delete process.env.BREVO_API_KEY;
  const info = console.info;
  const logged = [];
  console.info = (line) => logged.push(line);
  try {
    const before = mails.length;
    const r = await forget(email);
    assert.equal(r.status, 200);
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.equal(mails.length, before);
    assert.ok(logged.some((line) => /Correo sin configurar/.test(line)));
  } finally {
    console.info = info;
    process.env.BREVO_API_KEY = key;
  }
});
