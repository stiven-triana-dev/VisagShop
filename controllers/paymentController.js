'use strict';
const orders = require('../models/activeOrders');
const mercadoPago = require('../services/mercadoPago');

async function webhook(req, res) {
  const dataId = String(req.query['data.id'] || req.body?.data?.id || '');
  const valid = mercadoPago.validSignature({
    signature: req.get('x-signature'),
    requestId: req.get('x-request-id'),
    dataId,
  });
  if (!valid) return res.status(401).json({ ok: false, error: 'Firma inválida.' });
  const type = req.query.type || req.body?.type;
  if (type !== 'payment' || !/^\d{1,20}$/.test(dataId)) return res.json({ ok: true, ignored: true });
  const payment = await mercadoPago.getPayment(dataId);
  const result = await orders.applyPayment(payment);
  if (result.ignored) console.warn('Pago de Mercado Pago ignorado:', result.ignored);
  return res.json({ ok: true });
}

async function result(req, res) {
  res.set('Cache-Control', 'no-store');
  res.set('Referrer-Policy', 'no-referrer');
  const reference = String(req.query.external_reference || '');
  const paymentId = String(req.query.payment_id || req.query.collection_id || '');
  let order = await orders.findById(reference);
  if (order && /^\d{1,20}$/.test(paymentId) && mercadoPago.enabled()) {
    try {
      const payment = await mercadoPago.getPayment(paymentId);
      if (payment.external_reference === order.id) order = (await orders.applyPayment(payment)).order;
    } catch (error) {
      console.error('Resultado del pago:', error.message);
    }
  }
  res.status(order ? 200 : 404).render('products/paymentResult', {
    pageTitle: order ? `Pago del pedido ${order.code} | VisagShop` : 'Pago no encontrado | VisagShop',
    order,
  });
}

module.exports = { webhook, result };
