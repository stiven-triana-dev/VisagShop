'use strict';

function withVerifiedSsl(url) {
  return url.replace(/([?&]sslmode=)(require|prefer|verify-ca)(?=&|$)/i, '$1verify-full');
}

module.exports = { withVerifiedSsl };
