// React Bits LetterGlitch, adapted for the portfolio's single fixed canvas.
const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ!@#$&*()-_+=/[]{};:<>.,0123456789';
const fontSize = 14;
const density = 0.7;
const baseOpacity = 0.08;
const glitchAmount = 0.3;
const speed = 0.6;
const flow = 0.3;
const cursorRadius = 120;

const vertex = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const fragment = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uAtlas, uState;
uniform ivec2 uCell;
uniform vec2 uResolution;
uniform vec3 uBase, uBackground, uColors[3], uPointer;
uniform float uTime, uFlow, uOpacity, uRadius;
out vec4 outColor;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 w = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), w.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1)), w.x), w.y);
}

void main() {
  ivec2 q = ivec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  ivec2 cell = q / uCell;
  vec4 state = texelFetch(uState, cell, 0);
  int glyph = int(state.r * 255.0 + 0.5);
  ivec2 texel = ivec2(glyph * uCell.x, 0) + q - cell * uCell;
  float coverage = texelFetch(uAtlas, texel, 0).a;
  vec3 color = uBackground;
  if (coverage > 0.0) {
    vec2 center = vec2(cell * uCell) + vec2(uCell) * 0.5;
    float seed = hash(vec2(cell) + 17.0);
    float rest = state.g * uOpacity * (0.8 + 0.2 * sin(uTime * (0.5 + 1.2 * seed) + seed * 40.0));
    vec2 p = center / (max(uResolution.x, uResolution.y) * 0.32);
    float n = 0.65 * noise(p + uTime * vec2(0.05, 0.03)) + 0.35 * noise(p * 2.03 - uTime * vec2(0.04, -0.06));
    rest *= mix(1.0, 0.1 + 1.7 * smoothstep(0.25, 0.8, n), uFlow);
    float d = length(center - uPointer.xy) / uRadius;
    float f = max(0.0, 1.0 - d * d);
    rest = mix(rest, uOpacity * 2.0 * step(0.004, state.g), f * f * uPointer.z);
    vec3 tint = uColors[int(state.a * 255.0 + 0.5)];
    // Limit peak contrast behind foreground text.
    color = mix(mix(uBackground, uBase, rest), tint, state.b * 0.18);
  }
  outColor = vec4(mix(uBackground, color, coverage), 1.0);
}`;

function letterGlitch(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, stencil: false });
  if (!gl) return; // The existing charcoal page background remains visible.

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  const uniform = name => gl.getUniformLocation(program, name);
  const theme = getComputedStyle(document.documentElement);
  const rgb = hex => hex.trim().slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255);
  gl.uniform3fv(uniform('uBackground'), rgb(theme.getPropertyValue('--background')));
  gl.uniform3fv(uniform('uBase'), rgb(theme.getPropertyValue('--muted')));
  gl.uniform3fv(uniform('uColors[0]'), [theme.getPropertyValue('--accent'), '#B1B4FF', '#FFFFFF'].flatMap(rgb));
  gl.uniform1f(uniform('uOpacity'), baseOpacity);
  gl.uniform1f(uniform('uFlow'), flow);
  const timeLocation = uniform('uTime');
  const pointerLocation = uniform('uPointer');

  for (const [unit, name] of ['uAtlas', 'uState'].entries()) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.uniform1i(uniform(name), unit);
  }

  const coarse = matchMedia('(pointer: coarse)');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const glyph = () => Math.floor(Math.random() * characters.length);
  const active = new Map();
  let cols = 0, rows = 0, ratio, cellW, cellH;
  let data = new Uint8Array();
  let dirtySize = true;

  function resize() {
    dirtySize = false;
    const scale = Math.min(devicePixelRatio, coarse.matches ? 1 : 1.5);
    const width = Math.ceil(canvas.clientWidth * scale);
    const height = Math.ceil(canvas.clientHeight * scale);
    if (width === canvas.width && height === canvas.height && scale === ratio) return;
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
    gl.uniform2f(uniform('uResolution'), width, height);
    if (scale !== ratio) {
      ratio = scale;
      const size = fontSize * ratio;
      cellW = Math.ceil(size * 1.2);
      cellH = Math.ceil(size * 1.55);
      const atlas = document.createElement('canvas');
      atlas.width = cellW * characters.length;
      atlas.height = cellH;
      const ctx = atlas.getContext('2d');
      ctx.font = size + 'px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      Array.from(characters).forEach((ch, i) => ctx.fillText(ch, (i + 0.5) * cellW, cellH / 2));
      gl.activeTexture(gl.TEXTURE0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
      gl.activeTexture(gl.TEXTURE1);
      gl.uniform2i(uniform('uCell'), cellW, cellH);
      gl.uniform1f(uniform('uRadius'), cursorRadius * ratio);
    }

    // Keep existing cells anchored when mobile browser controls change height.
    const nextCols = Math.ceil(width / cellW);
    const nextRows = Math.ceil(height / cellH);
    if (nextCols === cols && nextRows === rows) return;
    const next = new Uint8Array(nextCols * nextRows * 4);
    for (let i = 0; i < nextCols * nextRows; i++) {
      const x = i % nextCols, y = Math.floor(i / nextCols);
      if (x < cols && y < rows) {
        const offset = (y * cols + x) * 4;
        next[i * 4] = data[offset];
        next[i * 4 + 1] = data[offset + 1];
      } else {
        next[i * 4] = glyph();
        next[i * 4 + 1] = Math.random() < density ? 140 + Math.random() * 115 : 0;
      }
    }
    data = next;
    cols = nextCols;
    rows = nextRows;
    active.clear();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  }

  let time = 0, restCarry = 0, glitchCarry = 0;
  let x = 0, y = 0, targetX = 0, targetY = 0, presence = 0, inside = false;
  function update(dt) {
    time += dt * speed;
    const follow = 1 - Math.exp(-dt / 0.07);
    x += (targetX - x) * follow;
    y += (targetY - y) * follow;
    presence += (Number(inside) - presence) * (1 - Math.exp(-dt / 0.25));
    const count = cols * rows;
    restCarry += count * 0.2 * speed * dt;
    for (; restCarry >= 1; restCarry--) data[Math.floor(Math.random() * count) * 4] = glyph();
    glitchCarry += count * glitchAmount ** 1.6 * 0.1 * speed * dt;
    for (; glitchCarry >= 1; glitchCarry--) {
      const start = Math.floor(Math.random() * count);
      const length = Math.random() < 0.24 ? 2 + Math.floor(Math.random() * 7) : 1;
      const tint = Math.floor(Math.random() * 3);
      for (let k = 0; k < Math.min(length, cols - start % cols); k++) {
        const offset = (start + k) * 4;
        if (active.has(offset)) continue;
        data[offset + 3] = tint;
        active.set(offset, { age: -k * 0.028, peak: 0.45 + Math.random() * 0.55,
          hold: 0.04 + Math.random() * 0.26, fade: 0.45 + Math.random() * 0.6, wait: 0 });
      }
    }
    for (const [offset, spark] of active) {
      spark.age += dt * speed;
      if (spark.age < 0) continue;
      const heat = spark.peak * (1 - Math.exp(-spark.age / 0.05)) *
        Math.exp(-4 * Math.max(0, spark.age - spark.hold) / spark.fade);
      spark.wait -= dt * speed;
      if (spark.wait <= 0) {
        data[offset] = glyph();
        spark.wait = 0.045 + 0.45 * (1 - heat) ** 2;
      }
      data[offset + 2] = Math.round(heat * 255);
      if (spark.age > spark.hold && heat < 0.012) {
        data[offset + 2] = 0;
        active.delete(offset);
      }
    }
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, data);
  }

  let raf = 0, last = 0;
  function wake() {
    if (!raf && !document.hidden && !gl.isContextLost()) raf = requestAnimationFrame(frame);
  }
  function frame(now) {
    raf = 0;
    if (document.hidden || gl.isContextLost()) return;
    if (dirtySize) resize();
    else if (last && now - last < (coarse.matches ? 49 : 32)) return wake();
    if (!motion.matches) update(last ? Math.min((now - last) / 1000, 0.1) : 0);
    last = now;
    gl.uniform1f(timeLocation, time);
    gl.uniform3f(pointerLocation, x * ratio, y * ratio, presence);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!motion.matches) wake();
  }

  window.addEventListener('pointermove', event => {
    if (motion.matches || event.pointerType === 'touch') return;
    targetX = event.clientX;
    targetY = event.clientY;
    if (presence < 0.02) { x = targetX; y = targetY; }
    inside = true;
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { inside = false; });
  document.addEventListener('visibilitychange', () => { last = 0; wake(); });
  motion.addEventListener('change', () => {
    last = presence = 0;
    inside = false;
    wake();
  });
  new ResizeObserver(() => { dirtySize = true; wake(); }).observe(canvas);
  wake();
}

letterGlitch(document.querySelector('.letter-glitch canvas'));
