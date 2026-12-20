// React Bits CardNav's rise animation, adapted for the static portfolio.
(() => {
  const panel = document.querySelector('.card-nav__panel');
  const bar = panel.querySelector('.card-nav__bar');
  const menu = bar.querySelector('button');
  const content = panel.querySelector('.card-nav__content');
  const cards = [...content.children];
  const links = [...content.querySelectorAll('a')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const stagger = .08, bounce = .1, speed = 1.2;
  const stiffness = 160 * speed ** 2;
  const span = 1 - stagger * (cards.length - 1);
  let open = false;
  let progress = 0, velocity = 0;
  let frame = 0, last = 0;
  let height = content.offsetHeight;

  function render() {
    panel.style.setProperty('--cn-reveal', Math.max(0, progress) * height + 'px');
    cards.forEach((card, index) => {
      const local = Math.max(0, Math.min(1, (progress - index * stagger) / span));
      const remaining = (1 - local) ** 3;
      card.style.opacity = 1 - remaining;
      card.style.transform = `translateY(${remaining * 26}px) scale(${1 - .03 * remaining})`;
    });
  }

  function tick(now) {
    frame = 0;
    const target = open ? 1 : 0;
    const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60;
    last = now;
    const damping = 2 * (open ? 1 - .68 * bounce : 1) * Math.sqrt(stiffness);
    const steps = Math.ceil(dt * 240);
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      velocity += (-stiffness * (progress - target) - damping * velocity) * h;
      progress += velocity * h;
    }
    if (reduced.matches || (Math.abs(progress - target) < .0005 && Math.abs(velocity) < .002)) {
      progress = target;
      velocity = last = 0;
      panel.toggleAttribute('data-shown', open);
    } else {
      frame = requestAnimationFrame(tick);
    }
    render();
  }

  function setOpen(next) {
    if (open === next) return;
    open = next;
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close menu' : 'Menu');
    if (open) {
      panel.setAttribute('data-shown', '');
      content.scrollTop = 0;
    } else if (content.contains(document.activeElement)) {
      menu.focus({ preventScroll: true });
    }
    content.inert = !open;
    if (!frame) frame = requestAnimationFrame(tick);
  }

  render();
  new ResizeObserver(() => {
    height = content.offsetHeight;
    render();
  }).observe(content);

  menu.addEventListener('click', () => setOpen(!open));
  panel.addEventListener('click', event => {
    if (event.target.closest('a')) setOpen(false);
  });

  function closeOutside(event) {
    if (open && !panel.contains(event.target)) setOpen(false);
  }
  document.addEventListener('pointerdown', closeOutside);
  document.addEventListener('focusin', closeOutside);
  document.addEventListener('keydown', event => {
    if (open && event.key === 'Escape') {
      setOpen(false);
      menu.focus({ preventScroll: true });
    }
  });
  panel.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const index = links.indexOf(event.target);
    if (index === -1 && event.target !== menu) return;
    const down = event.key === 'ArrowDown';
    if (!down && event.key !== 'ArrowUp') return;
    event.preventDefault();
    setOpen(true);
    const start = index === -1 && !down ? 0 : index;
    links[(start + (down ? 1 : -1) + links.length) % links.length].focus();
  });

  // Section order differs from card order. Contact can be too short to reach the reading line.
  const sections = [...document.querySelectorAll('main > section[id]')].map(section => ({
    section, link: panel.querySelector(`a[href="#${section.id}"]`),
  })).filter(item => item.link);
  let current;
  function updateCurrent() {
    const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    const line = Math.max(100, Math.min(240, window.innerHeight * .3));
    const active = atBottom ? sections.at(-1) : sections.findLast(item => item.section.getBoundingClientRect().top <= line);
    if (active === current) return;
    current?.link.removeAttribute('aria-current');
    active?.link.setAttribute('aria-current', 'location');
    current = active;
  }
  window.addEventListener('scroll', updateCurrent, { passive: true });
  window.addEventListener('resize', updateCurrent);
  new ResizeObserver(updateCurrent).observe(document.querySelector('main'));
  updateCurrent();

  if (!reduced.matches && panel.animate) {
    const easing = 'cubic-bezier(.22, 1, .36, 1)';
    const radius = getComputedStyle(panel).borderTopLeftRadius;
    const intro = panel.animate([
      { clipPath: 'inset(0 calc(50% - 30px) round 30px)', opacity: 0 },
      { clipPath: `inset(0 0 round ${radius})`, opacity: 1 },
    ], { duration: 820, easing });
    const controls = [...bar.children].map((child, index) => child.animate([
      { opacity: 0, transform: 'translateY(8px)' },
      { opacity: 1, transform: 'translateY(0)' },
    ], { duration: 560, delay: 220 + index * 70, easing, fill: 'backwards' }));
    panel.addEventListener('focusin', () => {
      intro.finish();
      controls.forEach(animation => animation.finish());
    }, { once: true });
  }
})();
