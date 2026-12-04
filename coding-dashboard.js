const DAY = 86_400_000;
const STALE_AFTER = 12 * 60 * 60 * 1000;
const STORAGE_KEY = 'portfolio-static-coding-stats-v1';
const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const PLATFORMS = { leetcode: 'LeetCode', codeforces: 'Codeforces' };
const dateLabel = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });
const monthLabel = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });
const numberLabel = new Intl.NumberFormat();
const indiaDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' });
const isStale = (time) => !time || Date.now() - Date.parse(time) >= STALE_AFTER;
const dateKey = (date) => date.toISOString().slice(0, 10);

function loadSnapshot() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

function calendarRange() {
  const today = new Date(`${indiaDate.format(new Date())}T00:00:00Z`);
  const year = today.getUTCFullYear() - 1;
  const month = today.getUTCMonth();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const start = Date.UTC(year, month, Math.min(today.getUTCDate(), daysInMonth)) + DAY;
  return { start, end: today.getTime() };
}

function animateNumber(element, value, recorded, motion) {
  const target = value === null ? recorded : numberLabel.format(value);
  if (element.dataset.target === target) return;
  element.dataset.target = target;
  const from = element.dataset.displayed === undefined ? 0 : Number(element.dataset.displayed);
  if (value === null || !motion.matches || from === value) {
    element.textContent = target;
    element.dataset.displayed = value ?? '0';
    return;
  }
  const start = performance.now();
  function tick(now) {
    if (element.dataset.target !== target) return;
    const progress = motion.matches ? Math.min(1, Math.max(0, (now - start) / 520)) : 1;
    const current = Math.round(from + (value - from) * (1 - (1 - progress) ** 3));
    element.dataset.displayed = current;
    element.textContent = numberLabel.format(current);
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function drawDonut(layer, solved, tooltip, animate) {
  const key = JSON.stringify(solved);
  if (layer.dataset.chart === key) return;
  layer.dataset.chart = key;
  layer.replaceChildren();
  if (!solved?.breakdown || !solved.total) return;

  let offset = 0;
  for (const difficulty of DIFFICULTIES) {
    const count = solved.breakdown[difficulty];
    if (!count) continue;
    const share = count / solved.total * 100;
    const arc = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    const dash = `${share} ${100 - share}`;
    const label = `${difficulty} · ${numberLabel.format(count)} solved (${Number(share.toFixed(2))}%)`;
    arc.setAttribute('class', `practice-donut-arc practice-${difficulty.toLowerCase()}`);
    arc.setAttribute('cx', '64');
    arc.setAttribute('cy', '64');
    arc.setAttribute('r', '55');
    arc.setAttribute('pathLength', '100');
    arc.setAttribute('stroke-dasharray', dash);
    arc.setAttribute('stroke-dashoffset', -offset);
    arc.setAttribute('tabindex', '0');
    arc.setAttribute('role', 'img');
    arc.setAttribute('aria-label', label);
    arc.dataset.tooltip = label;
    layer.append(arc);
    if (animate) {
      arc.animate([{ strokeDasharray: '0 100' }, { strokeDasharray: dash }],
        { duration: 650, delay: 3 * offset, easing: 'cubic-bezier(.2,.65,.3,1)', fill: 'backwards' });
    }
    offset += share;
  }
  tooltip.hidden = true;
}

function renderCalendar(grid, coverage, state, filter, loading) {
  const { start, end } = calendarRange();
  const firstDay = new Date(start).getUTCDay();
  const count = Math.round((end - start) / DAY) + 1;
  const selected = filter === 'all' ? Object.keys(PLATFORMS) : [filter];
  const stats = Object.fromEntries(selected.map((platform) => [platform, { days: 0, cached: false }]));
  const weeks = Math.ceil((firstDay + count) / 7);
  grid.style.setProperty('--weeks', weeks);
  let hasUnknownDays = false;
  const fragment = document.createDocumentFragment();
  let lastLabel = -4;

  for (let index = 0; index < count; index += 1) {
    const date = new Date(start + index * DAY);
    const day = dateKey(date);
    const year = date.getUTCFullYear();
    const week = Math.floor((firstDay + index) / 7) + 1;
    if ((index === 0 || date.getUTCDate() === 1) && week - lastLabel >= 3) {
      const month = document.createElement('span');
      month.className = 'practice-month';
      month.style.gridColumn = `${week} / ${Math.min(week + 3, weeks + 1)}`;
      month.textContent = monthLabel.format(date);
      month.setAttribute('aria-hidden', 'true');
      fragment.append(month);
      lastLabel = week;
    }

    const available = [];
    let submissions = 0;
    for (const platform of selected) {
      const calendar = platform === 'leetcode' ? state.leetcode?.calendars?.[year] : state.codeforces?.history?.calendar;
      if (!calendar || day > calendar.through || (calendar.from && day < calendar.from)) continue;
      available.push(PLATFORMS[platform]);
      submissions += calendar.days[day] ?? 0;
      stats[platform].days += 1;
      const updated = platform === 'leetcode' ? calendar.lastSuccessfulAt : state.codeforces.history.lastSuccessfulAt;
      stats[platform].cached ||= isStale(updated) || isSaved(state, updated);
    }

    hasUnknownDays ||= !available.length;
    const cell = document.createElement(loading ? 'span' : 'button');
    cell.className = 'practice-cell';
    cell.style.gridColumn = week;
    cell.style.gridRow = date.getUTCDay() + 2;
    if (!loading) {
      cell.type = 'button';
      cell.tabIndex = index === count - 1 ? 0 : -1;
      cell.dataset.dayIndex = index;
      cell.dataset.level = available.length
        ? submissions === 0 ? 0 : submissions <= 2 ? 1 : submissions <= 5 ? 2 : submissions <= 9 ? 3 : 4
        : 'unknown';
      const details = available.length
        ? `${numberLabel.format(submissions)} submission${submissions === 1 ? '' : 's'}${available.length < selected.length ? ` · ${available.join(' + ')} only` : ''}`
        : 'Data unavailable';
      const label = `${dateLabel.format(date)} · ${details}`;
      cell.dataset.tooltip = label;
      cell.setAttribute('aria-label', label);
    }
    fragment.append(cell);
  }

  grid.replaceChildren(fragment);
  grid.setAttribute('aria-busy', String(loading));
  if (loading) {
    coverage.textContent = 'Loading activity…';
    return;
  }
  const source = selected.map((platform) => {
    const { days, cached } = stats[platform];
    if (!days) return `${PLATFORMS[platform]} unavailable`;
    const flags = [days < count && 'partial', cached && 'saved'].filter(Boolean);
    return `${PLATFORMS[platform]}${flags.length ? ` (${flags.join(', ')})` : ''}`;
  });
  const zones = selected.filter(platform => stats[platform].days).map(platform =>
    `${PLATFORMS[platform]} ${platform === 'leetcode' ? 'UTC dates' : 'IST dates'}`);
  const complete = selected.every(platform => stats[platform].days === count && !stats[platform].cached);
  coverage.textContent = [
    source.join(complete ? ' + ' : ' · '),
    hasUnknownDays && 'Dashed cells lack data',
    zones.join(' / '),
  ].filter(Boolean).join(' · ');
}

function isSaved(snapshot, time) {
  return Boolean(time && time < snapshot.freshness?.lastSuccessfulAt);
}

export function setupCodingDashboard(fetchJson) {
  const section = document.getElementById('experience');
  const find = (id) => document.getElementById(id);
  const grid = find('practice-calendar');
  const scroll = grid.parentElement;
  const coverage = find('practice-coverage');
  const filterButtons = [...section.querySelectorAll('[data-platform]')];
  const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
  const tooltip = find('practice-tooltip');
  const chart = find('practice-donut-segments');
  let activeCell;
  let filter = 'all';
  let snapshot = loadSnapshot();
  let loading = snapshot.schemaVersion !== 1;
  let offline = false;
  let visible = !('IntersectionObserver' in window);
  let chartVisible = visible;
  let chartStarted = false;

  function showTooltip(target) {
    activeCell = target;
    tooltip.textContent = target.dataset.tooltip;
    tooltip.hidden = false;
    const anchor = target.getBoundingClientRect();
    const width = tooltip.offsetWidth;
    const left = Math.max(8, Math.min(innerWidth - width - 8, anchor.left + (anchor.width - width) / 2));
    const above = anchor.top - tooltip.offsetHeight - 7;
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${above >= 4 ? above : anchor.bottom + 7}px`;
  }

  for (const [enter, leave] of [['pointerover', 'pointerout'], ['focusin', 'focusout']]) {
    section.addEventListener(enter, ({ target }) => {
      const cell = target.closest('[data-tooltip]');
      if (cell) showTooltip(cell);
    });
    section.addEventListener(leave, ({ target }) => {
      if (target === activeCell) tooltip.hidden = true;
    });
  }
  window.addEventListener('scroll', () => { tooltip.hidden = true; }, true);
  window.addEventListener('resize', () => { tooltip.hidden = true; });

  grid.addEventListener('keydown', (event) => {
    const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[event.key];
    if (!step || !event.target.matches('.practice-cell')) return;
    event.preventDefault();
    const next = grid.querySelector(`[data-day-index="${Number(event.target.dataset.dayIndex) + step}"]`);
    if (next) {
      event.target.tabIndex = -1;
      next.tabIndex = 0;
      next.focus();
      showTooltip(next);
    }
  });

  function renderActivity() {
    const index = grid.contains(document.activeElement) ? document.activeElement.dataset.dayIndex : null;
    tooltip.hidden = true;
    renderCalendar(grid, coverage, snapshot, filter, loading);
    if (index != null) {
      const cell = grid.querySelector(`[data-day-index="${index}"]`);
      if (cell) {
        grid.querySelector('[tabindex="0"]').tabIndex = -1;
        cell.tabIndex = 0;
        cell.focus({ preventScroll: true });
      }
    }
  }

  function renderChart() {
    if (!chartVisible) return;
    const solved = snapshot.leetcode?.solved;
    const animate = !chartStarted && motion.matches && typeof chart.animate === 'function';
    drawDonut(chart, solved, tooltip, animate);
    chartStarted ||= Boolean(solved?.breakdown && solved.total);
  }

  function renderStats() {
    section.classList.toggle('practice-loading', loading);
    const solved = snapshot.leetcode?.solved;
    const history = snapshot.codeforces?.history;
    const profile = snapshot.codeforces?.profile;
    const lc = solved?.total ?? null;
    const cf = history?.total ?? null;
    const combined = lc !== null && cf !== null ? lc + cf : null;
    const setCount = (id, value) => {
      const node = find(id);
      if (visible && !loading) animateNumber(node, value, '—', motion);
      else node.textContent = value === null ? '—' : numberLabel.format(value);
    };
    setCount('total-solved-count', combined);
    setCount('leetcode-count', lc);
    setCount('codeforces-count', cf);

    const notes = [];
    const missing = [lc === null && 'LeetCode', cf === null && 'Codeforces'].filter(Boolean);
    const old = [solved && (isStale(solved.lastSuccessfulAt) || isSaved(snapshot, solved.lastSuccessfulAt)) && 'LeetCode',
      history && (isStale(history.lastSuccessfulAt) || isSaved(snapshot, history.lastSuccessfulAt)) && 'Codeforces'].filter(Boolean);
    if (missing.length) notes.push(`Counts unavailable · ${missing.join(' + ')}`);
    if (offline && snapshot.schemaVersion === 1) notes.push('Showing saved data');
    else if (old.length) notes.push(`Saved counts · ${old.join(' + ')}`);
    if (profile && (isStale(profile.lastSuccessfulAt) || isSaved(snapshot, profile.lastSuccessfulAt)) && !offline) {
      notes.push('Saved ratings');
    }
    const source = find('practice-source');
    source.textContent = notes.join(' · ');
    source.hidden = loading || !notes.length;

    for (const difficulty of DIFFICULTIES) {
      const value = solved?.breakdown?.[difficulty];
      find(`leetcode-${difficulty.toLowerCase()}`).textContent = value == null ? '—' : numberLabel.format(value);
    }
    for (const [id, value] of [
      ['codeforces-rating', profile?.rating],
      ['codeforces-max-rating', profile?.maxRating],
      ['codeforces-rank', profile?.rank],
    ]) find(id).textContent = typeof value === 'number' ? numberLabel.format(value) : value ?? '—';
    renderChart();
  }

  async function refresh() {
    try {
      const dataUrl = new URL('./data/coding-stats.json', import.meta.url);
      const data = await fetchJson(dataUrl, { cache: 'no-cache' });
      if (data?.schemaVersion !== 1 || !Number.isFinite(Date.parse(data.freshness?.lastSuccessfulAt))) {
        throw new Error('Invalid coding statistics cache');
      }
      if (!snapshot.freshness || data.freshness.lastSuccessfulAt >= snapshot.freshness.lastSuccessfulAt) {
        snapshot = data;
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
        } catch {
          // The fetched cache can still be used when storage is disabled.
        }
      }
    } catch {
      offline = true;
    } finally {
      loading = false;
      renderStats();
      renderActivity();
    }
  }

  for (const button of filterButtons) {
    button.addEventListener('click', () => {
      filter = button.dataset.platform;
      for (const option of filterButtons) option.setAttribute('aria-pressed', String(option === button));
      renderActivity();
    });
  }

  if (!visible) {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        if (entry.target === chart.ownerSVGElement) {
          chartVisible = true;
          renderChart();
        } else {
          visible = true;
          section.classList.add('practice-visible');
          renderStats();
        }
      }
    }, { threshold: 0.15 });
    observer.observe(chart.ownerSVGElement);
    observer.observe(section.querySelector('.practice-summary'));
  }

  renderStats();
  renderActivity();
  scroll.scrollLeft = scroll.scrollWidth;
  refresh();
}
