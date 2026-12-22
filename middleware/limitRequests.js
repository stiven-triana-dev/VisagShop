'use strict';
const clientIp = require('./clientIp');
const buckets = new Map();
let requests = 0;

function bucketFor(key, windowMs) {
  const now = Date.now();
  if (++requests % 500 === 0)
    for (const [name, bucket] of buckets) if (bucket.expires <= now) buckets.delete(name);
  let bucket = buckets.get(key);
  if (!bucket || bucket.expires <= now) {
    bucket = { count: 0, expires: now + windowMs };
    buckets.set(key, bucket);
  }
  return bucket;
}

function reject(res, bucket) {
  const seconds = Math.max(1, Math.ceil((bucket.expires - Date.now()) / 1000));
  res.set('Retry-After', String(seconds));
  return res
    .status(429)
    .json({ ok: false, error: 'Demasiados intentos. Espera unos minutos y vuelve a intentar.' });
}

module.exports = function limitRequests({
  windowMs = 15 * 60 * 1000,
  max = 12,
  namespace = 'auth',
  by = clientIp,
} = {}) {
  return (req, res, next) => {
    const bucket = bucketFor(`${namespace}:${by(req)}`, windowMs);
    if (++bucket.count > max) return reject(res, bucket);
    next();
  };
};

module.exports.failures = function failures({ windowMs = 15 * 60 * 1000, max = 20, namespace } = {}) {
  const current = (req) => bucketFor(`${namespace}:${clientIp(req)}`, windowMs);
  return {
    blocked: (req, res) => {
      const bucket = current(req);
      if (bucket.count < max) return false;
      reject(res, bucket);
      return true;
    },
    add: (req) => current(req).count++,
  };
};
