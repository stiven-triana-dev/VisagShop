'use strict';
const crypto = require('node:crypto');

const apiUrl = () => (process.env.MP_API_URL || 'https://api.mercadopago.com').replace(/\/+$/, '');
const enabled = () => Boolean(process.env.MP_ACCESS_TOKEN);

async function api(path, { method = 'GET', body, idempotencyKey } = {}) {
  const response = await fetch(apiUrl() + path, {
    method,
    headers: {
      authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`,
      accept: 'application/json',
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(idempotencyKey ? { 'x-idempotency-key': idempotencyKey } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Mercado Pago respondió ${response.status} en ${method} ${path}`);
  return response.json();
}

function preferenceFor(order, base) {
  return {
    items: order.items.map((item) => ({
      id: item.productId || `linea-${item.position}`,
      title: `${item.name}${item.size ? ` · Talla ${item.size}` : ''}`.slice(0, 250),
      quantity: item.quantity,
      unit_price: item.unitPrice,
      currency_id: 'COP',
    })),
    external_reference: order.id,
    back_urls: {
      success: `${base}/pago/resultado`,
      pending: `${base}/pago/resultado`,
      failure: `${base}/pago/resultado`,
    },
    auto_return: 'approved',
    notification_url: `${base}/api/pagos/mercadopago`,
    statement_descriptor: 'VISAGSHOP',
  };
}

async function createPreference(order, base) {
  const preference = await api('/checkout/preferences', {
    method: 'POST',
    body: preferenceFor(order, base),
    idempotencyKey: order.id,
  });
  if (typeof preference.init_point !== 'string' || !/^https:\/\//.test(preference.init_point))
    throw new Error('Mercado Pago no devolvió el enlace de pago.');
  return preference.init_point;
}

function getPayment(id) {
  if (!/^\d{1,20}$/.test(String(id))) throw new Error('Número de pago inválido.');
  return api(`/v1/payments/${id}`);
}

function validSignature({ signature, requestId, dataId }) {
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret || typeof signature !== 'string') return false;
  const parts = Object.fromEntries(
    signature.split(',').map((part) => part.split('=').map((value) => value.trim())),
  );
  if (!/^\d+$/.test(parts.ts || '') || !/^[0-9a-f]{64}$/.test(parts.v1 || '')) return false;
  const id = /^[0-9a-zA-Z]+$/.test(dataId || '') ? dataId.toLowerCase() : dataId;
  const manifest = [
    id ? `id:${id};` : '',
    requestId ? `request-id:${requestId};` : '',
    `ts:${parts.ts};`,
  ].join('');
  const expected = crypto.createHmac('sha256', secret).update(manifest).digest();
  return crypto.timingSafeEqual(expected, Buffer.from(parts.v1, 'hex'));
}

module.exports = { enabled, createPreference, preferenceFor, getPayment, validSignature };
