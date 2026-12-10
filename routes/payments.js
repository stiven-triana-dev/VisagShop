'use strict';
const express = require('express');
const controller = require('../controllers/paymentController');
const limitRequests = require('../middleware/limitRequests');
const wrap = require('../middleware/asyncHandler');

const router = express.Router();
router.post(
  '/api/pagos/mercadopago',
  limitRequests({ max: 120, windowMs: 60 * 1000, namespace: 'mercadopago' }),
  wrap(controller.webhook),
);
router.get('/pago/resultado', wrap(controller.result));
module.exports = router;
