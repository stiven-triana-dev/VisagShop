'use strict';
const model = require('../models/activeUsers');
const session = require('../middleware/activeSession');
const resets = require('../models/activePasswordResets');
const mailer = require('../services/mailer');
const rules = require('../validations/rules');
const fail = (res, error, status = 400) => res.status(status).json({ ok: false, error });
const cleanNext = (raw) =>
  typeof raw === 'string' &&
  raw.startsWith('/') &&
  !raw.startsWith('//') &&
  !raw.startsWith('/\\') &&
  !/\r|\n/.test(raw) &&
  raw.length < 200
    ? raw
    : '/profile';
async function register(req, res) {
  try {
    const user = await model.register(req.body);
    await session.login(req, res, user, false);
    return res.status(201).json({ ok: true, user, redirect: '/profile' });
  } catch (e) {
    if (e.code) console.error('Registro:', e.message);
    return fail(
      res,
      e.code ? 'No pudimos crear tu cuenta. Intenta nuevamente.' : e.message,
      e.message.startsWith('Ya existe') ? 409 : 400,
    );
  }
}
async function login(req, res) {
  try {
    const user = await model.authenticate(req.body.email, req.body.password);
    if (!user)
      return res.status(401).json({
        ok: false,
        error: 'El correo o la contraseña no son correctos.',
        errors: { password: 'El correo o la contraseña no son correctos.' },
      });
    const remember = req.body.remember === true || req.body.remember === 'on';
    await session.login(req, res, user, remember);
    return res.json({ ok: true, user, redirect: cleanNext(req.body.next) });
  } catch (e) {
    console.error('Login:', e.message);
    return fail(res, 'No pudimos iniciar la sesión. Intenta nuevamente.', 503);
  }
}
async function logout(req, res) {
  await session.logout(req, res);
  return res.json({ ok: true, redirect: '/login' });
}
function sessionInfo(req, res) {
  res.set('Cache-Control', 'no-store');
  return res.json({ ok: true, user: req.customer || null });
}
function profile(req, res) {
  res.set('Cache-Control', 'no-store');
  return res.json({ ok: true, user: req.customer });
}
async function updateProfile(req, res) {
  try {
    const user = await model.updateProfile(req.customer.id, req.body);
    res.set('Cache-Control', 'no-store');
    return res.json({ ok: true, user, message: 'Tu información se actualizó correctamente.' });
  } catch (err) {
    if (err.code) {
      console.error('Perfil:', err.message);
      return fail(res, 'No pudimos guardar los cambios.');
    }
    const repeated = err.message.startsWith('Ya existe');
    const field = repeated ? 'email' : err.message === rules.EMAIL_NEEDS_PASSWORD ? 'currentPassword' : null;
    return res
      .status(repeated ? 409 : 400)
      .json({ ok: false, error: err.message, ...(field ? { errors: { [field]: err.message } } : {}) });
  }
}
async function updatePassword(req, res) {
  try {
    await model.changePassword(
      req.customer.id,
      req.body.currentPassword,
      req.body.newPassword,
      req.body.confirmPassword,
    );
    await session.revokeAll(req.customer.id);
    await session.logout(req, res);
    return res.json({
      ok: true,
      redirect: '/login',
      message: 'Contraseña actualizada. Vuelve a iniciar sesión.',
    });
  } catch (err) {
    if (err.code) console.error('Contraseña:', err.message);
    return fail(res, err.code ? 'No pudimos actualizar la contraseña.' : err.message, 400);
  }
}
const FORGOT_MESSAGE =
  'Si el correo está registrado, te enviamos un enlace para elegir una contraseña nueva. Revisa también la carpeta de spam.';
async function sendReset(email, fallbackUrl) {
  const base = mailer.publicUrl(fallbackUrl);
  if (!base) throw new Error('Falta PUBLIC_URL para armar el enlace.');
  const created = await resets.request(email);
  if (!created) return;
  await mailer.sendPasswordReset({
    to: created.user.email,
    name: created.user.firstName,
    link: `${base}/reset-password#${created.token}`,
    minutes: 30,
  });
}
function forgotPassword(req, res) {
  sendReset(req.body.email, res.locals.baseUrl).catch((e) => console.error('Recuperación:', e.message));
  res.set('Cache-Control', 'no-store');
  return res.json({ ok: true, message: FORGOT_MESSAGE });
}
async function resetPassword(req, res) {
  try {
    const userId = await resets.consume(req.body.token, req.body.password);
    if (!userId)
      return fail(res, 'El enlace no es válido o ya venció. Pide uno nuevo en «Recuperar acceso».', 400);
    await session.revokeAll(userId);
    res.set('Cache-Control', 'no-store');
    return res.json({
      ok: true,
      redirect: '/login',
      message: 'Contraseña actualizada. Ya puedes iniciar sesión con la nueva.',
    });
  } catch (err) {
    if (err.code) console.error('Restablecer:', err.message);
    return fail(res, err.code ? 'No pudimos cambiar la contraseña. Intenta nuevamente.' : err.message, 400);
  }
}
module.exports = {
  register,
  login,
  logout,
  sessionInfo,
  profile,
  updateProfile,
  updatePassword,
  forgotPassword,
  resetPassword,
  cleanNext,
};
