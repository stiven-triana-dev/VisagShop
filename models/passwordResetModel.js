'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const users = require('./userModel');
const session = require('../middleware/customerSession');

const LIFETIME_MS = 30 * 60 * 1000;
const COOLDOWN_MS = 2 * 60 * 1000;
const file = path.join(
  path.resolve(
    process.env.VISAG_DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || path.join(__dirname, '..', 'data'),
  ),
  'password-resets.json',
);
const hash = (token) => crypto.createHash('sha256').update(token).digest('hex');

function read() {
  try {
    const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(rows) ? rows : [];
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}
function write(rows) {
  const temp = `${file}.${process.pid}.${crypto.randomUUID()}.tmp`;
  try {
    fs.writeFileSync(temp, JSON.stringify(rows, null, 2) + '\n', { mode: 0o600 });
    fs.renameSync(temp, file);
  } finally {
    if (fs.existsSync(temp)) fs.unlinkSync(temp);
  }
}

function request(email) {
  const normalized = String(email || '')
    .trim()
    .toLowerCase();
  const user = users.all().find((u) => u.email === normalized);
  if (!user) return null;
  const now = Date.now();
  const rows = read().filter((r) => r.expiresAt > now);
  if (rows.some((r) => r.userId === user.id && now - r.createdAt < COOLDOWN_MS)) return null;
  const token = crypto.randomBytes(32).toString('hex');
  write([
    ...rows.filter((r) => r.userId !== user.id),
    { tokenHash: hash(token), userId: user.id, createdAt: now, expiresAt: now + LIFETIME_MS },
  ]);
  return { token, user: users.publicUser(user) };
}

function consume(token, password) {
  if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) return null;
  const digest = hash(token);
  const rows = read();
  const found = rows.find((r) => r.tokenHash === digest && r.expiresAt > Date.now());
  if (!found) return null;
  users.setPassword(found.userId, password);
  write(rows.filter((r) => r.userId !== found.userId && r.expiresAt > Date.now()));
  session.revokeAll(found.userId);
  return found.userId;
}

module.exports = { request, consume, read, LIFETIME_MS, COOLDOWN_MS };
