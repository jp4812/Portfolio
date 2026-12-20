// React Bits CircularGallery adapted to the static Projects section.
const settings = {
  bend: 2, itemAspect: 1.6, itemSize: .95, borderRadius: .04, gap: .18,
  scrollSpeed: 1.5, scrollEase: .06, wave: .3, fadeEdges: .12, dpr: 1.5,
};
const wrap = (value, count) => ((value % count) + count) % count;

const vertexSource = `#version 300 es
layout(location=0) in vec2 aPosition;
uniform vec2 uResolution, uCenter, uSize;
uniform float uAngle, uPad, uWave, uWaveTime, uFocal;
out vec2 vLocal;
void main() {
  vec2 local = aPosition * (uSize + 2.0 * uPad);
  vec2 unit = local / uSize;
  float z = uWave * (sin(unit.x * 4.0 + uWaveTime) + cos(unit.y * 2.0 + uWaveTime)) * 0.5;
  float depth = uFocal / max(uFocal - z, 1.0);
  float c = cos(uAngle), s = sin(uAngle);
  vec2 turned = vec2(c * local.x - s * local.y, s * local.x + c * local.y);
  vLocal = local;
  gl_Position = vec4((uCenter + turned * depth) / (uResolution * 0.5), 0.0, 1.0);
}`;

const fragmentSource = `#version 300 es
precision highp float;
uniform sampler2D uTexture;
uniform vec2 uResolution, uSize;
uniform float uRadius, uImageAspect, uDim, uFade;
in vec2 vLocal;
out vec4 outColor;

float roundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  float d = roundBox(vLocal, uSize * 0.5, uRadius);
  float pixel = max(length(vec2(dFdx(d), dFdy(d))), 1e-4);
  float cover = clamp(0.5 - d / pixel, 0.0, 1.0);
  vec2 uv = vLocal / uSize + 0.5;
  float aspect = uSize.x / uSize.y;
  // Keep the dashboard header visible on full-page screenshots.
  uv.x = (uv.x - 0.5) * min(1.0, aspect / uImageAspect) + 0.5;
  uv.y = 1.0 - (1.0 - uv.y) * min(1.0, uImageAspect / aspect);
  vec3 image = texture(uTexture, uv).rgb * (1.0 - uDim);
  float x = gl_FragCoord.x / uResolution.x;
  float edge = smoothstep(0.0, uFade, min(x, 1.0 - x));
  float outline = 0.4 * (1.0 - smoothstep(0.0, 1.5, abs(d)));
  float alpha = cover * edge;
  outColor = vec4(mix(image, vec3(0.506, 0.549, 0.973), outline) * alpha, alpha);
}`;

function createRenderer(canvas, gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  const u = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const { name } = gl.getActiveUniform(program, i);
    u[name] = gl.getUniformLocation(program, name);
  }

  const columns = 32, rows = 24;
  const vertices = [], indices = [];
  for (let y = 0; y <= rows; y++) {
    for (let x = 0; x <= columns; x++) {
      vertices.push(x / columns - .5, y / rows - .5);
      if (x === columns || y === rows) continue;
      const a = y * (columns + 1) + x, b = a + columns + 1;
      indices.push(a, a + 1, b + 1, a, b + 1, b);
    }
  }
  const vertexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const indexBuffer = gl.createBuffer();
  gl.bindBuffer

    (gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const textures = new Map();

  function textureFor(image) {
    if (textures.has(image)) return textures.get(image);
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    textures.set(image, texture);
    return texture;
  }

  function draw(cards, ratio, wave, waveTime, fade) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u.uResolution, canvas.width, canvas.height);
    gl.uniform1f(u.uFocal, canvas.height * 1.207);
    gl.uniform1f(u.uWaveTime, waveTime);
    gl.uniform1f(u.uWave, wave * canvas.height * .08);
    gl.uniform1f(u.uFade, fade);
    gl.uniform1f(u.uPad, 2 * ratio);
    for (const { x, y, w, h, angle, dim, image } of cards) {
      if (!image.complete || !image.naturalWidth) continue;
      gl.bindTexture(gl.TEXTURE_2D, textureFor(image));
      gl.uniform2f(u.uCenter, x * ratio, y * ratio);
      gl.uniform2f(u.uSize, w * ratio, h * ratio);
      gl.uniform1f(u.uAngle, angle);
      gl.uniform1f(u.uRadius, settings.borderRadius * h * ratio);
      gl.uniform1f(u.uDim, dim);
      gl.uniform1f(u.uImageAspect, image.naturalWidth / image.naturalHeight);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    }
  }

  function dispose() {
    textures.forEach(texture => gl.deleteTexture(texture));
    gl.deleteBuffer(vertexBuffer);
    gl.deleteBuffer(indexBuffer);
    gl.deleteProgram(program);
  }
  return { draw, dispose };
}

// Measure and animate in slot units so a resize preserves the current project.
function circularGallery(stage, items, { onActiveChange, onOpen, onFailure }) {
  const canvas = stage.querySelector('canvas');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const gl = canvas.getContext('webgl2', {
    alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
  });
  if (!gl) return null;
  const renderer = createRenderer(canvas, gl);
  if (!renderer) return null;

  const events = new AbortController();
  const { signal } = events;
  const count = items.length;
  let width, height, ratio, cardWidth, cardHeight, spacing, fade;
  let visible = false, needsResize = true;
  let position = 0, target = 0, active = 0, velocity = 0;
  let raf = 0, last = 0, waveTime = 0, snapTimer = 0;
  let drag = null, cards = [];

  function measure() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    ratio = Math.min(devicePixelRatio, settings.dpr);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const compact = width <= 590;
    cardWidth = Math.min(height * .86 * settings.itemSize * settings.itemAspect, width * .84);
    cardHeight = cardWidth / settings.itemAspect;
    // Landscape cards need a smaller horizontal gap to keep both neighbours visible.
    spacing = cardWidth * (1 + settings.gap * (compact ? .32 : .50));
    fade = compact ? .07 : settings.fadeEdges;
    stage.style.setProperty('--card-width', cardWidth + 'px');
    stage.style.setProperty('--card-height', cardHeight + 'px');
    needsResize = false;
  }

  function layout() {
    const depth = settings.bend * height / 16.57;
    const half = Math.max(width, height * 1.9) / 2;
    const radius = (half * half + depth * depth) / (2 * depth);
    const nearest = Math.round(position);
    const list = [];
    for (let slot = nearest - 2; slot <= nearest + 2; slot++) {
      const x = (slot - position) * spacing;
      if (Math.abs(x) > width / 2 + cardWidth * .65) continue;
      const reach = Math.min(Math.abs(x), half, radius * .999);
      const arc = radius - Math.sqrt(radius * radius - reach * reach);
      const angle = -Math.sign(x) * Math.asin(reach / radius);
      const distance = Math.min(1, Math.abs(slot - position));
      const scale = 1 - .06 * distance;
      list.push({
        slot, x, y: -arc, angle,
        w: cardWidth * scale, h: cardHeight * scale, dim: distance * .24,
        image: items[wrap(slot, count)].image,
      });
    }
    return list.sort((a, b) => Math.abs(b.x) - Math.abs(a.x));
  }

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    if (needsResize) measure();
    const dt = last ? Math.min((now - last) / 1000, .08) : 1 / 60;
    last = now;
    const before = position;
    const follow = motion.matches || drag?.moved ? 1 : 1 - Math.pow(1 - settings.scrollEase, dt * 60);
    position += (target - position) * follow;
    if (Math.abs(target - position) < .001) position = target;
    velocity = motion.matches ? 0 : (position - before) / Math.max(dt, .001);
    waveTime += dt * 2.4;
    const index = wrap(Math.round(position), count);
    if (index !== active) {
      active = index;
      onActiveChange(index);
    }
    cards = layout();
    const wave = settings.wave * Math.min(Math.abs(velocity) / 4, 1);
    try {
      renderer.draw(cards, ratio, wave, waveTime, fade);
    } catch (error) {
      // Browsers can block local file URLs as WebGL textures.
      if (error.name !== 'SecurityError') throw error;
      onFailure();
      return;
    }
    const moving = position !== target || Math.abs(velocity) > .01 || !!drag?.moved;
    stage.toggleAttribute('data-moving', moving);
    if (position !== target || Math.abs(velocity) > .01) wake();
    else last = 0;
  }

  function wake() {
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }

  function snap(slot) {
    clearTimeout(snapTimer);
    target = Math.round(slot);
    wake();
  }

  function select(index) {
    // Pick the closest copy of the requested item on the circular track.
    snap(index + Math.round((target - index) / count) * count);
  }

  function hit(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left - rect.width / 2;
    const y = rect.height / 2 - event.clientY + rect.top;
    return cards.findLast(card => {
      const dx = x - card.x, dy = y - card.y;
      const cos = Math.cos(card.angle), sin = Math.sin(card.angle);
      return Math.abs(dx * cos + dy * sin) <= card.w / 2 &&
        Math.abs(dy * cos - dx * sin) <= card.h / 2;
    });
  }

  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || !spacing) return;
    clearTimeout(snapTimer);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, start: position, moved: false };
    canvas.setPointerCapture(event.pointerId);
  }, { signal });

  canvas.addEventListener('pointermove', event => {
    if (!drag) {
      if (event.pointerType === 'mouse') canvas.toggleAttribute('data-hit', !!hit(event));
      return;
    }
    if (drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        drag = null;
        return;
      }
      drag.moved = true;
      canvas.setAttribute('data-dragging', '');
    }
    target = drag.start - dx / spacing * settings.scrollSpeed;
    wake();
  }, { signal });

  function release(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const { moved, start } = drag;
    drag = null;
    canvas.removeAttribute('data-dragging');
    if (event.type !== 'pointerup') {
      snap(position);
    } else if (moved) {
      const delta = target - start;
      // A short, deliberate swipe should still advance one image.
      const step = Math.abs(delta) > .20 ? Math.sign(delta) : 0;
      snap(Math.round(start) + (Math.round(delta) || step));
    } else {
      const card = hit(event);
      if (!card) return;
      snap(card.slot);
      onOpen(wrap(card.slot, count));
    }
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, release, { signal });
  }
  canvas.addEventListener('wheel', event => {
    if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY) || !spacing) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? width : 1;
    target += event.deltaX * unit * settings.scrollSpeed / spacing;
    clearTimeout(snapTimer);
    snapTimer = setTimeout(() => snap(target), 140);
    wake();
  }, { passive: false, signal });

  function visibilityChanged() {
    cancelAnimationFrame(raf);
    last = raf = 0;
    wake();
  }
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    visibilityChanged();
  });
  intersection.observe(stage);
  const resize = new ResizeObserver(() => {
    needsResize = true;
    wake();
  });
  resize.observe(stage);
  document.addEventListener('visibilitychange', visibilityChanged, { signal });
  motion.addEventListener('change', wake, { signal });
  canvas.addEventListener('webglcontextlost', onFailure, { signal });
  for (const item of items) {
    item.image.addEventListener('load', wake, { signal });
    item.image.addEventListener('error', onFailure, { signal });
    item.image.src = item.article.dataset.preview;
  }

  return {
    select,
    step: direction => snap(Math.round(target) + direction),
    open: () => onOpen(active),
    dispose() {
      events.abort();
      cancelAnimationFrame(raf);
      clearTimeout(snapTimer);
      resize.disconnect();
      intersection.disconnect();
      renderer.dispose();
    },
  };
}

function architectureButton(article) {
  let actions = article.querySelector('.project-actions');
  if (!actions) {
    actions = document.createElement('div');
    actions.className = 'project-actions';
    article.append(actions);
  }
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'text-link architecture-toggle';
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="9" y="3" width="6" height="5" rx="1"/><path d="M12 8v4m-7 4v-4h14v4"/>
    <rect x="2" y="16" width="6" height="5" rx="1"/><rect x="16" y="16" width="6" height="5" rx="1"/>
  </svg><b>View Architecture</b>`;
  actions.append(button);
  return button;
}

// The carousel shares a panel outside its overlapping rows. The fallback
// timeline uses the same disclosure independently inside each project.
function architecturePanel(parent, items) {
  const panel = document.createElement('div');
  panel.className = 'architecture-panel';
  panel.id = 'architecture-' + (parent.id || items[0].architecture);
  panel.inert = true;
  const clip = document.createElement('div');
  panel.append(clip);
  parent.append(panel);
  let active = items[0], rendered, viewer;
  let request = 0;

  async function load() {
    const id = ++request;
    if (rendered === active) {
      panel.removeAttribute('aria-busy');
      panel.inert = false;
      return;
    }
    panel.setAttribute('aria-busy', 'true');
    panel.inert = true;
    try {
      const [{ ArchitectureViewer }, { default: diagram }] = await Promise.all([
        import('./architecture-viewer.js'),
        import(`./data/architecture/${active.architecture}.js`),
      ]);
      if (id !== request) return;
      viewer?.destroy();
      viewer = new ArchitectureViewer(clip, active.title, diagram);
      rendered = active;
    } catch (error) {
      if (id !== request) return;
      viewer?.destroy();
      rendered = null;
      const message = document.createElement('p');
      message.setAttribute('role', 'alert');
      message.textContent = 'Could not load the diagram. Reload the page to try again.';
      clip.replaceChildren(message);
      console.error(error);
    }
    panel.removeAttribute('aria-busy');
    panel.inert = false;
  }

  function toggle() {
    const open = panel.toggleAttribute('data-open');
    for (const { toggleButton } of items) {
      toggleButton.setAttribute('aria-expanded', String(open));
      toggleButton.querySelector('b').textContent = open ? 'Hide Architecture' : 'View Architecture';
    }
    if (open) {
      load();
      // Reveal the panel when the visitor opened it near the bottom edge.
      if (panel.getBoundingClientRect().top > innerHeight - 160) {
        active.toggleButton.scrollIntoView({ block: 'start' });
      }
    } else {
      ++request;
      panel.inert = true;
      panel.removeAttribute('aria-busy');
    }
  }

  for (const { toggleButton } of items) {
    toggleButton.setAttribute('aria-controls', panel.id);
    toggleButton.setAttribute('aria-expanded', 'false');
    toggleButton.addEventListener('click', toggle);
  }
  return {
    select(item) {
      if (item === active) return;
      active = item;
      if (panel.hasAttribute('data-open')) load();
    },
    destroy() {
      if (panel.hasAttribute('data-open')) toggle();
      for (const { toggleButton } of items) toggleButton.removeEventListener('click', toggle);
      viewer?.destroy();
      panel.remove();
    },
  };
}

function setupProjects() {
  const section = document.querySelector('#timeline');
  const timeline = section.querySelector('.project-timeline');
  const gallery = section.querySelector('.project-gallery');
  const stage = gallery.querySelector('.circular-gallery');
  const canvas = stage.querySelector('canvas');
  const dots = gallery.querySelector('.gallery-dots');
  const counter = gallery.querySelector('.gallery-counter');
  const status = gallery.querySelector('[role="status"]');
  const dialog = gallery.querySelector('dialog');
  const preview = dialog.querySelector('img');
  const items = [...timeline.querySelectorAll('.project-timeline-item')].map(row => {
    const article = row.querySelector('article');
    const title = article.querySelector('h3').textContent;
    const image = new Image();
    image.decoding = 'async';
    image.fetchPriority = 'low';
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.setAttribute('aria-label', 'Show ' + title);
    dot.setAttribute('aria-controls', timeline.id);
    dots.append(dot);
    return {
      article, title, image, row, dot,
      architecture: article.dataset.architecture,
      toggleButton: architectureButton(article),
    };
  });

  const number = n => String(n).padStart(2, '0');
  const current = document.createElement('strong');
  counter.append(current, ' / ' + number(items.length));

  function onActiveChange(index) {
    items.forEach(({ row, dot }, i) => {
      row.inert = i !== index;
      if (i === index) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
    const title = items[index].title;
    architecture.select(items[index]);
    current.textContent = number(index + 1);
    status.textContent = title + ', ' + (index + 1) + ' of ' + items.length;
    canvas.setAttribute('aria-label', 'Expand ' + title + ' screenshot');
  }

  function onOpen(index) {
    const { article, title, image } = items[index];
    dialog.querySelector('strong').textContent = title;
    preview.src = image.src;
    preview.alt = article.dataset.previewAlt;
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  let engine, architecture;
  function fallback() {
    engine?.dispose();
    architecture?.destroy();
    if (dialog.open) dialog.close();
    gallery.hidden = true;
    section.classList.remove('gallery-ready');
    for (const item of items) {
      item.row.inert = false;
      architecturePanel(item.article, [item]);
    }
    setupTimeline(timeline);
  }

  if (!window.ResizeObserver || !window.IntersectionObserver || !dialog.showModal) return fallback();
  engine = circularGallery(stage, items, { onActiveChange, onOpen, onFailure: fallback });
  if (!engine) return fallback();
  architecture = architecturePanel(timeline, items);

  gallery.querySelectorAll('[data-step]').forEach(button => {
    button.addEventListener('click', () => engine.step(Number(button.dataset.step)));
  });
  items.forEach(({ dot }, i) => dot.addEventListener('click', () => engine.select(i)));
  gallery.addEventListener('keydown', event => {
    if (dialog.open || event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key;
    if (key === 'ArrowLeft' || key === 'ArrowRight') engine.step(key === 'ArrowLeft' ? -1 : 1);
    else if (key === 'Home' || key === 'End') engine.select(key === 'Home' ? 0 : items.length - 1);
    else if (event.target === canvas && (key === 'Enter' || key === ' ')) engine.open();
    else return;
    event.preventDefault();
  });
  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  onActiveChange(0);
  section.classList.add('gallery-ready');
  gallery.hidden = false;
}

// Keep the original timeline and its scroll progress when enhancement is unavailable.
function setupTimeline(timeline) {
  const rail = timeline.querySelector('.project-rail');
  const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
  let frame = 0;
  let previousProgress = 0;

  function updateProgress() {
    frame = 0;
    const bounds = rail.getBoundingClientRect();
    const readingLine = window.innerHeight * 0.6;
    const progress = Math.max(0, Math.min(1, (readingLine - bounds.top) / bounds.height));
    if (progress === previousProgress) return;
    previousProgress = progress;
    rail.style.setProperty('--project-progress', progress);
  }

  function scheduleProgress() {
    if (motion.matches && !frame) frame = requestAnimationFrame(updateProgress);
  }

  if ('IntersectionObserver' in window) {
    const revealThreshold = 0.15;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.intersectionRatio < revealThreshold) continue;
        entry.target.closest('.project-timeline-item').classList.add('is-visited');
        observer.unobserve(entry.target);
      }
    }, { threshold: revealThreshold });

    timeline.querySelectorAll('.project').forEach((card) => observer.observe(card));
  }

  window.addEventListener('scroll', scheduleProgress, { passive: true });
  window.addEventListener('resize', scheduleProgress);
  motion.addEventListener('change', scheduleProgress);
  if ('ResizeObserver' in window) new ResizeObserver(scheduleProgress).observe(timeline);
  scheduleProgress();
}

setupProjects();
