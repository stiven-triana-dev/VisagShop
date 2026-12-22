'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'visag-security-'));
delete process.env.DATABASE_URL;
delete process.env.MP_ACCESS_TOKEN;
process.env.NODE_ENV = 'test';
process.env.VISAG_DATA_DIR = tmp;
process.env.ADMIN_USERNAME = 'admin_prueba';
process.env.ADMIN_PASSWORD = 'clave-admin-prueba';
process.env.RENDER = 'true';

let server, base;
let visitor = 0;
const newVisitor = () => `203.0.113.${++visitor}`;
const basic = (password) => 'Basic ' + Buffer.from(`admin_prueba:${password}`).toString('base64');
const PASSWORD = 'Segura123!';
let edge = 0;
async function call(url, { method = 'GET', body, headers = {}, ip = newVisitor(), cookie, raw } = {}) {
  const res = await fetch(base + url, {
    method,
    redirect: 'manual',
    headers: {
      Origin: base,
      'CF-Connecting-IP': ip,
      'X-Forwarded-For': `${ip}, 172.70.0.${(edge++ % 250) + 1}`,
      ...(body || raw ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
    },
    body: raw ?? (body ? JSON.stringify(body) : undefined),
  });
  const text = await res.text();
  let json = {};
  try {
    json = JSON.parse(text);
  } catch {
    json = {};
  }
  return { status: res.status, text, json, cookie: res.headers.get('set-cookie')?.split(';')[0], res };
}
async function repeat(times, run) {
  const statuses = [];
  for (let i = 0; i < times; i++) statuses.push((await run(i)).status);
  return statuses;
}
async function account(name) {
  const email = `${name}@example.test`;
  const r = await call('/api/account/register', {
    method: 'POST',
    body: { firstName: 'Cliente', lastName: 'Prueba', email, password: PASSWORD, confirm: PASSWORD },
  });
  assert.equal(r.status, 201, r.text);
  return { email, cookie: r.cookie, id: r.json.user.id };
}
const order = (extra = {}) => ({
  nombre: 'Ana',
  apellidos: 'Ruiz',
  celular: '300 123 4567',
  departamento: 'Santander',
  ciudad: 'Lebrija',
  direccion: 'Calle 12 #12-57',
  'medio-pago': 'nequi',
  facturacion: 'misma',
  items: [{ id: 'p042', talla: '28-8', cant: 1 }],
  ...extra,
});

before(async () => {
  const { app } = require('../app');
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await new Promise((resolve) => server.close(resolve));
  delete process.env.RENDER;
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('el límite de inicio de sesión cuenta por visitante aunque Cloudflare cambie de servidor', async () => {
  const ip = newVisitor();
  const login = (from) =>
    call('/api/account/login', {
      method: 'POST',
      ip: from,
      body: { email: 'nadie@example.test', password: 'Falsa123!' },
    });
  const statuses = await repeat(13, () => login(ip));
  assert.deepEqual(statuses, [...Array(12).fill(401), 429]);
  assert.equal((await login(newVisitor())).status, 401, 'otro visitante no queda bloqueado');
});

test('cambiar de dirección dentro de la misma red IPv6 no salta el límite', async () => {
  const statuses = await repeat(13, (i) =>
    call('/api/account/login', {
      method: 'POST',
      ip: `2001:db8:1:2::${(i + 1).toString(16)}`,
      body: { email: 'nadie@example.test', password: 'Falsa123!' },
    }),
  );
  assert.equal(statuses.at(-1), 429);
});

test('fuera de Render no se cree en el encabezado de Cloudflare', async () => {
  delete process.env.RENDER;
  try {
    const statuses = await repeat(13, (i) =>
      call('/api/account/login', {
        method: 'POST',
        ip: `198.51.100.${i + 1}`,
        headers: { 'X-Forwarded-For': '192.0.2.77' },
        body: { email: 'nadie@example.test', password: 'Falsa123!' },
      }),
    );
    assert.equal(statuses.at(-1), 429);
  } finally {
    process.env.RENDER = 'true';
  }
});

test('la clave del panel tiene límite de intentos en todas las rutas que la piden', async () => {
  const ip = newVisitor();
  const routes = ['/products/create', '/products/p042/edit', '/admin/products', '/admin/backup.json'];
  const statuses = await repeat(21, (i) =>
    call(routes[i % routes.length], { ip, headers: { Authorization: basic(`intento-${i}`) } }),
  );
  assert.deepEqual(statuses, [...Array(20).fill(401), 429]);
  const right = { Authorization: basic('clave-admin-prueba') };
  assert.equal((await call('/admin/products', { ip, headers: right })).status, 429);
  assert.equal((await call('/admin/products', { headers: right })).status, 200, 'el dueño sigue entrando');
});

test('abrir el panel sin clave no gasta los intentos', async () => {
  const ip = newVisitor();
  const statuses = await repeat(25, () => call('/products/create', { ip }));
  assert.ok(statuses.every((status) => status === 401));
});

test('con una sesión abierta no se puede adivinar la contraseña actual sin límite', async () => {
  const { cookie } = await account('limite-clave');
  const statuses = await repeat(11, (i) =>
    call('/api/account/password', {
      method: 'PUT',
      ip: '203.0.113.240',
      cookie,
      body: { currentPassword: `Falsa${i}23!`, newPassword: 'Nueva123!', confirmPassword: 'Nueva123!' },
    }),
  );
  assert.deepEqual(statuses, [...Array(10).fill(400), 429]);
});

test('el perfil no sirve para averiguar sin límite qué correos tienen cuenta', async () => {
  const { cookie } = await account('limite-perfil');
  const statuses = await repeat(21, (i) =>
    call('/api/account/profile', {
      method: 'PUT',
      ip: '203.0.113.241',
      cookie,
      body: { firstName: 'Cliente', lastName: 'Prueba', email: `buscado${i}@example.test`, phone: '' },
    }),
  );
  assert.equal(statuses.at(-1), 429);
});

test('cambiar el correo pide la contraseña actual y no revela qué correos existen', async () => {
  const mia = await account('mia');
  const otra = await account('otra');
  const save = (body) =>
    call('/api/account/profile', {
      method: 'PUT',
      cookie: mia.cookie,
      body: { firstName: 'Mía', lastName: 'Prueba', phone: '', email: 'ladron@example.test', ...body },
    });
  for (const extra of [{}, { currentPassword: 'Falsa123!' }, { currentPassword: { length: 1 } }]) {
    const r = await save(extra);
    assert.equal(r.status, 400, r.text);
    assert.match(r.json.errors.currentPassword, /contraseña actual/);
  }
  const taken = await save({ email: otra.email });
  assert.match(taken.json.errors.currentPassword, /contraseña actual/);
  assert.equal(taken.json.errors.email, undefined);
  assert.equal((await call('/api/account/me', { cookie: mia.cookie })).json.user.email, mia.email);

  assert.equal((await save({ email: mia.email.toUpperCase(), phone: '3001234567' })).status, 200);
  const repeated = await save({ email: otra.email, currentPassword: PASSWORD });
  assert.equal(repeated.status, 409);
  assert.match(repeated.json.errors.email, /Ya existe/);
  const changed = await save({ email: 'mia.nueva@example.test', currentPassword: PASSWORD });
  assert.equal(changed.status, 200, changed.text);
  assert.equal(changed.json.user.email, 'mia.nueva@example.test');
});

test('una petición mal escrita responde 400 y no aparenta que la tienda está caída', async () => {
  assert.equal((await call('/api/orders', { method: 'POST', raw: '{"items":' })).status, 400);
  assert.equal((await call('/products/%E0%A4%A')).status, 400);
});

test('sin la clave no se abre ninguna ruta del panel', async () => {
  const routes = [
    ['GET', '/admin/products'],
    ['GET', '/admin/orders'],
    ['GET', '/admin/orders/1001'],
    ['GET', '/admin/orders/export.csv'],
    ['GET', '/admin/backup.json'],
    ['GET', '/admin/api/asistente/estado'],
    ['GET', '/ADMIN/backup.json'],
    ['GET', '/admin//backup.json'],
    ['PUT', '/admin/api/orders/1001'],
    ['DELETE', '/admin/api/products/p042'],
    ['POST', '/products'],
    ['PUT', '/products/p042'],
    ['DELETE', '/products/p042'],
  ];
  const { cookie } = await account('curioso');
  for (const [method, url] of routes) {
    const r = await call(url, { method, cookie, body: method === 'GET' ? undefined : {} });
    assert.equal(r.status, 401, `${method} ${url}`);
  }
});

test('un cliente solo ve sus pedidos y no puede asignarlos a otro', async () => {
  const ana = await account('ana');
  const luis = await account('luis');
  const r = await call('/api/orders', {
    method: 'POST',
    cookie: ana.cookie,
    body: order({ userId: luis.id, status: 'entregado', number: 1, subtotal: 1 }),
  });
  assert.equal(r.status, 201, r.text);
  assert.equal(r.json.subtotal, 130000);
  assert.match((await call('/profile', { cookie: ana.cookie })).text, new RegExp(r.json.code));
  assert.doesNotMatch((await call('/profile', { cookie: luis.cookie })).text, new RegExp(r.json.code));
});

test('nadie se vuelve administrador ni cambia de identidad con campos de más', async () => {
  const eva = await account('eva');
  const r = await call('/api/account/profile', {
    method: 'PUT',
    cookie: eva.cookie,
    body: {
      id: 'otro',
      category: 'admin',
      role: 'admin',
      password: 'x',
      firstName: 'Eva',
      lastName: 'Prueba',
      email: eva.email,
      phone: '',
    },
  });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.user.id, eva.id);
  assert.equal(r.json.user.category, 'customer');
  assert.equal(r.json.user.password, undefined);
});

test('una sesión cerrada, inventada o anterior al cambio de contraseña no sirve', async () => {
  const eli = await account('eli');
  const me = async (cookie) => (await call('/api/account/me', { cookie })).json.user;
  assert.equal((await me(eli.cookie)).email, eli.email);
  assert.equal(await me(`visag_session=${'a'.repeat(64)}`), null);
  const second = await call('/api/account/login', {
    method: 'POST',
    body: { email: eli.email, password: PASSWORD },
  });
  const changed = await call('/api/account/password', {
    method: 'PUT',
    cookie: second.cookie,
    body: { currentPassword: PASSWORD, newPassword: 'Nueva123!', confirmPassword: 'Nueva123!' },
  });
  assert.equal(changed.status, 200, changed.text);
  assert.equal(await me(eli.cookie), null);
  assert.equal(await me(second.cookie), null);
});

test('otra página no puede escribir en nombre del cliente', async () => {
  const { cookie } = await account('origen');
  for (const origin of ['https://malo.example', 'null', `${base}.malo.example`]) {
    const r = await call('/api/account/logout', {
      method: 'POST',
      cookie,
      headers: { Origin: origin },
      body: {},
    });
    assert.equal(r.status, 403, origin);
  }
});

test('las cantidades y prendas raras no llegan al pedido', async () => {
  const lines = [
    { id: 'p042', talla: '28-8', cant: -1 },
    { id: 'p042', talla: '28-8', cant: 0 },
    { id: 'p042', talla: '28-8', cant: 1.5 },
    { id: 'p042', talla: '28-8', cant: '2' },
    { id: 'p042', talla: '28-8', cant: 100 },
    { id: 'p042', talla: { $ne: '' }, cant: 1 },
    { id: '__proto__', cant: 1 },
    { id: ['p042'], cant: 1 },
    null,
  ];
  for (const line of lines) {
    const r = await call('/api/orders', { method: 'POST', body: order({ items: [line] }) });
    assert.equal(r.status, 400, JSON.stringify(line));
  }
});

test('el código escrito en un pedido se muestra como texto en el panel', async () => {
  const attack = '<img src=x onerror=alert(1)>';
  const r = await call('/api/orders', {
    method: 'POST',
    body: order({ nombre: attack, direccion: `"><script>alert(1)</script>`, complemento: attack }),
  });
  assert.equal(r.status, 201, r.text);
  const headers = { Authorization: basic('clave-admin-prueba') };
  for (const url of ['/admin/orders', `/admin/orders/${r.json.number}`]) {
    const page = await call(url, { headers });
    assert.equal(page.status, 200);
    assert.ok(!page.text.includes('<img src=x'), url);
    assert.ok(!page.text.includes('<script>alert'), url);
  }
});

test('una foto que esconde código o un SVG no se acepta', async () => {
  const data = (mime, text) => `data:${mime};base64,${Buffer.from(text).toString('base64')}`;
  for (const imageData of [
    data('image/svg+xml', '<svg onload="alert(1)"/>'),
    data('image/png', '<script>alert(1)</script>'),
    data('text/html', '<script>alert(1)</script>'),
  ]) {
    const r = await call('/api/account/register', {
      method: 'POST',
      body: {
        firstName: 'Foto',
        lastName: 'Falsa',
        email: 'foto@example.test',
        password: PASSWORD,
        confirm: PASSWORD,
        imageData,
      },
    });
    assert.equal(r.status, 400);
  }
});

test('los archivos privados del proyecto no se pueden descargar', async () => {
  for (const url of [
    '/.env',
    '/data/users.json',
    '/data/orders.json',
    '/package.json',
    '/..%2fdata%2fusers.json',
    '/img/..%2f..%2fapp.js',
    '/img/uploads/..%2f..%2fusers.json',
  ]) {
    const r = await call(url);
    assert.ok([400, 403, 404].includes(r.status), `${url} respondió ${r.status}`);
  }
});

test('después de entrar no se redirige a otra página', () => {
  const { cleanNext } = require('../controllers/accountController');
  for (const next of [
    'https://malo.example',
    '//malo.example',
    '/\\malo.example',
    'javascript:alert(1)',
    null,
  ])
    assert.equal(cleanNext(next), '/profile', String(next));
  assert.equal(cleanNext('/productCart'), '/productCart');
});
