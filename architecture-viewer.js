// Local icons keep the diagram usable even if the portfolio's icon fonts are blocked.
const paths = {
  network: 'M9 3h6v5H9zM12 8v4M5 16v-4h14v4M2 16h6v5H2zM16 16h6v5h-6z',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  pan: 'M12 2v20M9 5l3-3 3 3M9 19l3 3 3-3M2 12h20M5 9l-3 3 3 3M19 9l3 3-3 3',
  fit: 'M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5M8 9h8v6H8z',
  reset: 'M3 4v6h6M3 10a9 9 0 1 1 2 8',
  expand: 'M14 3h7v7M21 3l-7 7M10 21H3v-7M3 21l7-7',
  close: 'M5 5l14 14M5 19 19 5',
  idea: 'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9zM10 21h4',
  next: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 16V8l10 12M16 8v5',
  server: 'M3 3h18v7H3zM3 14h18v7H3zM7 6.5h.1M7 17.5h.1M11 6.5h5M11 17.5h5',
  transfer: 'M3 7h18l-4-4m4 4-4 4M21 17H3l4 4m-4-4 4-4',
  report: 'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6M9 16h4',
  database: 'M3 6a9 4 0 1 0 18 0 9 4 0 1 0-18 0v12a9 4 0 0 0 18 0V6M3 12a9 4 0 0 0 18 0',
  calculator: 'M5 2h14v20H5zM9 6h6M9 10h.1M12 10h.1M15 10h.1M9 14h.1M12 14h.1M15 14v4M9 18h.1M12 18h.1',
  mail: 'M2 5h20v14H2zM2 5l10 8L22 5',
  browser: 'M2 4h20v16H2zM2 9h20M6 6.5h.1M9 6.5h.1',
  board: 'M3 4h7v11H3zM14 4h7v7h-7zM14 15h7v5h-7z',
  mongo: 'M12 2c7 7 7 13 0 18C5 15 5 9 12 2ZM12 10v12',
  cache: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  flask: 'M8 3h8M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M8 14h8',
  search: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6M7 10h6M10 7v6',
  fastapi: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M14 5l-7 8h5l-1 6 6-9h-5z',
  tree: 'M12 7v5m-7 4v-4h14v4M9 4a3 3 0 1 0 6 0 3 3 0 1 0-6 0M2 19a3 3 0 1 0 6 0 3 3 0 1 0-6 0M16 19a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  chat: 'M3 4h18v13H9l-6 4zM7 9h10M7 13h6',
  chart: 'M12 2v20M12 6h8M12 10H4M12 14h5M12 18H7',
};
const images = { react: 'react', gemini: 'googlegemini', python: 'python' };

function icon(name) {
  if (images[name]) return `<img src="assets/${images[name]}.svg" alt="">`;
  return `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`;
}

const clamp = (n, limit) => Math.max(-limit, Math.min(n, limit));

export class ArchitectureViewer {
  constructor(host, project, diagram) {
    this.host = host;
    this.diagram = diagram;
    this.events = new AbortController();
    const root = this.root = document.createElement('section');
    root.className = 'architecture-viewer';
    root.setAttribute('aria-label', project + ' system architecture');
    root.innerHTML = `
      <div class="architecture-header">
        <div class="architecture-title">${icon('network')}<strong>System architecture</strong><span></span></div>
        <div class="architecture-tools" role="group" aria-label="Diagram controls"></div>
      </div>
      <div class="architecture-stage" tabindex="0" role="group" aria-label="Diagram. Use arrow keys to pan and plus or minus to zoom.">
        <div class="architecture-graph">
          <svg class="architecture-edges" aria-hidden="true"></svg>
        </div>
      </div>
      <div class="architecture-notes">
        <div aria-live="polite" aria-atomic="true"><strong></strong><p></p></div>
        <div><strong>${icon('idea')}Design decision</strong><p></p></div>
      </div>`;
    root.querySelector('.architecture-title span').textContent = project;
    root.querySelector('.architecture-notes div:last-child p').textContent = diagram.decision;
    this.stage = root.querySelector('.architecture-stage');
    this.graph = root.querySelector('.architecture-graph');
    this.layers = [];
    for (const [id, node] of Object.entries(diagram.nodes)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'architecture-node';
      button.dataset.node = id;
      button.dataset.icon = node.icon;
      const outgoing = diagram.connections.filter(([from]) => from === id);
      if (outgoing.length) {
        button.setAttribute('aria-description', outgoing.map(([, to, label]) =>
          `${label} → ${diagram.nodes[to].title}`).join('. '));
      }
      button.innerHTML = `<span>${icon(node.icon)}</span><strong></strong><small></small>`;
      button.querySelector('strong').textContent = node.title;
      button.querySelector('small').textContent = node.subtitle;
      button.addEventListener('click', () => this.inspect(id));
      button.addEventListener('focus', () => {
        if (button.matches(':focus-visible') && this.zoom > 1) {
          this.pan((this.width / 2 - this.positions[id].x) * this.scale,
            (this.height / 2 - this.positions[id].y) * this.scale);
        }
      });
      (this.layers[node.layer] ??= []).push(id);
      this.graph.append(button);
    }
    this.controls();
    this.enablePan();
    host.replaceChildren(root);
    this.reset();
    if (window.ResizeObserver) {
      this.resize = new ResizeObserver(() => this.layout());
      this.resize.observe(this.stage);
    } else {
      window.addEventListener('resize', () => this.layout(), { signal: this.events.signal });
    }
  }

  controls() {
    const tools = this.root.querySelector('.architecture-tools');
    function control(name, label, action) {
      const button = document.createElement('button');
      button.type = 'button';
      button.title = label;
      button.setAttribute('aria-label', label);
      button.innerHTML = icon(name);
      button.addEventListener('click', action);
      tools.append(button);
      return button;
    }
    this.minus = control('minus', 'Zoom out', () => this.setZoom(this.zoom - .25));
    this.percent = document.createElement('span');
    tools.append(this.percent);
    this.plus = control('plus', 'Zoom in', () => this.setZoom(this.zoom + .25));
    this.move = control('pan', 'Pan mode', () => {
      const enabled = this.stage.toggleAttribute('data-pan');
      this.move.setAttribute('aria-pressed', String(enabled));
    });
    control('fit', 'Fit to view', () => this.setZoom(1, true));
    control('reset', 'Reset diagram', () => this.reset());
    this.expand = control('expand', 'View fullscreen', () => this.fullscreen());
    document.addEventListener('fullscreenchange', () => {
      this.fullscreenLabel(document.fullscreenElement === this.root);
    }, { signal: this.events.signal });
  }

  inspect(id) {
    const node = this.diagram.nodes[id];
    const detail = this.root.querySelector('.architecture-notes div');
    detail.querySelector('strong').innerHTML = icon(node.icon) + node.title;
    detail.querySelector('p').textContent = node.description;
    for (const button of this.graph.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.node === id));
    }
  }

  reset() {
    this.inspect('api');
    this.stage.removeAttribute('data-pan');
    this.move.setAttribute('aria-pressed', 'false');
    this.zoom = 1;
    this.layout();
  }

  // Layers run left to right on desktop and top to bottom on narrow screens.
  // Both the HTML buttons and SVG paths use the same unscaled coordinates.
  layout() {
    const { clientWidth: w, clientHeight: h } = this.stage;
    if (!w || !h) return;
    const style = getComputedStyle(this.stage);
    const vertical = style.getPropertyValue('--direction') === 'column';
    const bw = parseInt(style.getPropertyValue('--node-width'), 10);
    const bh = parseInt(style.getPropertyValue('--node-height'), 10);
    const spaces = this.layers.length - 1;
    const available = (w - this.layers.length * bw - 80) / spaces;
    const gap = vertical ? 40 : Math.min(112, Math.max(40, available));
    const across = vertical ? bw + 16 : bh + 56;
    const count = Math.max(...this.layers.map(layer => layer.length));
    const length = this.layers.length * (vertical ? bh : bw) + spaces * gap;
    const breadth = across * (count - 1) + (vertical ? bw : bh);
    this.width = vertical ? breadth : length;
    this.height = vertical ? length : breadth;
    this.graph.style.width = this.width + 'px';
    this.graph.style.height = this.height + 'px';
    this.positions = {};
    this.layers.forEach((layer, i) => layer.forEach((id, j) => {
      const main = i * (gap + (vertical ? bh : bw)) + (vertical ? bh : bw) / 2;
      const cross = breadth / 2 + (j - (layer.length - 1) / 2) * across;
      const x = vertical ? cross : main, y = vertical ? main : cross;
      this.positions[id] = { x, y };
      const button = this.graph.querySelector(`[data-node="${id}"]`);
      button.style.left = x - bw / 2 + 'px';
      button.style.top = y - bh / 2 + 'px';
    }));
    this.drawEdges(vertical, bw, bh);
    const pad = vertical ? 20 : 48;
    this.fit = Math.min((w - pad) / this.width, (h - pad) / this.height, 1.45);
    this.setZoom(1, true);
  }

  drawEdges(vertical, bw, bh) {
    const arrow = this.host.parentNode.id + '-arrow';
    const svg = this.graph.querySelector('svg');
    svg.innerHTML = `<defs>
      <marker id="${arrow}" orient="auto" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="10" refX="8" refY="5">
        <path d="M0 0L9 5 0 10 2 5Z" fill="var(--accent)"/>
      </marker>
    </defs>`;
    for (const [from, to, label] of this.diagram.connections) {
      const a = this.positions[from], b = this.positions[to];
      const x1 = a.x + (vertical ? 0 : bw / 2), y1 = a.y + (vertical ? bh / 2 : 0);
      const x2 = b.x - (vertical ? 0 : bw / 2 + 4), y2 = b.y - (vertical ? bh / 2 + 4 : 0);
      const mid = vertical ? (y1 + y2) / 2 : (x1 + x2) / 2;
      const curve = vertical ? `${x1} ${mid} ${x2} ${mid}` : `${mid} ${y1} ${mid} ${y2}`;
      const path = `M${x1} ${y1} C${curve} ${x2} ${y2}`;
      svg.insertAdjacentHTML('beforeend', `<g>
        <title>${label}</title>
        <path d="${path}" marker-end="url(#${arrow})"/>
        <path d="${path}" pathLength="100" class="architecture-flow"/>
      </g>`);
    }
  }

  setZoom(value, center = false) {
    this.zoom = Math.max(.5, Math.min(3, value));
    const previous = this.scale;
    this.scale = this.zoom * this.fit;
    this.percent.textContent = Math.round(this.zoom * 100) + '%';
    this.minus.disabled = this.zoom <= .5;
    this.plus.disabled = this.zoom >= 3;
    this.pan(center ? 0 : this.x * this.scale / previous, center ? 0 : this.y * this.scale / previous);
  }

  pan(x, y) {
    this.x = clamp(x, this.width * this.scale / 2);
    this.y = clamp(y, this.height * this.scale / 2);
    this.graph.style.transform = `translate(-50%, -50%) translate(${this.x}px, ${this.y}px) scale(${this.scale})`;
  }

  enablePan() {
    const stage = this.stage;
    let drag;
    stage.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      if (!stage.hasAttribute('data-pan') && (event.pointerType === 'touch' || event.target.closest('button'))) return;
      drag = { id: event.pointerId, x: event.clientX - this.x, y: event.clientY - this.y };
    });
    stage.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId || !event.buttons) return;
      const x = event.clientX - drag.x, y = event.clientY - drag.y;
      if (!stage.hasPointerCapture(event.pointerId)) {
        if (Math.hypot(x - this.x, y - this.y) < 5) return;
        stage.setPointerCapture(event.pointerId);
        stage.setAttribute('data-dragging', '');
      }
      this.pan(x, y);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      stage.addEventListener(type, event => {
        if (drag?.id !== event.pointerId || (type === 'lostpointercapture' && event.target !== stage)) return;
        drag = null;
        stage.removeAttribute('data-dragging');
      });
    }
    stage.addEventListener('keydown', event => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      switch (event.key) {
        case '+': case '=': this.setZoom(this.zoom + .25); break;
        case '-': this.setZoom(this.zoom - .25); break;
        case 'ArrowUp': this.pan(this.x, this.y - 32); break;
        case 'ArrowDown': this.pan(this.x, this.y + 32); break;
        case 'ArrowLeft': this.pan(this.x - 32, this.y); break;
        case 'ArrowRight': this.pan(this.x + 32, this.y); break;
        default: return;
      }
      event.preventDefault();
    });
  }

  fullscreenLabel(open) {
    this.expand.title = open ? 'Exit fullscreen' : 'View fullscreen';
    this.expand.setAttribute('aria-label', this.expand.title);
    this.expand.innerHTML = icon(open ? 'close' : 'expand');
  }

  async fullscreen() {
    if (document.fullscreenElement === this.root) return document.exitFullscreen();
    if (this.dialog?.open) return this.dialog.close();
    if (document.fullscreenEnabled) {
      try {
        await this.root.requestFullscreen();
        return;
      } catch { /* Embedded browsers may restrict native fullscreen. */ }
    }
    // A modal also works on phones without the Fullscreen API.
    const dialog = this.dialog = document.createElement('dialog');
    dialog.className = 'architecture-dialog';
    dialog.setAttribute('aria-label', this.root.getAttribute('aria-label'));
    dialog.append(this.root);
    this.host.append(dialog);
    dialog.addEventListener('close', () => {
      this.host.append(this.root);
      dialog.remove();
      this.fullscreenLabel(false);
      this.expand.focus({ preventScroll: true });
    }, { once: true });
    this.fullscreenLabel(true);
    dialog.showModal();
    this.expand.focus();
  }

  destroy() {
    this.events.abort();
    this.resize?.disconnect();
    this.dialog?.remove();
    this.root.remove();
  }
}
