// React Bits ProfileCard, adapted for this static page. See profile-card.LICENSE.md.
const settings = {
  holo: 0.5,
  glare: 0.3,
  tiltStrength: 8,
  parallax: 5,
  radius: 16,
  enableTilt: true,
  enableMobileTilt: false,
  intro: true,
  showUserInfo: true,
  status: '',
  statusColor: '#22c55e',
};

function setupProfileCard(root) {
  const style = root.querySelector('.profile-card__body').style;
  style.setProperty('--pc-radius', settings.radius + 'px');
  style.setProperty('--pc-parallax', settings.parallax + 'px');
  style.setProperty('--pc-holo', settings.holo);
  style.setProperty('--pc-glare', settings.glare);
  style.setProperty('--pc-status', settings.statusColor);

  if (settings.showUserInfo) {
    const socials = root.closest('.hero').querySelector('.socials');
    const github = socials.querySelector('a[href^="https://github.com/"]');
    const linkedin = socials.querySelector('a[href^="https://www.linkedin.com/in/"]');
    if (github) root.querySelector('.profile-card__handle').textContent = '@' + github.pathname.split('/')[1];
    if (linkedin) root.querySelector('.profile-card__contact').href = linkedin.href;
    root.querySelector('.profile-card__status').textContent = settings.status;
    root.querySelector('.profile-card__footer').hidden = false;
  }

  const motion = matchMedia(settings.enableMobileTilt
    ? '(prefers-reduced-motion: no-preference)'
    : '(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine) and (min-width: 651px)');
  const x = { p: 0, v: 0, target: 0 };
  const y = { p: 0, v: 0, target: 0 };
  const light = { p: 0, target: 0 };
  let raf = 0, last = 0, slowUntil = 0;

  function write() {
    const angle = settings.enableTilt ? settings.tiltStrength : 0;
    const reach = Math.min(1, Math.hypot(x.p, y.p));
    style.setProperty('--pc-pointer-x', (50 + x.p * 50).toFixed(2) + '%');
    style.setProperty('--pc-pointer-y', (50 + y.p * 50).toFixed(2) + '%');
    style.setProperty('--pc-band-x', (50 + x.p * 15).toFixed(2) + '%');
    style.setProperty('--pc-band-y', (50 + y.p * 15).toFixed(2) + '%');
    style.setProperty('--pc-rotate-x', (y.p * angle).toFixed(3) + 'deg');
    style.setProperty('--pc-rotate-y', (-x.p * angle).toFixed(3) + 'deg');
    style.setProperty('--pc-shift-x', (x.p * settings.parallax).toFixed(2) + 'px');
    style.setProperty('--pc-shift-y', (y.p * settings.parallax).toFixed(2) + 'px');
    style.setProperty('--pc-tilt', (reach * light.p).toFixed(4));
    style.setProperty('--pc-active', light.p.toFixed(4));
  }

  // Integrate the spring in small steps and stop requesting frames once it settles.
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    const slow = now < slowUntil;
    const stiffness = slow ? 24 : 120;
    const damping = slow ? 9 : 16;
    const steps = Math.max(1, Math.ceil(dt * 120));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      for (const axis of [x, y]) {
        axis.v += (stiffness * (axis.target - axis.p) - damping * axis.v) * h;
        axis.p += axis.v * h;
      }
    }
    const tau = light.target > light.p ? 0.18 : slow ? 0.9 : 0.45;
    light.p += (light.target - light.p) * (1 - Math.exp(-dt / tau));

    const moving = [x, y].some(axis => Math.abs(axis.target - axis.p) > 0.0005 || Math.abs(axis.v) > 0.0005)
      || Math.abs(light.target - light.p) > 0.002;
    if (moving) {
      raf = requestAnimationFrame(frame);
    } else {
      x.p = x.target;
      y.p = y.target;
      x.v = y.v = 0;
      light.p = light.target;
      raf = 0;
    }
    write();
  }

  function wake() {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function aimAt(event) {
    if (!motion.matches || (!settings.enableMobileTilt && event.pointerType !== 'mouse')) return;
    const rect = root.getBoundingClientRect();
    const clamp = value => Math.min(1, Math.max(-1, value));
    x.target = clamp((event.clientX - rect.left) * 2 / rect.width - 1);
    y.target = clamp((event.clientY - rect.top) * 2 / rect.height - 1);
    light.target = 1;
    slowUntil = 0;
    wake();
  }

  function release() {
    if (!light.target) return;
    x.target = y.target = light.target = 0;
    wake();
  }

  function reset() {
    cancelAnimationFrame(raf);
    raf = slowUntil = 0;
    for (const axis of [x, y]) axis.p = axis.v = axis.target = 0;
    light.p = light.target = 0;
    write();
  }

  root.addEventListener('pointerenter', aimAt);
  root.addEventListener('pointermove', aimAt);
  root.addEventListener('pointerleave', release);
  root.addEventListener('pointercancel', release);
  window.addEventListener('blur', release);
  motion.addEventListener('change', reset);

  if (settings.intro && motion.matches) {
    x.p = 0.62;
    y.p = -0.55;
    light.p = 1;
    slowUntil = performance.now() + 1400;
    write();
    wake();
  }
}

const card = document.querySelector('.hero .profile-card');
if (card) setupProfileCard(card);
