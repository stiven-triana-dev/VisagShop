'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'visag-pagos-'));
delete process.env.DATABASE_URL;
process.env.NODE_ENV = 'test';
process.env.VISAG_DATA_DIR = tmp;
process.env.MP_ACCESS_TOKEN = 'TEST-token-de-prueba';
process.env.MP_WEBHOOK_SECRET = 'secreto-de-avisos-de-prueba';
process.env.PUBLIC_URL = 'https://tienda.visag.test';
process.env.ADMIN_USERNAME = 'admin_pagos';
process.env.ADMIN_PASSWORD = 'clave-admin-de-pagos';

const preferences = [];
const payments = new Map();
let failPreference = false;
let server, fake, base;
let ip = 0;
const nextIp = () => `10.8.${Math.floor(++ip / 250)}.${(ip % 250) + 1}`;

before(async () => {
  fake = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      const send = (status, body) =>
        res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
      if (req.method === 'POST' && req.url === '/checkout/preferences') {
        if (failPreference) return send(500, { message: 'falla' });
        preferences.push({ headers: req.headers, body: JSON.parse(raw) });
        const id = `pref-${preferences.length}`;
        return send(201, {
          id,
          init_point: `https://www.mercadopago.com.co/checkout/v1/redirect?pref_id=${id}`,
        });
      }
      const match = /^\/v1\/payments\/(\d+)$/.exec(req.url);
      if (req.method === 'GET' && match && payments.has(match[1])) return send(200, payments.get(match[1]));
      send(404, { message: 'not_found' });
    });
  });
  await new Promise((resolve) => fake.listen(0, '127.0.0.1', resolve));
  process.env.MP_API_URL = `http://127.0.0.1:${fake.address().port}`;
  const { app } = require('../app');
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await new Promise((resolve) => fake.close(resolve));
  fs.rmSync(tmp, { recursive: true, force: true });
});

const form = {
  nombre: 'Ana',
  apellidos: 'Prueba',
  celular: '3001234567',
  departamento: 'Santander',
  ciudad: 'Lebrija',
  direccion: 'Calle 1 #2-3',
};
async function order(items, payment = 'mercadopago') {
  const res = await fetch(`${base}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base, 'X-Forwarded-For': nextIp() },
    body: JSON.stringify({ ...form, 'medio-pago': payment, items }),
  });
  return { status: res.status, data: await res.json() };
}
const saved = () => JSON.parse(fs.readFileSync(path.join(tmp, 'orders.json'), 'utf8'));
const savedOrder = (number) => saved().find((o) => o.number === number);

let paymentNumber = 5000;
function payment(target, changes = {}) {
  const id = String(++paymentNumber);
  payments.set(id, {
    id: Number(id),
    status: 'approved',
    currency_id: 'COP',
    transaction_amount: target.subtotal,
    date_approved: '2026-12-07T20:00:00.000-05:00',
    external_reference: target.id,
    ...changes,
  });
  return id;
}
function signed(dataId, { secret = process.env.MP_WEBHOOK_SECRET, ts = String(Date.now()) } = {}) {
  const requestId = crypto.randomUUID();
  const v1 = crypto
    .createHmac('sha256', secret)
    .update(`id:${dataId};request-id:${requestId};ts:${ts};`)
    .digest('hex');
  return { 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': requestId };
}
async function notify(dataId, headers = signed(dataId), type = 'payment') {
  const res = await fetch(`${base}/api/pagos/mercadopago?data.id=${dataId}&type=${type}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': nextIp(), ...headers },
    body: JSON.stringify({ type, action: 'payment.updated', data: { id: dataId } }),
  });
  return res.status;
}
async function pendingOrder() {
  const r = await order([{ id: 'p042', talla: '28-8', cant: 2 }]);
  assert.equal(r.status, 201);
  return savedOrder(r.data.number);
}

test('el carrito ofrece pagar en línea solo cuando Mercado Pago está configurado', async () => {
  assert.match(await (await fetch(`${base}/productCart`)).text(), /value="mercadopago"/);
  const token = process.env.MP_ACCESS_TOKEN;
  delete process.env.MP_ACCESS_TOKEN;
  try {
    assert.doesNotMatch(await (await fetch(`${base}/productCart`)).text(), /value="mercadopago"/);
    const r = await order([{ id: 'p042', talla: '28-8', cant: 1 }]);
    assert.equal(r.status, 400);
    assert.match(r.data.errors['medio-pago'], /no está disponible/);
  } finally {
    process.env.MP_ACCESS_TOKEN = token;
  }
});

test('el pedido se cobra con los precios del servidor y lleva al enlace de Mercado Pago', async () => {
  const before = preferences.length;
  const r = await order([
    { id: 'p042', talla: '28-8', cant: 2, precio: 1 },
    { id: 'p001', talla: 'Ajustable', cant: 1 },
  ]);

  assert.equal(r.status, 201);
  assert.equal(r.data.subtotal, 2 * 130000 + 45000);
  assert.equal(
    r.data.paymentUrl,
    `https://www.mercadopago.com.co/checkout/v1/redirect?pref_id=pref-${before + 1}`,
  );
  const stored = savedOrder(r.data.number);
  assert.equal(stored.paymentStatus, 'pendiente');
  const { headers, body } = preferences.at(-1);
  assert.equal(headers.authorization, 'Bearer TEST-token-de-prueba');
  assert.equal(headers['x-idempotency-key'], stored.id);
  assert.deepEqual(
    body.items.map((i) => [i.id, i.quantity, i.unit_price, i.currency_id]),
    [
      ['p042', 2, 130000, 'COP'],
      ['p001', 1, 45000, 'COP'],
    ],
  );
  assert.equal(body.external_reference, stored.id);
  assert.deepEqual(body.back_urls, {
    success: 'https://tienda.visag.test/pago/resultado',
    pending: 'https://tienda.visag.test/pago/resultado',
    failure: 'https://tienda.visag.test/pago/resultado',
  });
  assert.equal(body.notification_url, 'https://tienda.visag.test/api/pagos/mercadopago');
  assert.equal(body.payer, undefined, 'no se envían los datos del cliente');
});

test('un pedido con prendas sin precio no se puede pagar en línea', async () => {
  const file = path.join(tmp, 'products.json');
  const original = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(
    file,
    JSON.stringify(JSON.parse(original).map((p) => (p.id === 'p001' ? { ...p, precio: null } : p))),
  );
  try {
    const count = saved().length;
    const calls = preferences.length;
    const r = await order([
      { id: 'p042', talla: '28-8', cant: 1 },
      { id: 'p001', talla: 'Ajustable', cant: 1 },
    ]);
    assert.equal(r.status, 400);
    assert.match(r.data.error, /sin precio publicado/);
    assert.equal(saved().length, count, 'no se guardó el pedido');
    assert.equal(preferences.length, calls);
    assert.equal((await order([{ id: 'p001', talla: 'Ajustable', cant: 1 }], 'contraentrega')).status, 201);
  } finally {
    fs.writeFileSync(file, original);
  }
});

test('si Mercado Pago falla, el pedido queda guardado y se ofrece WhatsApp', async () => {
  failPreference = true;
  try {
    const r = await order([{ id: 'p042', talla: '28-8', cant: 1 }]);
    assert.equal(r.status, 201);
    assert.equal(r.data.paymentUrl, undefined);
    assert.match(r.data.paymentError, /Guardamos tu pedido/);
    assert.equal(savedOrder(r.data.number).paymentStatus, 'pendiente');
  } finally {
    failPreference = false;
  }
});

test('un aviso con firma falsa o sin firma responde 401 y no cambia el pedido', async () => {
  const target = await pendingOrder();
  const id = payment(target);
  assert.equal(await notify(id, signed(id, { secret: 'otro-secreto' })), 401);
  assert.equal(await notify(id, {}), 401);
  assert.equal(await notify(id, signed(String(Number(id) + 1))), 401, 'la firma es de otro pago');
  assert.equal(savedOrder(target.number).paymentStatus, 'pendiente');
});

test('un aviso firmado consulta el pago y marca el pedido como pagado una sola vez', async () => {
  const target = await pendingOrder();
  const id = payment(target);

  assert.equal(await notify(id), 200);
  const paid = savedOrder(target.number);
  assert.deepEqual([paid.paymentStatus, paid.paymentId], ['aprobado', id]);
  assert.equal(paid.paidAt, '2026-12-08T01:00:00.000Z');
  assert.equal(await notify(id), 200);
  assert.deepEqual(savedOrder(target.number), paid, 'el aviso repetido no cambia nada');
  assert.equal(await notify('77', signed('77'), 'merchant_order'), 200);
});

test('no se aprueba un pago con otro valor, otra moneda o de otro pedido', async () => {
  const target = await pendingOrder();
  for (const changes of [
    { transaction_amount: target.subtotal - 1000 },
    { currency_id: 'USD' },
    { external_reference: crypto.randomUUID() },
  ])
    assert.equal(await notify(payment(target, changes)), 200);
  assert.equal(savedOrder(target.number).paymentStatus, 'pendiente');
});

test('un pedido pagado no vuelve atrás por otro intento, pero sí registra la devolución', async () => {
  const target = await pendingOrder();
  const approved = payment(target);
  await notify(approved);
  await notify(payment(target, { status: 'rejected', date_approved: null }));
  assert.equal(savedOrder(target.number).paymentStatus, 'aprobado');

  payments.set(approved, { ...payments.get(approved), status: 'refunded' });
  await notify(approved);
  assert.equal(savedOrder(target.number).paymentStatus, 'reembolsado');
});

test('la página de regreso consulta el pago y no cree en el estado escrito en la dirección', async () => {
  const target = await pendingOrder();
  const rejected = payment(target, { status: 'rejected', date_approved: null });

  const res = await fetch(
    `${base}/pago/resultado?collection_status=approved&status=approved&payment_id=${rejected}&external_reference=${target.id}`,
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const html = await res.text();
  assert.match(html, /EL PAGO NO <i>SE APROBÓ\.<\/i>/);
  assert.match(html, new RegExp(`PEDIDO VS-${target.number}`));
  assert.doesNotMatch(html, /Ana Prueba|3001234567|Calle 1 #2-3/, 'no muestra datos del cliente');
  assert.equal(savedOrder(target.number).paymentStatus, 'rechazado');

  const approved = payment(target);
  const paid = await (
    await fetch(`${base}/pago/resultado?payment_id=${approved}&external_reference=${target.id}`)
  ).text();
  assert.match(paid, /¡PAGO <i>RECIBIDO!<\/i>/);

  const foreign = await pendingOrder();
  const stranger = await (
    await fetch(`${base}/pago/resultado?payment_id=${approved}&external_reference=${foreign.id}`)
  ).text();
  assert.match(stranger, /ESPERANDO <i>EL PAGO\.<\/i>/);
  assert.equal(savedOrder(foreign.number).paymentStatus, 'pendiente');

  assert.equal((await fetch(`${base}/pago/resultado?external_reference=${crypto.randomUUID()}`)).status, 404);
  assert.match(await (await fetch(`${base}/robots.txt`)).text(), /Disallow: \/pago\//);
});

test('los pedidos que no son en línea quedan sin pago en línea', async () => {
  const r = await order([{ id: 'p042', talla: '28-8', cant: 1 }], 'nequi');
  assert.equal(r.status, 201);
  assert.equal(r.data.paymentUrl, undefined);
  const stored = savedOrder(r.data.number);
  assert.equal(stored.paymentStatus, 'sin_pago');
  assert.equal(await notify(payment(stored)), 200);
  assert.equal(savedOrder(r.data.number).paymentStatus, 'sin_pago');
});

test('el panel muestra el estado del pago de los pedidos en línea', async () => {
  const target = await pendingOrder();
  const id = payment(target);
  await notify(id);
  const auth = {
    Authorization: 'Basic ' + Buffer.from('admin_pagos:clave-admin-de-pagos').toString('base64'),
  };
  const list = await (await fetch(`${base}/admin/orders`, { headers: auth })).text();
  assert.match(list, /<span class="pay-status pay-status-aprobado">Pagado<\/span>/);
  const detail = await (await fetch(`${base}/admin/orders/${target.number}`, { headers: auth })).text();
  assert.match(
    detail,
    /Mercado Pago \(en línea\) · <span class="pay-status pay-status-aprobado">Pagado<\/span>/,
  );
  assert.match(detail, new RegExp(`pago N\\.º ${id}`));
});

test('el cliente ve el estado del pago en su perfil', async () => {
  const headers = { 'Content-Type': 'application/json', Origin: base, 'X-Forwarded-For': nextIp() };
  const made = await fetch(`${base}/api/account/register`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      firstName: 'Lucía',
      lastName: 'Pagos',
      email: 'lucia.pagos@visag.test',
      password: 'Clave#Pagos1',
      confirm: 'Clave#Pagos1',
    }),
  });
  const cookie = made.headers.get('set-cookie').split(';')[0];
  const r = await fetch(`${base}/api/orders`, {
    method: 'POST',
    headers: { ...headers, Cookie: cookie },
    body: JSON.stringify({
      ...form,
      'medio-pago': 'mercadopago',
      items: [{ id: 'p042', talla: '28-8', cant: 1 }],
    }),
  });
  const { number } = await r.json();
  const profile = await (await fetch(`${base}/profile`, { headers: { Cookie: cookie } })).text();
  assert.match(profile, new RegExp(`Pedido VS-${number}`));
  assert.match(profile, /<span class="pay-status pay-status-pendiente">Esperando el pago<\/span>/);
});
