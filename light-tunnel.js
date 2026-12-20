// React Bits LightTunnel, adapted for the portfolio's static page.
// Sections only affect light intensity. The stationary card wrapper sets the page-wide origin.
const scenes = {
  hero: { opacity: .74, brightness: 1.15 },
  about: { opacity: .21, brightness: .65 },
  projects: { opacity: .13, brightness: .52 },
  skills: { opacity: .23, brightness: .68 },
  experience: { opacity: .20, brightness: .64 },
  achievements: { opacity: .18, brightness: .60 },
  activity: { opacity: .06, brightness: .38 },
  contact: { opacity: .30, brightness: .90 },
};
const pulseSpeed = .055;

// One full-screen triangle, no vertex buffer.
const vertex = `#version 300 es
void main() {
  vec2 point = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(point * 2.0 - 1.0, 0.0, 1.0);
}`;

const fragment = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec2 uCenter;
uniform vec3 uSurge;
uniform float uRatio;
uniform float uTime;
uniform float uBrightness;
uniform float uOpacity;
uniform float uLight;
out vec4 outColor;

const float TAU = 6.2831853;
const float count = 56.0;
const float pulseSpacing = 0.4;
const float headLength = 0.0712;
const float tailLength = 0.309;
const vec3 cable = vec3(0.506, 0.549, 0.973);
const vec3 pulseColor = vec3(0.51, 0.59, 1.0);

float hash(float n) {
  return fract(sin(n * 127.1) * 43758.5453);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float scale = min(uResolution.x, uResolution.y) * 0.5;
  vec2 q = (gl_FragCoord.xy - uCenter) / scale;
  float r = max(length(q), 1e-5);
  float depth = -log(r);
  float px = max(r * scale, 0.001);
  float turn = atan(q.y, q.x) / TAU;
  float s = turn - 0.045 * sin(depth * 1.2);
  float cell = floor(s * count);
  float spacing = TAU * px / count;
  float near = smoothstep(0.55, 1.25, r);
  float width = 0.775 * uRatio * (1.0 + near * 1.2);
  float soft = max(0.6, uRatio * (0.55 + near * 0.9));
  float tight = uRatio * 2.4 * (1.0 + near);
  float core = 1.5 * width + 0.35 * uRatio;
  float ringDistance = (depth - uSurge.x) / uSurge.z;
  float ring = uSurge.y * exp(-ringDistance * ringDistance);

  float lines = 0.0;
  float body = 0.0;
  vec3 glow = vec3(0.0);
  float strokes = 0.0;
  // Bloom falls to zero before the third neighbouring cable.
  for (int k = -2; k <= 2; k++) {
    float i = cell + float(k);
    float id = mod(i, count);
    float h1 = hash(id);
    float h2 = hash(id + 17.0);
    float h3 = hash(id + 41.0);
    float h4 = hash(id + 73.0);
    float center = (i + 0.5 + (h1 - 0.5) * 0.55) / count;
    center += 0.12 * sin(depth * (0.8 + h2 * 0.9) + h4 * TAU) / count;
    float d = abs(s - center) * TAU * px;
    float shade = 1.0 + (h3 - 0.5) * 0.9;
    float reach = 1.0 - smoothstep(spacing * 1.4, spacing * 2.4, d);
    lines += (1.0 - smoothstep(width - soft, width + soft, d)) * shade;
    body += exp(-d / (spacing * 0.22)) * shade * reach;

    float x = depth * pulseSpacing - uTime * 8.0 * (0.55 + h2 * 0.6) + h4 * 7.0;
    float lit = step(hash(id * 3.7 + floor(x) * 13.1), 0.5);
    if (lit == 0.0 && ring < 0.001) continue;
    float lead = (0.5 - fract(x)) / pulseSpacing;
    float limit = 0.5 / pulseSpacing;
    float head = exp(-pow(max(-lead, 0.0) / headLength, 2.0)) * smoothstep(-limit, -limit * 0.8, lead);
    float tail = exp(-max(lead, 0.0) / tailLength) * (1.0 - smoothstep(limit * 0.55, limit, lead));
    float pulse = max((lead < 0.0 ? head : tail) * lit, ring);
    float hot = pulse * exp(-max(lead, 0.0) / (tailLength * 0.35));

    float stroke = 1.0 - smoothstep(core - soft, core + soft, d);
    float bloom = (exp(-d / tight) * 0.7 + exp(-d / (tight * 4.5)) * 0.18) * reach;
    vec3 tint = mix(pulseColor, vec3(1.0), hot * 0.55 * (1.0 - uLight));
    glow += tint * pulse * (stroke * 1.5 + bloom) * shade;
    strokes += pulse * stroke * shade;
  }

  float lod = 1.0 - smoothstep(1.2, 4.0, spacing);
  float average = min(1.55 * uRatio / spacing, 1.0);
  lines = mix(lines, average, lod);
  glow = mix(glow, pulseColor * average * 0.3, lod);
  strokes = mix(strokes, average * 0.3, lod);
  body = mix(body, 1.0, lod) * 0.16;

  float fade = smoothstep(0.0, 0.78, r) * (1.0 - smoothstep(2.6, 4.6, r));

  // Limit opacity after tone mapping so even a click surge stays behind the text.
  float focus = smoothstep(0.48, 0.65, uv.x) * smoothstep(0.15, 0.37, uv.y);
  if (uResolution.x <= 650.0 * uRatio) {
    focus = smoothstep(0.59, 0.73, uv.y) * smoothstep(0.04, 0.55, uv.x);
  }
  float opacity = min(uOpacity, 0.15 + 0.85 * focus);

  if (uLight > 0.5) {
    float stroke = clamp(strokes * 1.6, 0.0, 1.0);
    float haze = min(length(glow) * 0.12, 0.25);
    float ink = min((lines * 0.26 + body * 0.2 + stroke + haze) * uBrightness, 1.0);
    ink *= fade * opacity;
    vec3 tone = mix(cable * 0.65, pulseColor * 0.32, min(stroke + haze * 2.0, 1.0));
    outColor = vec4(tone * ink, ink);
  } else {
    vec3 light = (cable * (lines * 0.12 + body * 0.35) + glow) * uBrightness * fade;
    vec3 mapped = (1.0 - exp(-light * 1.4)) * opacity;
    outColor = vec4(mapped, max(mapped.r, max(mapped.g, mapped.b)));
  }
}`;

function createProgram(gl) {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(program);
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('LightTunnel unavailable', gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  return program;
}

function runTunnel(layer, gl, program, layout) {
  const canvas = gl.canvas;
  const uniforms = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const { name } = gl.getActiveUniform(program, i);
    uniforms[name] = gl.getUniformLocation(program, name);
  }

  const events = new AbortController();
  const { signal } = events;
  const sections = [...document.querySelectorAll('[data-tunnel]')];
  const footer = document.querySelector('.site-footer');
  let observer;
  let target = scenes.hero;
  const current = { ...target };
  let initialScene = true;
  let lowPower = false;
  let viewportHeight;

  // Use a reading line instead of intersection ratios, which favour short sections.
  function observeSections(height) {
    observer?.disconnect();
    const visible = new Set();
    const line = Math.round(Math.min(height * .43, 320));
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      const first = sections.find(section => visible.has(section));
      // On tall screens, Contact may never reach the reading line.
      if (visible.has(footer)) target = scenes.contact;
      else if (first) target = scenes[first.dataset.tunnel];
      if (initialScene) {
        Object.assign(current, target);
        initialScene = false;
      }
    }, { rootMargin: `-${line}px 0px 0px` });
    sections.forEach(section => observer.observe(section));
    observer.observe(footer);
  }

  function resize({ width, height, x, y }) {
    lowPower = width <= 650 || matchMedia('(pointer: coarse)').matches;
    const budget = lowPower ? 280000 : 800000;
    const ratio = Math.min(devicePixelRatio, 1.5, Math.sqrt(budget / (width * height)));
    const bufferWidth = Math.max(1, Math.round(width * ratio));
    const bufferHeight = Math.max(1, Math.round(height * ratio));
    if (canvas.width !== bufferWidth) canvas.width = bufferWidth;
    if (canvas.height !== bufferHeight) canvas.height = bufferHeight;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.uResolution, canvas.width, canvas.height);
    gl.uniform1f(uniforms.uRatio, canvas.width / width);
    // WebGL measures from the bottom left. Use the actual rounded buffer dimensions.
    gl.uniform2f(uniforms.uCenter, x * canvas.width / width, (height - y) * canvas.height / height);
    if (viewportHeight !== height) {
      viewportHeight = height;
      observeSections(height);
    }
  }

  const prefersLight = matchMedia('(prefers-color-scheme: light)');
  function syncTheme() {
    const owner = layer.closest('[data-theme], .light, .dark');
    const scheme = getComputedStyle(layer).colorScheme;
    const light = owner ? owner.dataset.theme === 'light' || owner.classList.contains('light')
      : scheme === 'light' || (scheme.includes('light') && prefersLight.matches);
    gl.uniform1f(uniforms.uLight, light ? 1 : 0);
  }
  const themes = new MutationObserver(syncTheme);
  for (const root of [document.documentElement, document.body]) {
    themes.observe(root, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] });
  }
  prefersLight.addEventListener('change', syncTheme, { signal });
  syncTheme();

  let surgeAge = 3;
  document.querySelector('.hero').addEventListener('click', event => {
    if (event.detail > 0) surgeAge = 0;
  }, { passive: true, signal });

  let frameId = 0;
  let last = 0, elapsed = 0;
  function frame(now) {
    frameId = requestAnimationFrame(frame);
    const fps = lowPower ? 24 : 30;
    if (last && now - last < 1000 / fps - 1) return;
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    elapsed += dt;
    surgeAge += dt;

    const ease = 1 - Math.exp(-dt / .38);
    current.opacity += (target.opacity - current.opacity) * ease;
    current.brightness += (target.brightness - current.brightness) * ease;
    const surge = surgeAge < 2.4 ? Math.min(1, surgeAge / .12) * Math.exp(-surgeAge * 1.1) : 0;
    gl.uniform3f(uniforms.uSurge, -.6 + surgeAge * 2.6, surge, .22);
    gl.uniform1f(uniforms.uTime, elapsed * pulseSpeed);
    gl.uniform1f(uniforms.uBrightness, current.brightness);
    gl.uniform1f(uniforms.uOpacity, current.opacity);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function updateVisibility() {
    cancelAnimationFrame(frameId);
    last = 0;
    if (!document.hidden) frameId = requestAnimationFrame(frame);
  }

  resize(layout);
  document.addEventListener('visibilitychange', updateVisibility, { signal });
  layer.classList.add('is-ready');
  updateVisibility();

  function stop() {
    cancelAnimationFrame(frameId);
    events.abort();
    observer.disconnect();
    themes.disconnect();
    layer.classList.remove('is-ready');
    gl.deleteProgram(program);
  }
  return { resize, stop };
}

function setupLightTunnel(layer) {
  const card = document.querySelector('.hero .profile-card');
  if (!layer || !card) return;
  const canvas = layer.querySelector('canvas');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let renderer;
  let layout;

  function measure() {
    const rect = card.getBoundingClientRect();
    // Undo the viewport's scroll offset, including on a deep link or a mid-page resize.
    const x = rect.left + window.scrollX + rect.width / 2;
    const y = rect.top + window.scrollY + rect.height / 2;
    const width = layer.clientWidth, height = layer.clientHeight;
    if (layout && width === layout.width && height === layout.height && x === layout.x && y === layout.y) return;
    layout = { width, height, x, y };
    layer.style.setProperty('--tunnel-x', x + 'px');
    layer.style.setProperty('--tunnel-y', y + 'px');
    renderer?.resize(layout);
  }

  function stop() {
    renderer?.stop();
    renderer = null;
  }

  function start() {
    stop();
    if (reduced.matches || !('IntersectionObserver' in window)) return;
    const gl = canvas.getContext('webgl2', {
      alpha: true, premultipliedAlpha: true, antialias: false,
      depth: false, stencil: false, powerPreference: 'low-power',
    });
    if (!gl || gl.isContextLost()) return;
    const program = createProgram(gl);
    if (program) renderer = runTunnel(layer, gl, program, layout);
  }

  // Layout changes can shift the wrapper. Tilt and parallax only transform its descendants.
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(measure);
    for (const element of [layer, document.querySelector('.site-header'), card.closest('.hero'), card]) {
      observer.observe(element);
    }
  } else {
    window.addEventListener('resize', measure);
  }
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    stop();
  });
  canvas.addEventListener('webglcontextrestored', start);
  reduced.addEventListener('change', start);
  measure();
  start();
}

setupLightTunnel(document.querySelector('.light-tunnel'));
