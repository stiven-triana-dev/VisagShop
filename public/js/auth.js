(() => {
  'use strict';
  const form = document.getElementById('demo-form');
  if (!form) return;
  const { attach, rules: r, readImage } = window.VisagValidate;
  const message = document.getElementById('form-message');
  const nextField = document.getElementById('auth-next');
  const next = new URLSearchParams(location.search).get('next');
  if (nextField && next && next.startsWith('/') && !next.startsWith('//') && !next.includes('\\'))
    nextField.value = next;
  const mode = form.dataset.mode;
  const token = mode === 'reset' ? location.hash.slice(1) : '';
  if (mode === 'reset' && location.hash) history.replaceState(null, '', location.pathname);

  const fieldRules = {
    register: {
      firstName: [
        r.required('El nombre es obligatorio.'),
        r.minLength(2, 'El nombre debe tener al menos 2 caracteres.'),
      ],
      lastName: [
        r.required('El apellido es obligatorio.'),
        r.minLength(2, 'El apellido debe tener al menos 2 caracteres.'),
      ],
      email: [
        r.required('El correo electrónico es obligatorio.'),
        r.email('Ingresa un correo válido (ejemplo@correo.com).'),
      ],
      password: [r.password()],
      confirm: [r.required('Confirma la contraseña.'), r.sameAs('password', 'Las contraseñas no coinciden.')],
      avatar: [r.image()],
    },
    login: {
      email: [
        r.required('El correo electrónico es obligatorio.'),
        r.email('Ingresa un correo válido (ejemplo@correo.com).'),
      ],
      password: [r.required('La contraseña es obligatoria.')],
    },
    recover: {
      email: [
        r.required('El correo electrónico es obligatorio.'),
        r.email('Ingresa un correo válido (ejemplo@correo.com).'),
      ],
    },
    reset: {
      password: [r.password()],
      confirm: [r.required('Confirma la contraseña.'), r.sameAs('password', 'Las contraseñas no coinciden.')],
    },
  }[mode];
  const validator = attach(form, fieldRules);

  const avatarInput = form.elements.avatar,
    avatarPreview = document.getElementById('avatar-preview');
  avatarInput?.addEventListener('change', () => {
    const file = avatarInput.files[0];
    if (avatarPreview.dataset.url) URL.revokeObjectURL(avatarPreview.dataset.url);
    if (!file || r.image()(file)) {
      avatarPreview.hidden = true;
      return;
    }
    avatarPreview.dataset.url = URL.createObjectURL(file);
    avatarPreview.src = avatarPreview.dataset.url;
    avatarPreview.hidden = false;
  });

  const say = (text, color) => {
    message.style.color = color;
    message.textContent = text;
  };
  if (mode === 'reset' && !/^[0-9a-f]{64}$/.test(token)) {
    say('Este enlace no es válido. Pide uno nuevo en «Recuperar acceso».', '#bb3434');
    form.querySelector('[type=submit]').disabled = true;
    return;
  }
  const endpoint = { recover: 'forgot-password', reset: 'reset-password' }[mode] || mode;
  const working = {
    register: 'Creando tu cuenta…',
    recover: 'Enviando el enlace…',
    reset: 'Guardando tu contraseña…',
  };
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    message.textContent = '';
    if (!validator.validate()) {
      say('Revisa los campos marcados.', '#bb3434');
      return;
    }
    const body = {};
    for (const [key, value] of new FormData(form).entries()) if (typeof value === 'string') body[key] = value;
    if (mode === 'login') body.remember = Boolean(form.elements.remember?.checked);
    if (mode === 'reset') body.token = token;
    const button = form.querySelector('[type=submit]');
    button.disabled = true;
    say(working[mode] || 'Comprobando tus datos…', '#666');
    try {
      if (mode === 'register' && avatarInput?.files[0])
        body.imageData = await readImage(avatarInput.files[0]);
      const response = await fetch(`/api/account/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        credentials: 'same-origin',
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (data.errors && data.errors.imageData) data.errors.avatar = data.errors.imageData;
        validator.showServerErrors(data.errors);
        throw new Error(data.error || 'No se pudo completar la operación.');
      }
      if (mode === 'recover') {
        say(data.message, '#246a3a');
        return;
      }
      if (mode === 'reset') {
        say(data.message, '#246a3a');
        form.dataset.done = 'true';
        setTimeout(() => location.assign(data.redirect || '/login'), 1800);
        return;
      }
      say(mode === 'register' ? '¡Listo! Tu cuenta fue creada.' : '¡Hola de nuevo! Entrando…', '#246a3a');
      location.assign(data.redirect || '/');
    } catch (e) {
      say(e.message, '#bb3434');
    } finally {
      button.disabled = form.dataset.done === 'true';
    }
  });
})();
