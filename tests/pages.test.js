'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'visag-pages-'));
delete process.env.DATABASE_URL;
process.env.NODE_ENV = 'test';
process.env.VISAG_DATA_DIR = tmp;

let server, base;
before(async () => {
  const { app } = require('../app');
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(tmp, { recursive: true, force: true });
});

const cards = (html) => (html.match(/class="product-card"/g) || []).length;

test('el listado muestra 24 productos por página y enlaces que conservan la búsqueda', async () => {
  const first = await (await fetch(`${base}/products`)).text();
  assert.equal(cards(first), 24);
  assert.match(first, /108 referencias · Página 1 de 5/);
  assert.match(first, /href="\/products\?page=2" rel="next"/);

  const last = await (await fetch(`${base}/products?page=5`)).text();
  assert.equal(cards(last), 108 - 4 * 24);
  assert.match(last, /aria-current="page">5</);

  const outOfRange = await (await fetch(`${base}/products?page=99`)).text();
  assert.match(outOfRange, /Página 5 de 5/, 'una página que no existe muestra la última');

  const gorras = await (await fetch(`${base}/products?categoria=Gorras&page=2`)).text();
  assert.match(gorras, /41 resultados en Gorras · Página 2 de 2/);
  assert.match(gorras, /href="\/products\?categoria=Gorras" rel="prev"/);

  const nike = await (await fetch(`${base}/products?q=nike`)).text();
  assert.equal(cards(nike), 6);
  assert.doesNotMatch(nike, /class="pagination"/, 'sin paginación cuando cabe en una página');
});

test('CSS y JS con versión se guardan en caché; las fotos, 7 días', async () => {
  const home = await (await fetch(base + '/')).text();
  const css = /href="(\/css\/style\.css\?v=[a-f0-9]{10})"/.exec(home)?.[1];
  assert.ok(css, 'los estilos llevan versión');
  assert.match((await fetch(base + css)).headers.get('cache-control'), /max-age=31536000, immutable/);
  assert.match(
    (await fetch(base + '/css/style.css')).headers.get('cache-control'),
    /max-age=3600/,
    'sin versión, caché corta',
  );
  assert.match((await fetch(base + '/img/p042.jpg')).headers.get('cache-control'), /max-age=604800/);
});

test('la ficha de producto trae vista previa con su foto y precio', async () => {
  const html = await (await fetch(`${base}/products/p042`)).text();
  assert.match(html, new RegExp(`<meta property="og:image" content="${base}/img/p042\\.jpg">`));
  assert.match(html, /<meta property="og:type" content="product">/);
  assert.match(html, /<meta name="description" content="\$\s?130\.000 · Tallas: 24-4, 26-6/);
  assert.match(html, /<link rel="canonical" href="[^"]+\/products\/p042">/);
});

test('cada foto del catálogo tiene su versión WebP y las tarjetas la ofrecen', async () => {
  const img = path.join(__dirname, '..', 'public', 'img');
  const faltan = fs
    .readdirSync(img)
    .filter((f) => /^p\d{3}\.jpg$/.test(f))
    .flatMap((f) => [f.replace('.jpg', '.webp'), f.replace('.jpg', '-360.webp')])
    .filter((f) => !fs.existsSync(path.join(img, 'w', f)));
  assert.deepEqual(faltan, [], 'Ejecuta scripts/webpPhotos.sh');
  const html = await (await fetch(`${base}/products`)).text();
  assert.match(html, /srcset="\/img\/w\/p\d{3}-360\.webp 360w, \/img\/w\/p\d{3}\.webp 540w"/);
});

test('los zapatos se venden en tallas 37 a 43 y abren la guía de tallas', async () => {
  const zapatos = (await (await fetch(`${base}/api/products`)).json()).filter(
    (p) => p.categoria === 'Zapatos',
  );
  assert.ok(zapatos.length > 0);
  for (const p of zapatos) assert.deepEqual(p.tallas, ['37', '38', '39', '40', '41', '42', '43'], p.id);
  const zapato = await (await fetch(`${base}/products/${zapatos[0].id}`)).text();
  assert.match(
    zapato,
    /<a class="size-guide-link" href="\/guia-de-tallas" aria-haspopup="dialog" data-size-guide>/,
  );
  assert.match(zapato, /<dialog class="size-dialog" id="guia-tallas" aria-labelledby="guia-titulo">/);
  assert.match(zapato, /href="\/css\/guia-tallas\.css/);
  const jean = await (await fetch(`${base}/products/p042`)).text();
  assert.doesNotMatch(jean, /size-guide-link|size-dialog|guia-tallas\.css/);
});

test('la guía de tallas explica cómo medir el pie y trae la tabla de 37 a 43 en centímetros', async () => {
  const res = await fetch(`${base}/guia-de-tallas`);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /<h1>Guía de <i>tallas\.<\/i><\/h1>/);
  assert.match(html, /<h2 id="guia-titulo">Encuentra tu talla <i>ideal\.<\/i><\/h2>/);
  assert.equal((html.match(/<svg [^>]*role="img"/g) || []).length, 2);
  assert.match(html, /class="guide-card-brand">\s*<img src="\/img\/logo-visagshop\.png"/);
  assert.equal((html.match(/<ol class="guide-card-steps">/g) || []).length, 1);
  const filas = [...html.matchAll(/<th scope="row">(\d+)<\/th><td>([\d,]+) cm<\/td>/g)].map(
    (m) => `${m[1]}=${m[2]}`,
  );
  assert.deepEqual(filas, ['37=24,1', '38=24,9', '39=25,4', '40=26,4', '41=27,2', '42=27,9', '43=28,7']);
  assert.match(html, /<strong>Recomendamos<\/strong> pedir la talla que usas normalmente\./);
  const inicio = await (await fetch(`${base}/`)).text();
  assert.match(inicio, /<a href="\/guia-de-tallas">Guía de tallas<\/a>/);
  assert.match(await (await fetch(`${base}/sitemap.xml`)).text(), /\/guia-de-tallas<\/loc>/);
});
