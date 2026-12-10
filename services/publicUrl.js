'use strict';
module.exports = function publicUrl(fallback) {
  const url = process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL;
  if (url) return url.replace(/\/+$/, '');
  return process.env.NODE_ENV === 'production' ? null : fallback;
};
