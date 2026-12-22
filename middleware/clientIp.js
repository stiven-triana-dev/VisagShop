'use strict';
const net = require('node:net');

function network(ip) {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped) return mapped[1];
  if (!net.isIPv6(ip)) return ip;
  const [start, end] = ip.toLowerCase().split('::');
  const left = start ? start.split(':') : [];
  const right = end ? end.split(':') : [];
  const zeros = end === undefined ? 0 : Math.max(0, 8 - left.length - right.length);
  const groups = [...left, ...Array(zeros).fill('0'), ...right].slice(0, 4);
  return `${groups.map((group) => Number.parseInt(group, 16).toString(16)).join(':')}::/64`;
}

module.exports = function clientIp(req) {
  const header = process.env.ENCABEZADO_IP_CLIENTE || (process.env.RENDER ? 'CF-Connecting-IP' : '');
  const claimed = header ? String(req.get(header) || '').trim() : '';
  return network(net.isIP(claimed) ? claimed : req.ip || req.socket?.remoteAddress || 'unknown');
};
