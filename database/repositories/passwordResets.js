'use strict';
const crypto = require('node:crypto');
const { Op } = require('sequelize');
const db = require('../models');
const users = require('./users');
const rules = require('../../validations/rules');
const { LIFETIME_MS, COOLDOWN_MS } = require('../../models/passwordResetModel');

const hash = (token) => crypto.createHash('sha256').update(token).digest('hex');

async function request(email) {
  const normalized = String(email || '')
    .trim()
    .toLowerCase();
  const { sequelize, User, PasswordReset } = db.models;
  const user = await User.findOne({ where: { email: normalized } });
  if (!user) return null;
  const token = crypto.randomBytes(32).toString('hex');
  const created = await sequelize.transaction(async (transaction) => {
    await User.findByPk(user.id, { transaction, lock: transaction.LOCK.UPDATE });
    await PasswordReset.destroy({ where: { expiresAt: { [Op.lte]: new Date() } }, transaction });
    const recent = await PasswordReset.count({
      where: { userId: user.id, createdAt: { [Op.gt]: new Date(Date.now() - COOLDOWN_MS) } },
      transaction,
    });
    if (recent) return false;
    await PasswordReset.destroy({ where: { userId: user.id }, transaction });
    await PasswordReset.create(
      { tokenHash: hash(token), userId: user.id, expiresAt: new Date(Date.now() + LIFETIME_MS) },
      { transaction },
    );
    return true;
  });
  return created ? { token, user: users.publicUser(user) } : null;
}

async function consume(token, password) {
  if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) return null;
  const problem = rules.passwordProblem(password);
  if (problem) throw new Error(problem);
  const { sequelize, User, Session, PasswordReset } = db.models;
  return sequelize.transaction(async (transaction) => {
    const [row] = await sequelize.query(
      'DELETE FROM password_resets WHERE token_hash = :digest AND expires_at > NOW() RETURNING user_id',
      { replacements: { digest: hash(token) }, type: 'SELECT', transaction },
    );
    if (!row) return null;
    const userId = row.user_id;
    await User.update({ passwordHash: users.credential(password) }, { where: { id: userId }, transaction });
    await Session.destroy({ where: { userId }, transaction });
    await PasswordReset.destroy({ where: { userId }, transaction });
    return userId;
  });
}

module.exports = { request, consume };
