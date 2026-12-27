/* BI toolkit: chart, tabel, kuis, data generator. Tanpa dependensi, jalan offline. */
const BI = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const $ = (s, r = document) => (typeof s === 'string' ? r.querySelector(s) : s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = c => (typeof c === 'string' ? document.querySelector(c) : c);
  const col = i => `var(--c${(i % 8) + 1})`;

  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k === 'style') e.style.cssText = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    kids.flat(9).forEach(c => { if (c != null && c !== false) e.append(c instanceof Node ? c : document.createTextNode(c)); });
    return e;
  }
  function S(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v == null) continue;
      if (k === 'fill' || k === 'stroke') e.style[k] = v;
      else if (k === 'style') e.style.cssText += v;
      else e.setAttribute(k, v);
    }
    if (parent) parent.appendChild(e);
    return e;
  }
  function T(parent, x, y, s, attrs) { const t = S('text', Object.assign({ x, y }, attrs), parent); t.textContent = s; return t; }

  /* ---------- format ---------- */
  const fmt = n => (n == null || isNaN(n) ? '-' : new Intl.NumberFormat('id-ID').format(Math.round(n * 100) / 100));
  const rp = n => 'Rp ' + fmt(Math.round(n));
  const pct = (n, d = 1) => (n == null || !isFinite(n) ? '-' : (n * 100).toFixed(d).replace('.', ',') + '%');
  const short = n => {
    const a = Math.abs(n);
    if (a >= 1e12) return (n / 1e12).toFixed(1).replace('.', ',') + ' T';
    if (a >= 1e9) return (n / 1e9).toFixed(1).replace('.', ',') + ' M';
    if (a >= 1e6) return (n / 1e6).toFixed(1).replace('.', ',') + ' jt';
    if (a >= 1e3) return (n / 1e3).toFixed(a >= 1e4 ? 0 : 1).replace('.', ',') + ' rb';
    return String(Math.round(n * 10) / 10).replace('.', ',');
  };
  const sum = a => a.reduce((x, y) => x + y, 0);
  const avg = a => (a.length ? sum(a) / a.length : 0);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function range(min, max, n = 5) {
    if (max === min) max = min + 1;
    const raw = (max - min) / n, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
    return { min: Math.floor(min / step + 1e-9) * step, max: Math.ceil(max / step - 1e-9) * step, step };
  }
  function groupBy(rows, key, valFn, agg = 'sum') {
    const m = new Map();
    rows.forEach(r => { const k = typeof key === 'function' ? key(r) : r[key]; if (!m.has(k)) m.set(k, []); m.get(k).push(valFn ? valFn(r) : 1); });
    return [...m].map(([k, v]) => ({ key: k, value: agg === 'avg' ? avg(v) : agg === 'count' ? v.length : sum(v), n: v.length }));
  }

  /* ---------- tooltip ---------- */
  let tipEl;
  function tip(e, html) {
    if (!tipEl) { tipEl = h('div', { id: 'tip' }); document.body.append(tipEl); }
    if (html == null) { tipEl.style.opacity = 0; return; }
    tipEl.innerHTML = html; tipEl.style.opacity = 1;
    const w = tipEl.offsetWidth, hh = tipEl.offsetHeight;
    let x = e.clientX + 14, y = e.clientY + 14;
    if (x + w > innerWidth - 8) x = e.clientX - w - 14;
    if (y + hh > innerHeight - 8) y = e.clientY - hh - 14;
    tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px';
  }
  const hover = (node, fn) => {
    node.addEventListener('mousemove', e => tip(e, typeof fn === 'function' ? fn() : fn));
    node.addEventListener('mouseleave', () => tip(null, null));
  };

  /* ---------- chart base ---------- */
  function prep(c) { c = el(c); c.classList.add('chart'); c.innerHTML = ''; return c; }
  function legend(items, hidden, redraw) {
    return h('div', { class: 'legend' }, items.map(it => h('button', { class: hidden.has(it.name) ? 'off' : '', onclick(ev) {
      if (hidden.has(it.name)) hidden.delete(it.name); else if (hidden.size < items.length - 1) hidden.add(it.name);
      ev.currentTarget.classList.toggle('off', hidden.has(it.name)); redraw();
    } }, h('i', { style: `background:${it.color}` }), it.name)));
  }
  function frame(o, W, H) {
    const svg = S('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.title || 'grafik' });
    if (o.title) T(svg, 0, 12, o.title, { class: 'ttl' });
    return svg;
  }

  function bar(c, o) {
    c = prep(c);
    const hidden = new Set(), holder = h('div'), f = o.fmt || short;
    const all = o.series.map((s, i) => ({ ...s, color: s.color || col(i) }));
    c.append(holder); if (all.length > 1) c.append(legend(all.map(s => ({ name: s.name, color: s.color })), hidden, draw));
    function draw() {
      holder.innerHTML = '';
      const W = 640, H = o.height || 300, m = { t: o.title ? 28 : 14, r: 14, b: o.rot ? 56 : 30, l: 54 };
      const vis = all.filter(s => !hidden.has(s.name)), n = o.labels.length, k = vis.length;
      const stacked = o.stacked;
      let mx = 0, mn = 0;
      o.labels.forEach((_, i) => {
        if (stacked) { mx = Math.max(mx, sum(vis.map(s => Math.max(0, s.data[i] || 0)))); mn = Math.min(mn, sum(vis.map(s => Math.min(0, s.data[i] || 0)))); }
        else vis.forEach(s => { mx = Math.max(mx, s.data[i] || 0); mn = Math.min(mn, s.data[i] || 0); });
      });
      if (o.target) mx = Math.max(mx, o.target);
      if (o.yMin != null) mn = o.yMin;
      const R = range(mn, mx), pw = W - m.l - m.r, ph = H - m.t - m.b;
      if (o.yMin != null) R.min = o.yMin; // sumbu terpotong harus tepat di yMin, bukan dibulatkan ke kelipatan step
      const clamp = v => Math.min(R.max, Math.max(R.min, v)), base = clamp(0); // batang berpangkal di dasar area plot
      const y = v => m.t + ph - ((v - R.min) / (R.max - R.min)) * ph;
      const svg = frame(o, W, H); holder.append(svg);
      const g = S('g', { class: 'grid' }, svg);
      for (let v = R.min; v <= R.max + 1e-9; v += R.step) { S('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v) }, g); T(svg, m.l - 7, y(v) + 4, f(v), { 'text-anchor': 'end' }); }
      const band = pw / n, gw = band * (o.gap == null ? 0.7 : o.gap), bw = stacked ? gw : gw / k;
      o.labels.forEach((lab, i) => {
        const x0 = m.l + band * i + (band - gw) / 2;
        const lx = m.l + band * i + band / 2;
        const t = T(svg, lx, H - m.b + 16, lab, { 'text-anchor': o.rot ? 'end' : 'middle' });
        if (o.rot) t.setAttribute('transform', `rotate(-35 ${lx} ${H - m.b + 16})`);
        let pos = 0, neg = 0;
        vis.forEach((s, j) => {
          const v = s.data[i] || 0; let ya, yb, xx = x0 + (stacked ? 0 : j * bw);
          if (stacked) { if (v >= 0) { ya = y(pos + v); yb = y(pos); pos += v; } else { ya = y(neg); yb = y(neg + v); neg += v; } }
          else { const cv = clamp(v); ya = y(Math.max(cv, base)); yb = y(Math.min(cv, base)); }
          const dim = (o.highlight != null && o.highlight !== i);
          const color = o.colorBy ? o.colorBy(i, v, lab) : s.color;
          const r = S('rect', { x: xx, y: ya, width: Math.max(1, bw - (stacked ? 0 : 2)), height: Math.max(0, yb - ya), rx: 3, fill: color, class: dim ? 'dim' : '', style: o.onClick ? 'cursor:pointer' : '' }, svg);
          hover(r, () => `<b>${lab}</b><br>${s.name}: ${(o.tipFmt || fmt)(v)}`);
          if (o.onClick) r.addEventListener('click', () => o.onClick(i, lab, s.name));
          if (o.values && !stacked && n * k <= 14) T(svg, xx + bw / 2 - 1, ya - 4, f(v), { 'text-anchor': 'middle', class: 'lbl' });
        });
      });
      if (o.target) { S('line', { x1: m.l, x2: W - m.r, y1: y(o.target), y2: y(o.target), stroke: 'var(--bad)', 'stroke-dasharray': '6 4', 'stroke-width': 2 }, svg); T(svg, W - m.r, y(o.target) - 5, o.targetLabel || 'Target', { 'text-anchor': 'end', fill: 'var(--bad)' }); }
      if (o.yTitle) T(svg, 0, m.t - 4, o.yTitle, {});
    }
    draw();
    return { redraw(p) { Object.assign(o, p || {}); if (p && p.series) { all.length = 0; p.series.forEach((s, i) => all.push({ ...s, color: s.color || col(i) })); } draw(); } };
  }

  function hbar(c, o) {
    c = prep(c);
    const f = o.fmt || short, W = 640, n = o.labels.length, rowH = o.rowH || 30;
    const ml = Math.min(200, Math.max(70, Math.max(...o.labels.map(l => String(l).length)) * 6.2));
    const H = n * rowH + 30 + (o.title ? 18 : 0), mt = o.title ? 24 : 6;
    const svg = frame(o, W, H); c.append(svg);
    const mx = Math.max(o.target || 0, ...o.data), R = range(0, mx), pw = W - ml - 60;
    const x = v => ml + (v / R.max) * pw;
    for (let v = 0; v <= R.max + 1e-9; v += R.step) { S('line', { x1: x(v), x2: x(v), y1: mt, y2: H - 18, stroke: 'var(--line)', 'stroke-dasharray': '3 3' }, svg); T(svg, x(v), H - 4, f(v), { 'text-anchor': 'middle' }); }
    o.labels.forEach((lab, i) => {
      const yy = mt + i * rowH + 3, v = o.data[i];
      T(svg, ml - 8, yy + rowH / 2 + 1, lab, { 'text-anchor': 'end' });
      const color = o.colorBy ? o.colorBy(i, v) : (o.color || col(0));
      const r = S('rect', { x: ml, y: yy, width: Math.max(1, x(v) - ml), height: rowH - 8, rx: 3, fill: color, class: o.highlight != null && o.highlight !== i ? 'dim' : '', style: o.onClick ? 'cursor:pointer' : '' }, svg);
      hover(r, () => `<b>${lab}</b><br>${(o.tipFmt || fmt)(v)}`);
      if (o.onClick) r.addEventListener('click', () => o.onClick(i, lab));
      T(svg, x(v) + 5, yy + rowH / 2 - 3, (o.valFmt || f)(v), { class: 'lbl' });
    });
    if (o.target) S('line', { x1: x(o.target), x2: x(o.target), y1: mt, y2: H - 18, stroke: 'var(--bad)', 'stroke-width': 2, 'stroke-dasharray': '6 4' }, svg);
  }

  function line(c, o) {
    c = prep(c);
    const hidden = new Set(), holder = h('div'), f = o.fmt || short;
    const all = o.series.map((s, i) => ({ ...s, color: s.color || col(i) }));
    c.append(holder); if (all.length > 1) c.append(legend(all.map(s => ({ name: s.name, color: s.color })), hidden, draw));
    function draw() {
      holder.innerHTML = '';
      const W = 640, H = o.height || 300, m = { t: o.title ? 28 : 14, r: 16, b: 30, l: 54 };
      const vis = all.filter(s => !hidden.has(s.name)), n = o.labels.length;
      const vals = vis.flatMap(s => s.data.filter(v => v != null));
      let mn = o.zero ? 0 : Math.min(...vals), mx = Math.max(...vals);
      if (o.yMin != null) mn = o.yMin; if (o.target) mx = Math.max(mx, o.target);
      const R = range(mn, mx), pw = W - m.l - m.r, ph = H - m.t - m.b;
      const x = i => m.l + (n === 1 ? pw / 2 : (i / (n - 1)) * pw), y = v => m.t + ph - ((v - R.min) / (R.max - R.min)) * ph;
      const svg = frame(o, W, H); holder.append(svg);
      const g = S('g', { class: 'grid' }, svg);
      for (let v = R.min; v <= R.max + 1e-9; v += R.step) { S('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v) }, g); T(svg, m.l - 7, y(v) + 4, f(v), { 'text-anchor': 'end' }); }
      const every = Math.ceil(n / (o.maxLabels || 12));
      o.labels.forEach((lab, i) => { if (i % every === 0) T(svg, x(i), H - m.b + 16, lab, { 'text-anchor': 'middle' }); });
      vis.forEach(s => {
        let d = '', started = false, first = null, last = null;
        s.data.forEach((v, i) => { if (v == null) { started = false; return; } d += (started ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); started = true; if (first == null) first = i; last = i; });
        if (o.area && first != null && vis.length === 1) S('path', { d: d + `L${x(last)} ${y(R.min)}L${x(first)} ${y(R.min)}Z`, fill: s.color, opacity: 0.15 }, svg);
        S('path', { d, fill: 'none', stroke: s.color, 'stroke-width': s.width || 2.5, 'stroke-linejoin': 'round', 'stroke-dasharray': s.dash ? '6 4' : null, class: 'sl' }, svg);
        if (o.markers || n <= 14) s.data.forEach((v, i) => { if (v != null) S('circle', { cx: x(i), cy: y(v), r: 3.2, fill: s.color }, svg); });
      });
      if (o.target) { S('line', { x1: m.l, x2: W - m.r, y1: y(o.target), y2: y(o.target), stroke: 'var(--bad)', 'stroke-dasharray': '6 4', 'stroke-width': 1.5 }, svg); T(svg, W - m.r, y(o.target) - 5, o.targetLabel || 'Target', { 'text-anchor': 'end', fill: 'var(--bad)' }); }
      (o.annotate || []).forEach(a => {
        const s0 = vis[0]; if (!s0 || s0.data[a.i] == null) return;
        const ax = x(a.i), ay = y(s0.data[a.i]);
        S('line', { x1: ax, x2: ax, y1: ay - 6, y2: ay - 26, stroke: 'var(--ink)' }, svg);
        T(svg, ax, ay - 30, a.text, { 'text-anchor': 'middle', class: 'lbl' });
      });
      const cross = S('line', { y1: m.t, y2: H - m.b, stroke: 'var(--mut)', 'stroke-dasharray': '3 3', opacity: 0 }, svg);
      const dots = vis.map(s => S('circle', { r: 5.5, fill: s.color, stroke: '#fff', 'stroke-width': 2, opacity: 0 }, svg));
      const ov = S('rect', { x: m.l, y: m.t, width: pw, height: ph, fill: 'transparent', style: o.onClick ? 'cursor:pointer' : '' }, svg);
      const idx = e => { const r = svg.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; return Math.max(0, Math.min(n - 1, Math.round(((px - m.l) / pw) * (n - 1)))); };
      ov.addEventListener('mousemove', e => {
        const i = idx(e); cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('opacity', 1);
        vis.forEach((s, j) => { const v = s.data[i]; dots[j].setAttribute('opacity', v == null ? 0 : 1); if (v != null) { dots[j].setAttribute('cx', x(i)); dots[j].setAttribute('cy', y(v)); } });
        tip(e, `<b>${o.labels[i]}</b>` + vis.map(s => `<br><span style="color:${s.color}">●</span> ${s.name}: ${s.data[i] == null ? '-' : (o.tipFmt || fmt)(s.data[i])}`).join(''));
      });
      ov.addEventListener('mouseleave', () => { tip(null, null); cross.setAttribute('opacity', 0); dots.forEach(d => d.setAttribute('opacity', 0)); });
      if (o.onClick) ov.addEventListener('click', e => o.onClick(idx(e)));
    }
    draw();
    return { redraw(p) { Object.assign(o, p || {}); if (p && p.series) { all.length = 0; p.series.forEach((s, i) => all.push({ ...s, color: s.color || col(i) })); } draw(); } };
  }

  function arc(cx, cy, r0, r1, a0, a1) {
    const p = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)], big = a1 - a0 > Math.PI ? 1 : 0;
    const [x0, y0] = p(r1, a0), [x1, y1] = p(r1, a1), [x2, y2] = p(r0, a1), [x3, y3] = p(r0, a0);
    return `M${x0} ${y0}A${r1} ${r1} 0 ${big} 1 ${x1} ${y1}` + (r0 > 0 ? `L${x2} ${y2}A${r0} ${r0} 0 ${big} 0 ${x3} ${y3}Z` : `L${cx} ${cy}Z`);
  }
  function pie(c, o) {
    c = prep(c);
    const tot = sum(o.data), wrapEl = h('div', { style: 'display:flex;gap:18px;align-items:center;flex-wrap:wrap;justify-content:center' });
    const W = 240, svg = S('svg', { viewBox: `0 0 ${W} ${W}`, style: 'width:min(240px,100%);flex:0 0 auto' });
    const cx = W / 2, cy = W / 2, R = 108, r0 = o.donut ? 62 : 0;
    let a = -Math.PI / 2;
    const paths = [], rows = [];
    const list = h('div', { style: 'font-size:.86rem;min-width:170px' });
    o.data.forEach((v, i) => {
      const da = (v / tot) * Math.PI * 2 - (o.data.length > 1 ? 0.004 : 0);
      const p = S('path', { d: arc(cx, cy, r0, R, a, a + Math.max(da, 0.001)), fill: (o.colors && o.colors[i]) || col(i), class: 'sl', style: 'cursor:pointer' }, svg);
      const mid = a + da / 2; a += (v / tot) * Math.PI * 2;
      hover(p, () => `<b>${o.labels[i]}</b><br>${fmt(v)} (${pct(v / tot)})`);
      p.addEventListener('mouseenter', () => { p.style.transform = `translate(${Math.cos(mid) * 5}px,${Math.sin(mid) * 5}px)`; });
      p.addEventListener('mouseleave', () => { p.style.transform = ''; });
      if (o.onClick) p.addEventListener('click', () => o.onClick(i, o.labels[i]));
      paths.push(p);
      const row = h('div', { style: 'display:flex;gap:8px;align-items:center;padding:2px 0' }, h('i', { style: `width:11px;height:11px;border-radius:3px;background:${(o.colors && o.colors[i]) || col(i)}` }), h('span', { style: 'flex:1' }, o.labels[i]), h('b', {}, pct(v / tot)));
      list.append(row);
    });
    if (o.donut && o.center) { T(svg, cx, cy + 2, o.center.big, { 'text-anchor': 'middle', style: 'font-size:20px;font-weight:800;fill:var(--ink)' }); T(svg, cx, cy + 20, o.center.small || '', { 'text-anchor': 'middle' }); }
    wrapEl.append(svg, list); c.append(wrapEl);
  }

  function scatter(c, o) {
    c = prep(c);
    const hidden = new Set(), holder = h('div'), groups = [...new Set(o.points.map(p => p.g || ''))];
    const gcol = g => (o.groupColors && o.groupColors[g]) || col(groups.indexOf(g));
    c.append(holder); if (groups.length > 1) c.append(legend(groups.map(g => ({ name: g, color: gcol(g) })), hidden, draw));
    let showTrend = !!o.trend;
    function draw() {
      holder.innerHTML = '';
      const W = 640, H = o.height || 340, m = { t: o.title ? 28 : 14, r: 16, b: 42, l: 58 };
      const pts = o.points.filter(p => !hidden.has(p.g || ''));
      const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
      const RX = range(o.xZero ? 0 : Math.min(...xs), Math.max(...xs)), RY = range(o.yZero === false ? Math.min(...ys) : Math.min(0, ...ys), Math.max(...ys));
      const pw = W - m.l - m.r, ph = H - m.t - m.b;
      const x = v => m.l + ((v - RX.min) / (RX.max - RX.min)) * pw, y = v => m.t + ph - ((v - RY.min) / (RY.max - RY.min)) * ph;
      const fx = o.xFmt || short, fy = o.yFmt || short;
      const svg = frame(o, W, H); holder.append(svg);
      for (let v = RY.min; v <= RY.max + 1e-9; v += RY.step) { S('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: 'var(--line)', 'stroke-dasharray': '3 3' }, svg); T(svg, m.l - 7, y(v) + 4, fy(v), { 'text-anchor': 'end' }); }
      for (let v = RX.min; v <= RX.max + 1e-9; v += RX.step) { T(svg, x(v), H - m.b + 16, fx(v), { 'text-anchor': 'middle' }); }
      if (o.xLabel) T(svg, m.l + pw / 2, H - 6, o.xLabel, { 'text-anchor': 'middle', class: 'lbl' });
      if (o.yLabel) T(svg, 10, m.t + ph / 2, o.yLabel, { 'text-anchor': 'middle', class: 'lbl', transform: `rotate(-90 10 ${m.t + ph / 2})` });
      if (o.xRef != null) { S('line', { x1: x(o.xRef), x2: x(o.xRef), y1: m.t, y2: H - m.b, stroke: 'var(--mut)', 'stroke-dasharray': '5 4' }, svg); }
      if (o.yRef != null) { S('line', { x1: m.l, x2: W - m.r, y1: y(o.yRef), y2: y(o.yRef), stroke: 'var(--mut)', 'stroke-dasharray': '5 4' }, svg); }
      (o.quad || []).forEach(q => T(svg, q.x === 'l' ? m.l + 6 : W - m.r - 6, q.y === 't' ? m.t + 14 : H - m.b - 8, q.text, { 'text-anchor': q.x === 'l' ? 'start' : 'end', style: 'font-weight:700;opacity:.55' }));
      pts.forEach(p => {
        const cc = S('circle', { cx: x(p.x), cy: y(p.y), r: p.r || o.r || 5, fill: gcol(p.g || ''), opacity: 0.75, stroke: '#fff', 'stroke-width': 1, style: o.onClick ? 'cursor:pointer' : '' }, svg);
        hover(cc, () => `<b>${p.label || ''}</b><br>${o.xLabel || 'x'}: ${(o.xTip || fmt)(p.x)}<br>${o.yLabel || 'y'}: ${(o.yTip || fmt)(p.y)}`);
        if (o.onClick) cc.addEventListener('click', () => o.onClick(p));
        if (o.labelPoints) T(svg, x(p.x) + 8, y(p.y) + 4, p.label, {});
      });
      if (showTrend && pts.length > 2) {
        const mx = avg(xs), my = avg(ys); let nu = 0, de = 0, sy = 0;
        pts.forEach(p => { nu += (p.x - mx) * (p.y - my); de += (p.x - mx) ** 2; sy += (p.y - my) ** 2; });
        const b = nu / de, a0 = my - b * mx, r2 = (nu * nu) / (de * sy);
        S('line', { x1: x(RX.min), x2: x(RX.max), y1: y(a0 + b * RX.min), y2: y(a0 + b * RX.max), stroke: 'var(--bad)', 'stroke-width': 2, 'stroke-dasharray': '6 4' }, svg);
        T(svg, W - m.r, m.t + 12, 'R² = ' + r2.toFixed(2).replace('.', ','), { 'text-anchor': 'end', class: 'lbl' });
      }
    }
    draw();
    return { toggleTrend() { showTrend = !showTrend; draw(); }, redraw(p) { Object.assign(o, p || {}); draw(); } };
  }

  function funnel(c, o) {
    c = prep(c);
    const n = o.labels.length, W = 640, rh = 54, H = n * rh + 6, svg = S('svg', { viewBox: `0 0 ${W} ${H}` }); c.append(svg);
    const mx = o.data[0], cw = 420, cx = W / 2;
    o.labels.forEach((lab, i) => {
      const w0 = (o.data[i] / mx) * cw, w1 = ((o.data[i + 1] != null ? o.data[i + 1] : o.data[i] * 0.85) / mx) * cw, y0 = i * rh + 3;
      const poly = S('polygon', { points: `${cx - w0 / 2},${y0} ${cx + w0 / 2},${y0} ${cx + w1 / 2},${y0 + rh - 6} ${cx - w1 / 2},${y0 + rh - 6}`, fill: col(i), opacity: 0.9, class: 'sl' }, svg);
      hover(poly, () => `<b>${lab}</b><br>${fmt(o.data[i])}` + (i ? `<br>${pct(o.data[i] / o.data[i - 1])} dari tahap sebelumnya` : '') + `<br>${pct(o.data[i] / mx, 2)} dari awal`);
      T(svg, cx, y0 + 22, lab, { 'text-anchor': 'middle', style: 'fill:#fff;font-weight:700;font-size:13px' });
      T(svg, cx, y0 + 38, fmt(o.data[i]), { 'text-anchor': 'middle', style: 'fill:#fff;font-size:12px' });
      if (i) T(svg, W - 6, y0 - 2, '▼ ' + pct(o.data[i] / o.data[i - 1]), { 'text-anchor': 'end', style: `fill:${o.data[i] / o.data[i - 1] < 0.3 ? 'var(--bad)' : 'var(--mut)'};font-weight:700` });
    });
  }

  function heat(c, o) {
    c = prep(c);
    const rows = o.rows.length, cols = o.cols.length, W = 640, ml = 80, mt = 26, cw = (W - ml - 8) / cols, ch = o.cellH || 28, H = mt + rows * ch + 6;
    const svg = S('svg', { viewBox: `0 0 ${W} ${H}` }); c.append(svg);
    const flat = o.matrix.flat(), num = flat.filter(v => v != null), mn = Math.min(...num), mx = Math.max(...num), color = o.color || 'var(--c1)';
    o.cols.forEach((l, j) => T(svg, ml + j * cw + cw / 2, mt - 8, l, { 'text-anchor': 'middle' }));
    o.rows.forEach((l, i) => {
      T(svg, ml - 8, mt + i * ch + ch / 2 + 4, l, { 'text-anchor': 'end' });
      o.matrix[i].forEach((v, j) => {
        if (v == null) { // sel disembunyikan (mis. ambang privasi)
          S('rect', { x: ml + j * cw + 1, y: mt + i * ch + 1, width: cw - 2, height: ch - 2, rx: 4, fill: 'var(--ink)', opacity: 0.06 }, svg);
          if (o.show) T(svg, ml + j * cw + cw / 2, mt + i * ch + ch / 2 + 4, o.nullText || '–', { 'text-anchor': 'middle', style: 'fill:var(--ink);opacity:.6;font-size:10px' });
          return;
        }
        const t = mx === mn ? 0.5 : (v - mn) / (mx - mn);
        const r = S('rect', { x: ml + j * cw + 1, y: mt + i * ch + 1, width: cw - 2, height: ch - 2, rx: 4, fill: color, opacity: 0.08 + 0.92 * t }, svg);
        hover(r, () => `<b>${l} · ${o.cols[j]}</b><br>${(o.tipFmt || fmt)(v)}`);
        if (o.show) T(svg, ml + j * cw + cw / 2, mt + i * ch + ch / 2 + 4, (o.fmt || short)(v), { 'text-anchor': 'middle', style: `fill:${t > 0.55 ? '#fff' : 'var(--ink)'};font-size:10px;pointer-events:none` });
      });
    });
  }

  function gauge(c, o) {
    c = prep(c);
    const W = 220, H = 140, cx = 110, cy = 112, R = 92, r0 = 64, svg = S('svg', { viewBox: `0 0 ${W} ${H}`, style: 'max-width:240px;margin:auto' }); c.append(svg);
    const mn = o.min || 0, mx = o.max, t = v => Math.PI + ((Math.max(mn, Math.min(mx, v)) - mn) / (mx - mn)) * Math.PI;
    let prev = mn;
    (o.zones || [{ to: mx, color: 'var(--c3)' }]).forEach(z => { S('path', { d: arc(cx, cy, r0, R, t(prev), t(z.to) - 0.004), fill: z.color, opacity: 0.85 }, svg); prev = z.to; });
    const a = t(o.value);
    S('line', { x1: cx, y1: cy, x2: cx + (R - 6) * Math.cos(a), y2: cy + (R - 6) * Math.sin(a), stroke: 'var(--ink)', 'stroke-width': 3, 'stroke-linecap': 'round', style: 'transition:all .5s' }, svg);
    S('circle', { cx, cy, r: 6, fill: 'var(--ink)' }, svg);
    T(svg, cx, cy + 22, (o.fmt || fmt)(o.value), { 'text-anchor': 'middle', style: 'font-size:16px;font-weight:800;fill:var(--ink)' });
    T(svg, cx - (R + r0) / 2, cy + 12, (o.fmt || fmt)(mn), { 'text-anchor': 'middle', style: 'font-size:9px' });
    T(svg, cx + (R + r0) / 2, cy + 12, (o.fmt || fmt)(mx), { 'text-anchor': 'middle', style: 'font-size:9px' });
    if (o.label) c.append(h('div', { class: 'center small muted' }, o.label));
  }

  function bullet(c, o) {
    c = el(c);
    const mx = o.max, p = v => Math.min(100, (v / mx) * 100) + '%';
    c.innerHTML = '';
    c.append(h('div', { style: 'margin:8px 0' },
      h('div', { class: 'small', style: 'display:flex;justify-content:space-between' }, h('b', {}, o.label), h('span', { class: 'muted' }, `${(o.fmt || fmt)(o.value)} / target ${(o.fmt || fmt)(o.target)}`)),
      h('div', { style: 'position:relative;height:22px;border-radius:5px;overflow:hidden;background:linear-gradient(90deg,#fecaca 0 ' + p(o.bands ? o.bands[0] : mx * 0.5) + ',#fde68a 0 ' + p(o.bands ? o.bands[1] : mx * 0.8) + ',#bbf7d0 0)' },
        h('div', { style: `position:absolute;left:0;top:7px;height:8px;width:${p(o.value)};background:var(--ink);transition:width .4s` }),
        h('div', { style: `position:absolute;left:${p(o.target)};top:2px;width:3px;height:18px;background:var(--bad)` }))));
  }

  function spark(vals, w = 70, hgt = 28, color = 'var(--c1)') {
    const mn = Math.min(...vals), mx = Math.max(...vals), svg = S('svg', { viewBox: `0 0 ${w} ${hgt}` });
    const d = vals.map((v, i) => (i ? 'L' : 'M') + ((i / (vals.length - 1)) * w).toFixed(1) + ' ' + (hgt - 3 - ((v - mn) / (mx - mn || 1)) * (hgt - 6)).toFixed(1)).join('');
    S('path', { d, fill: 'none', stroke: color, 'stroke-width': 2 }, svg); return svg;
  }
  function kpi(c, items) {
    c = el(c); c.className = 'kpis'; c.innerHTML = '';
    items.forEach(it => {
      const up = it.delta == null ? null : (it.good === 'down' ? it.delta <= 0 : it.delta >= 0);
      c.append(h('div', { class: 'kpi' }, h('div', { class: 'l' }, it.label), h('div', { class: 'v' }, it.value),
        it.delta == null ? null : h('div', { class: 'd ' + (up ? 'up' : 'down') }, (it.delta >= 0 ? '▲ ' : '▼ ') + pct(Math.abs(it.delta)) + (it.note ? ' ' + it.note : '')),
        it.sub ? h('div', { class: 'small muted' }, it.sub) : null, it.spark ? spark(it.spark, 70, 28, up === false ? 'var(--bad)' : 'var(--c3)') : null));
    });
  }

  /* ---------- tabel ---------- */
  function table(c, o) {
    c = el(c); c.innerHTML = '';
    let rows = o.rows, sk = null, sd = 1, q = '';
    const info = h('div', { class: 'small muted', style: 'margin:4px 0' }), tb = h('table', { class: 'tbl' }), wrap = h('div', { class: 'tblwrap', style: o.maxH ? `max-height:${o.maxH}px` : '' }, tb);
    if (o.filter) c.append(h('input', { type: 'text', placeholder: 'Cari…', style: 'margin-bottom:6px', oninput(e) { q = e.target.value.toLowerCase(); draw(); } }));
    c.append(wrap, info);
    function draw() {
      let d = rows.filter(r => !q || o.cols.some(cc => String(r[cc.k]).toLowerCase().includes(q)));
      if (sk) d = [...d].sort((a, b) => (a[sk] > b[sk] ? 1 : a[sk] < b[sk] ? -1 : 0) * sd);
      tb.innerHTML = '';
      tb.append(h('thead', {}, h('tr', {}, o.cols.map(cc => h('th', { class: (o.sort !== false ? 'sortable ' : '') + (cc.r ? 'r' : ''), onclick() { if (o.sort === false) return; sd = sk === cc.k ? -sd : 1; sk = cc.k; draw(); } }, cc.l + (sk === cc.k ? (sd > 0 ? ' ▲' : ' ▼') : ''))))));
      const lim = o.limit || 100;
      tb.append(h('tbody', {}, d.slice(0, lim).map((r, i) => h('tr', { class: o.selected && o.selected(r) ? 'sel' : '', style: o.onRow ? 'cursor:pointer' : '', onclick() { o.onRow && o.onRow(r, i); } },
        o.cols.map(cc => { const v = r[cc.k]; return h('td', { class: (cc.r ? 'r ' : '') + (cc.cls ? cc.cls(v, r) || '' : '') }, cc.f ? cc.f(v, r) : v == null || v === '' ? '∅' : String(v)); })))));
      info.textContent = `Menampilkan ${Math.min(lim, d.length)} dari ${d.length} baris` + (o.extra ? ' · ' + o.extra(d) : '');
    }
    draw();
    return { set(r) { rows = r; draw(); }, draw };
  }

  /* ---------- komponen belajar ---------- */
  function quiz(c, items) {
    c = el(c); c.innerHTML = '';
    let done = 0, ok = 0;
    const score = h('div', { class: 'score' }, `Jawab ${items.length} pertanyaan. Klik pilihan jawaban.`);
    items.forEach((it, qi) => {
      const box = h('div', { class: 'q' }, h('b', {}, `${qi + 1}. ${it.q}`));
      const opts = it.o.map((t, oi) => h('button', { class: 'opt', onclick() {
        if (box.classList.contains('done')) return;
        box.classList.add('done'); done++;
        if (oi === it.a) ok++;
        opts.forEach((b, bi) => { if (bi === it.a) b.classList.add('ok'); else if (bi === oi) b.classList.add('no'); });
        score.textContent = done === items.length ? `Skor akhir: ${ok} / ${items.length} (${Math.round((ok / items.length) * 100)}%) ${ok === items.length ? 'sempurna' : ok >= items.length * 0.7 ? 'bagus' : '— ulangi materi teori lalu coba lagi'}` : `Terjawab ${done}/${items.length} · benar ${ok}`;
      } }, t));
      box.append(...opts, h('div', { class: 'why' }, '  ' + it.e));
      c.append(box);
    });
    c.append(score, h('div', { class: 'center' }, h('button', { class: 'btn', onclick: () => quiz(c, items) }, '↻ Ulangi kuis')));
  }

  function checklist(c, items, key) {
    c = el(c); c.innerHTML = '';
    const sk = 'bi-chk-' + location.pathname.split('/').pop() + '-' + key;
    let saved = []; try { saved = JSON.parse(localStorage.getItem(sk) || '[]'); } catch (e) {}
    const bar = h('i'), lab = h('span', { class: 'small muted' }), prog = h('div', { class: 'bar-prog' }, bar);
    const upd = () => {
      const n = $$('input', c).filter(i => i.checked).length;
      bar.style.width = (n / items.length) * 100 + '%'; lab.textContent = `${n}/${items.length} selesai`;
      try { localStorage.setItem(sk, JSON.stringify($$('input', c).map((i, k) => i.checked ? k : -1).filter(k => k >= 0))); } catch (e) {}
    };
    c.append(h('div', { style: 'display:flex;gap:12px;align-items:center' }, h('div', { style: 'flex:1' }, prog), lab));
    items.forEach((t, i) => {
      const cb = h('input', { type: 'checkbox' }); cb.checked = saved.includes(i);
      const row = h('label', { class: 'check' + (cb.checked ? ' done' : '') }, cb, h('span', { html: t }));
      cb.addEventListener('change', () => { row.classList.toggle('done', cb.checked); upd(); });
      c.append(row);
    });
    upd();
  }

  function agenda(c, items, tag) {
    c = el(c); c.innerHTML = '';
    const total = sum(items.map(i => i.d)), bars = h('div', { class: 'agenda-bar' }), list = h('div');
    const els = [];
    items.forEach((it, i) => {
      const b = h('div', { style: `width:${(it.d / total) * 100}%;background:${col(i)}`, title: it.t }, it.d + "'");
      const r = h('div', { class: 'agenda-item' }, h('div', { class: 'm' }, it.m), h('div', {}, h('b', {}, it.t), h('div', { class: 'small muted' }, it.x)));
      const act = () => els.forEach((e, k) => { e.b.classList.toggle('on', k === i); e.r.classList.toggle('on', k === i); });
      b.onclick = r.onclick = act; els.push({ b, r }); bars.append(b); list.append(r);
    });
    let sec = 0, run = null, speed = 1;
    const disp = h('span', { class: 'timer' }, '00:00'), btn = h('button', { class: 'btn pri sm' }, '▶ Mulai timer');
    const tick = () => {
      sec += speed; const mm = Math.floor(sec / 60), ss = sec % 60;
      disp.textContent = String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0') + ` / ${total}:00`;
      let acc = 0, idx = items.length - 1;
      for (let i = 0; i < items.length; i++) { acc += items[i].d; if (sec / 60 < acc) { idx = i; break; } }
      els.forEach((e, k) => { e.b.classList.toggle('on', k === idx); e.r.classList.toggle('on', k === idx); });
      if (sec >= total * 60) { clearInterval(run); run = null; btn.textContent = '▶ Mulai timer'; }
    };
    btn.onclick = () => { if (run) { clearInterval(run); run = null; btn.textContent = '▶ Lanjut'; } else { run = setInterval(tick, 1000); btn.textContent = '⏸ Jeda'; } };
    const sp = h('select', { onchange(e) { speed = +e.target.value; } }, [[1, 'Waktu nyata'], [30, 'Cepat ×30'], [120, 'Demo ×120']].map(([v, t]) => h('option', { value: v }, t)));
    c.append(h('div', { class: 'row' }, btn, h('button', { class: 'btn sm', onclick() { clearInterval(run); run = null; sec = 0; disp.textContent = '00:00 / ' + total + ':00'; btn.textContent = '▶ Mulai timer'; els.forEach(e => { e.b.classList.remove('on'); e.r.classList.remove('on'); }); } }, '⟲ Reset'), sp, disp), bars, list);
    disp.textContent = '00:00 / ' + total + ':00';
  }

  function toast(msg) {
    const t = h('div', { style: 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#0f172a;color:#fff;padding:9px 18px;border-radius:99px;z-index:99;font-size:.9rem' }, msg);
    document.body.append(t); setTimeout(() => t.remove(), 2200);
  }

  /* ---------- data generator ---------- */
  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const wpick = (r, items, ws) => { let t = r() * sum(ws); for (let i = 0; i < items.length; i++) { t -= ws[i]; if (t <= 0) return items[i]; } return items[items.length - 1]; };
  const iso = d => d.toISOString().slice(0, 10);
  const ymd = (y, m, d) => iso(new Date(Date.UTC(y, m, d)));

  const CATALOG = {
    Elektronik: [['Smartphone X1', 3200000], ['Earbuds Pro', 650000], ['Smartwatch S2', 1450000], ['Power Bank 20K', 320000]],
    Fashion: [['Kaos Polos', 85000], ['Jaket Hoodie', 245000], ['Sepatu Sneakers', 520000], ['Tas Ransel', 310000]],
    'Rumah Tangga': [['Rice Cooker', 410000], ['Blender', 275000], ['Lampu LED Set', 120000], ['Dispenser', 690000]],
    Kecantikan: [['Serum Wajah', 150000], ['Sunscreen SPF50', 95000], ['Lipstik Matte', 78000], ['Parfum 50ml', 260000]]
  };
  const REGION = ['Jawa', 'Sumatera', 'Kalimantan', 'Sulawesi', 'Bali & Nusa Tenggara'];
  const SEASON = [0.8, 0.75, 0.95, 1.0, 0.9, 0.9, 0.95, 1.0, 1.0, 1.05, 1.35, 1.5];

  const data = {
    sales(n = 600, seed = 7) {
      const r = rng(seed), rows = [];
      const cats = Object.keys(CATALOG), chan = ['Marketplace', 'Website', 'Toko Offline', 'Social Commerce'];
      for (let i = 0; i < n; i++) {
        let y, m;
        for (;;) { y = r() < 0.43 ? 2023 : 2024; m = Math.floor(r() * 12); if (r() * 1.5 < SEASON[m] * (y === 2024 ? 1.0 : 0.85)) break; }
        const d = Math.min(28, 1 + Math.floor(r() * 28)), cat = wpick(r, cats, [3, 3, 2, 2]), pr = pick(r, CATALOG[cat]);
        const reg = wpick(r, REGION, [45, 20, 10, 15, 10]), qty = 1 + Math.floor(r() * r() * 6), disc = pick(r, [0, 0, 0, 0.05, 0.1, 0.15]);
        const price = Math.round(pr[1] * (0.95 + r() * 0.1) / 1000) * 1000;
        rows.push({ OrderID: 'ORD-' + String(10001 + i), Tanggal: ymd(y, m, d), Wilayah: reg, Kategori: cat, Produk: pr[0], Channel: wpick(r, chan, [40, 25, 20, 15]), Qty: qty, HargaSatuan: price, Diskon: disc, HPP: Math.round(price * (0.55 + r() * 0.15)), PelangganID: 'C' + String(100 + Math.floor(r() * 220)), Target: 0 });
      }
      rows.forEach(x => { x.Pendapatan = Math.round(x.Qty * x.HargaSatuan * (1 - x.Diskon)); });
      return rows.sort((a, b) => a.Tanggal.localeCompare(b.Tanggal)).map((x, i) => (x.OrderID = 'ORD-' + (10001 + i), delete x.Target, x));
    },
    marketing(seed = 11) {
      const r = rng(seed), ch = [
        ['Google Ads', 0.034, 0.045, 520000, 38e6], ['Meta Ads', 0.014, 0.022, 340000, 30e6], ['TikTok Ads', 0.02, 0.012, 260000, 26e6],
        ['Email', 0.06, 0.05, 410000, 6e6], ['Marketplace Ads', 0.025, 0.07, 280000, 22e6], ['Influencer', 0.011, 0.015, 450000, 28e6]];
      const rows = [];
      ch.forEach(([name, ctr, cvr, aov, spend]) => {
        for (let m = 0; m < 12; m++) {
          const f = SEASON[m] * (0.9 + r() * 0.2), sp = Math.round(spend * f / 1e5) * 1e5, cpm = 22000 + r() * 12000;
          const imp = Math.round(sp / cpm * 1000), clk = Math.round(imp * ctr * (0.85 + r() * 0.3)), ord = Math.round(clk * cvr * (0.8 + r() * 0.4));
          rows.push({ Channel: name, Bulan: MON[m], BulanNo: m + 1, Biaya: sp, Impresi: imp, Klik: clk, Order: ord, Pendapatan: Math.round(ord * aov * (0.9 + r() * 0.2)) });
        }
      });
      return rows;
    },
    hr(n = 320, seed = 5) {
      const r = rng(seed), dep = ['Sales', 'Marketing', 'IT', 'Finance', 'Operasional', 'HR', 'Customer Care'];
      const base = { Sales: 7, Marketing: 8, IT: 12, Finance: 10, Operasional: 6, HR: 9, 'Customer Care': 5 };
      const reasons = ['Gaji kurang kompetitif', 'Peluang karier terbatas', 'Beban kerja tinggi', 'Pindah kota', 'Atasan/manajemen', 'Studi lanjut'];
      const rows = [];
      for (let i = 0; i < n; i++) {
        const d = wpick(r, dep, [18, 10, 14, 8, 28, 5, 17]), age = Math.round(21 + Math.abs((r() + r() + r() - 1.5)) * 22 + r() * 6);
        const tenure = Math.max(0.2, Math.round((0.5 + r() * r() * 11) * 10) / 10), sal = Math.round((base[d] * 1e6 + age * 1.2e5 + tenure * 4e5 + r() * 3e6) / 1e5) * 1e5;
        const att = Math.round(75 + r() * 25), perf = Math.max(1, Math.min(5, Math.round(2 + r() * 3 + (att > 92 ? 0.5 : -0.3))));
        const risk = 0.06 + (tenure < 2 ? 0.14 : 0) + (att < 85 ? 0.1 : 0) + (d === 'Customer Care' || d === 'Operasional' ? 0.08 : 0) + (sal < base[d] * 1e6 + 3e6 ? 0.07 : 0);
        const left = r() < risk;
        rows.push({ ID: 'K' + String(1001 + i), Departemen: d, Gender: r() < 0.46 ? 'Perempuan' : 'Laki-laki', Usia: age, MasaKerjaTahun: tenure, Gaji: sal, KehadiranPct: att, SkorKinerja: perf, Status: left ? 'Keluar' : 'Aktif', AlasanKeluar: left ? wpick(r, reasons, [30, 22, 18, 8, 14, 8]) : '' });
      }
      return rows;
    },
    logistics(n = 500, seed = 3) {
      const r = rng(seed), kurir = ['Kilat Express', 'Nusa Kirim', 'Garuda Cargo', 'Lintas Cepat'], kota = [['Jakarta', 1], ['Bandung', 1.2], ['Surabaya', 2], ['Medan', 4], ['Makassar', 4.5], ['Balikpapan', 4], ['Denpasar', 3], ['Jayapura', 7]];
      const q = { 'Kilat Express': 0.1, 'Nusa Kirim': 0.18, 'Garuda Cargo': 0.07, 'Lintas Cepat': 0.25 }, rows = [];
      for (let i = 0; i < n; i++) {
        const k = pick(r, kurir), [c, d] = pick(r, kota), est = Math.ceil(d / 1.6) + 1, late = r() < q[k] + d * 0.012, act = Math.max(1, est + (late ? 1 + Math.floor(r() * 3) : -Math.floor(r() * 2)));
        const st = wpick(r, ['Terkirim', 'Dalam Perjalanan', 'Tertunda', 'Gagal/Retur'], [70, 14, 11, 5]);
        rows.push({ Resi: 'RSI' + (80001 + i), Kurir: k, KotaTujuan: c, JarakSkala: d, EstimasiHari: est, AktualHari: act, Status: st, Biaya: Math.round((9000 + d * 6500 + r() * 5000) / 500) * 500 });
      }
      return rows;
    },
    stok() {
      const r = rng(21); const rows = [];
      ['Smartphone X1', 'Earbuds Pro', 'Power Bank 20K', 'Rice Cooker', 'Blender', 'Kaos Polos', 'Jaket Hoodie', 'Serum Wajah', 'Sunscreen SPF50', 'Lampu LED Set'].forEach((p, i) => {
        const min = 40 + Math.floor(r() * 60); rows.push({ SKU: 'SKU-' + (100 + i), Produk: p, Gudang: pick(r, ['Jakarta', 'Surabaya', 'Medan']), Stok: Math.floor(min * (0.3 + r() * 2.2)), StokMinimum: min });
      }); return rows;
    },
    dirty() {
      return [
        { ID: 'T001', Tanggal: '2024-01-05', Kota: 'Jakarta', Produk: 'Kaos Polos', Qty: 3, Harga: 'Rp 85.000', Pelanggan: 'Budi Santoso' },
        { ID: 'T002', Tanggal: '05/01/2024', Kota: 'jakarta ', Produk: 'kaos polos', Qty: 2, Harga: '85000', Pelanggan: 'budi santoso' },
        { ID: 'T003', Tanggal: '2024-01-07', Kota: 'Bandung', Produk: 'Jaket Hoodie', Qty: 1, Harga: 'Rp 245.000', Pelanggan: 'Sari Dewi' },
        { ID: 'T004', Tanggal: '2024-01-08', Kota: 'BANDUNG', Produk: 'Jaket Hoodie', Qty: '', Harga: 'Rp 245.000', Pelanggan: 'Rina Marlina' },
        { ID: 'T003', Tanggal: '2024-01-07', Kota: 'Bandung', Produk: 'Jaket Hoodie', Qty: 1, Harga: 'Rp 245.000', Pelanggan: 'Sari Dewi' },
        { ID: 'T005', Tanggal: '10 Jan 2024', Kota: 'Surabaya', Produk: 'Sepatu Sneakers', Qty: -2, Harga: 'Rp 520.000', Pelanggan: 'Andi Wijaya' },
        { ID: 'T006', Tanggal: '2024-01-11', Kota: 'Sby', Produk: 'Sepatu Sneakers', Qty: 1, Harga: 'Rp 520.000', Pelanggan: '' },
        { ID: 'T007', Tanggal: '2024-01-12', Kota: 'Medan', Produk: 'Tas Ransel', Qty: 2, Harga: 'Rp 310.000', Pelanggan: 'Dewi Lestari' },
        { ID: 'T008', Tanggal: '2024-01-13', Kota: 'Medan', Produk: 'Tas Ransel', Qty: 400, Harga: 'Rp 310.000', Pelanggan: 'Dewi Lestari' },
        { ID: 'T009', Tanggal: '2024-01-14', Kota: 'Makassar', Produk: 'Kaos Polos', Qty: 5, Harga: 'N/A', Pelanggan: 'Fajar Nugroho' },
        { ID: 'T010', Tanggal: '2024-01-15', Kota: 'Denpasar', Produk: 'Serum Wajah', Qty: 2, Harga: 'Rp 150.000', Pelanggan: 'Putu Ayu' }
      ];
    }
  };


  const NAMA = ['Budi', 'Sari', 'Andi', 'Dewi', 'Rina', 'Fajar', 'Putu', 'Lestari', 'Agus', 'Maya', 'Joko', 'Wulan', 'Hendra', 'Citra', 'Eko', 'Nadia'];
  const NAMB = ['Santoso', 'Wijaya', 'Pratama', 'Hidayat', 'Kusuma', 'Nugroho', 'Saputra', 'Ayu', 'Rahman', 'Lubis'];
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  data.star = function (sales) {
    sales = sales || data.sales(600);
    const prod = [], pm = {}; Object.keys(CATALOG).forEach(k => CATALOG[k].forEach(p => { pm[p[0]] = 'P' + String(prod.length + 1).padStart(2, '0'); prod.push({ ProdukID: pm[p[0]], Produk: p[0], Kategori: k, HargaList: p[1] }); }));
    const wil = REGION.map((w, i) => ({ WilayahID: 'W' + (i + 1), Wilayah: w, Zona: i < 2 ? 'Barat' : i < 4 ? 'Tengah' : 'Timur' }));
    const wm = {}; wil.forEach(w => wm[w.Wilayah] = w.WilayahID);
    const r = rng(99), pel = [...new Set(sales.map(x => x.PelangganID))].sort().map(id => ({ PelangganID: id, Nama: pick(r, NAMA) + ' ' + pick(r, NAMB), Segmen: wpick(r, ['Reguler', 'Premium', 'Reseller'], [70, 20, 10]) }));
    const dates = [...new Set(sales.map(x => x.Tanggal))].sort();
    const tgl = []; for (let d = new Date(Date.UTC(2023, 0, 1)); d <= new Date(Date.UTC(2024, 11, 31)); d = new Date(d.getTime() + 864e5)) { const m = d.getUTCMonth(); tgl.push({ Tanggal: iso(d), Tahun: d.getUTCFullYear(), Kuartal: 'Q' + (Math.floor(m / 3) + 1), BulanNo: m + 1, Bulan: MON[m], NamaHari: HARI[d.getUTCDay()], AkhirPekan: d.getUTCDay() % 6 === 0 ? 'Ya' : 'Tidak' }); }
    const fakta = sales.map(x => ({ OrderID: x.OrderID, Tanggal: x.Tanggal, WilayahID: wm[x.Wilayah], ProdukID: pm[x.Produk], PelangganID: x.PelangganID, Channel: x.Channel, Qty: x.Qty, HargaSatuan: x.HargaSatuan, Diskon: x.Diskon, HPP: x.HPP, Pendapatan: x.Pendapatan }));
    return { fakta, dimProduk: prod, dimPelanggan: pel, dimWilayah: wil, dimTanggal: tgl };
  };
  function sqlDump(tables) {
    const NL = String.fromCharCode(10);
    let o = '-- Skrip contoh Bisnis Intelegent (kompatibel SQLite/MySQL)' + NL;
    Object.keys(tables).forEach(t => {
      const rows = tables[t], ks = Object.keys(rows[0]);
      o += NL + 'DROP TABLE IF EXISTS ' + t + ';' + NL + 'CREATE TABLE ' + t + ' (' + ks.map(k => k + (typeof rows[0][k] !== 'number' ? ' VARCHAR(100)' : rows.every(r => Number.isInteger(r[k])) ? ' INT' : ' DECIMAL(15,2)')).join(', ') + ');' + NL;
      rows.forEach(r => { o += 'INSERT INTO ' + t + ' VALUES (' + ks.map(k => typeof r[k] === 'number' ? r[k] : "'" + String(r[k]).replace(/'/g, "''") + "'").join(',') + ');' + NL; });
    }); return o;
  }
  function downloadText(name, text, type) {
    const blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); toast('Mengunduh ' + name);
  }

  function toCSV(rows) {
    if (!rows.length) return '';
    const ks = Object.keys(rows[0]), q = v => { v = v == null ? '' : String(v); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return [ks.join(','), ...rows.map(r => ks.map(k => q(r[k])).join(','))].join('\r\n');
  }
  function download(name, rows) {
    const blob = new Blob(['﻿' + (typeof rows === 'string' ? rows : toCSV(rows))], { type: 'text/csv;charset=utf-8' });
    const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove();
    toast('Mengunduh ' + name);
  }
  function dlButton(c, label, name, genFn) { el(c).append(h('button', { class: 'btn pri', onclick: () => download(name, genFn()) }, '' + label + ' (' + name + ')')); }


  function steps(c, items) {
    c = el(c); c.innerHTML = '';
    items.forEach((it, i) => c.append(h('div', { class: 'step' }, h('div', { class: 'n' }, i + 1), h('div', { class: 'b' }, h('h4', {}, it.t), h('div', { html: it.b })))));
  }
  function seg(c, opts, init, cb) {
    c = el(c); c.innerHTML = ''; c.classList.add('row');
    const bs = opts.map(([v, t]) => h('button', { class: 'btn sm' + (v === init ? ' on' : ''), onclick(e) { bs.forEach(b => b.classList.remove('on')); e.currentTarget.classList.add('on'); cb(v); } }, t));
    c.append(...bs); cb(init);
  }
  function slider(c, label, min, max, step, val, cb, f) {
    const out = h('b', {}, (f || fmt)(val)), inp = h('input', { type: 'range', min, max, step, value: val });
    inp.addEventListener('input', () => { out.textContent = (f || fmt)(+inp.value); cb(+inp.value); });
    el(c).append(h('label', {}, label, inp, out)); return inp;
  }
  function select(c, label, opts, val, cb) {
    const s = h('select', { onchange: e => cb(e.target.value) }, opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return h('option', { value: v, selected: v === val }, t); }));
    el(c).append(h('label', {}, label, s)); return s;
  }

  /* ---------- bank soal: dataset berbeda, perintah berbeda, jawaban dicek otomatis ---------- */
  function parseNum(s) {
    s = String(s).replace(/[^\d.,-]/g, '');
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    return parseFloat(s);
  }
  function soal(c, sets) {
    c = el(c); c.innerHTML = '';
    const score = h('div', { class: 'score' }, 'Skor otomatis: 0');
    let ok = 0, auto = 0;
    const upd = () => { score.textContent = `Skor otomatis: ${ok} / ${auto} soal terjawab benar (soal praktik "Kerjakan" dinilai dosen/rubrik)`; };
    sets.forEach((s, si) => {
      const lvl = { D: ['Dasar', 'ok'], M: ['Menengah', 'warn'], T: ['Tantangan', 'bad'] }[s.lvl || 'D'];
      const box = h('div', { class: 'card' }, h('div', { class: 'row' }, h('h3', { style: 'margin:0' }, `Set ${String.fromCharCode(65 + si)} · ${s.title}`), h('span', { class: 'chip ' + lvl[1] }, lvl[0]), s.mnt ? h('span', { class: 'chip' }, '≈ ' + s.mnt + ' menit') : null), h('p', { html: s.desc }));
      if (s.files && s.files.length) box.append(h('div', { class: 'row' }, s.files.map(f => h('button', { class: 'btn pri sm', onclick: () => (f.text ? downloadText(f.name, f.get()) : download(f.name, f.get())) }, '' + f.name))));
      s.tasks.forEach((t, i) => {
        const q = h('div', { class: 'q' }, h('b', { html: `${i + 1}. ${t.q}` }));
        const fb = h('div', { class: 'small', style: 'margin-top:6px' });
        const why = () => {
          const parts = [];
          try {
            const ex = typeof t.ex === 'function' ? t.ex() : t.ex; if (ex) parts.push(ex);
            const ans = typeof t.ans === 'function' ? t.ans() : t.ans;
            if (t.type === 'num') parts.push('<b>Jawaban:</b> ' + fmt(ans));
            else if (t.type === 'text') parts.push('<b>Jawaban:</b> ' + (Array.isArray(ans) ? ans[0] : ans));
            else if (t.type === 'choice') parts.push('<b>Jawaban benar:</b> ' + t.o[t.a]);
            else parts.push('<b>Kriteria penilaian:</b><ul>' + (t.rubric || []).map(r => '<li>' + r + '</li>').join('') + '</ul>' + (t.ex ? '' : 'Tidak ada satu jawaban baku; dosen menilai berdasarkan kriteria di atas. Bandingkan hasil Anda dengan rekan sebelum dikumpulkan.'));
          } catch (e) { parts.push('Pembahasan belum tersedia.'); }
          return h('details', {}, h('summary', {}, 'Lihat pembahasan'), h('div', { class: 'small', html: parts.join('<br>') }));
        };
        let done = false;
        const win = () => { if (!done) { done = true; ok++; upd(); } };
        if (t.tip) q.append(h('details', {}, h('summary', {}, '  Petunjuk'), h('div', { class: 'small', html: t.tip })));
        if (t.type === 'num' || t.type === 'text') {
          auto++;
          const inp = h('input', { type: 'text', placeholder: t.type === 'num' ? 'Angka jawaban…' : 'Jawaban singkat…', style: 'width:min(280px,100%)' });
          const go = () => {
            let good;
            if (t.type === 'num') { const a = typeof t.ans === 'function' ? t.ans() : t.ans, v = parseNum(inp.value); good = isFinite(v) && Math.abs(v - a) <= (t.tol != null ? t.tol : Math.max(0.0001, Math.abs(a) * 0.001)); }
            else { const a = (typeof t.ans === 'function' ? t.ans() : t.ans), v = inp.value.trim().toLowerCase(); good = (Array.isArray(a) ? a : [a]).some(x => v === String(x).toLowerCase()); }
            fb.innerHTML = good ? '✅ Benar.' : '❌ Belum cocok. ' + (t.hint || 'Periksa filter, tipe data, dan baris duplikat.');
            if (good) win();
          };
          inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
          q.append(h('div', { class: 'row' }, inp, h('button', { class: 'btn sm', onclick: go }, 'Periksa')));
        } else if (t.type === 'choice') {
          auto++;
          const bs = t.o.map((x, k) => h('button', { class: 'opt', onclick() { if (q.classList.contains('done')) return; q.classList.add('done'); bs[t.a].classList.add('ok'); if (k === t.a) win(); else bs[k].classList.add('no'); } }, x));
          q.append(...bs);
        } else {
          const ck = (t.rubric || ['Selesai dikerjakan']).map(r => h('label', { class: 'check' }, h('input', { type: 'checkbox' }), h('span', { html: r })));
          q.append(h('div', { class: 'chip warn' }, 'Kerjakan'), ...ck);
        }
        q.append(fb, why());
        box.append(q);
      });
      c.append(box);
    });
    c.prepend(score); upd();
  }

  /* ---------- init: tab, tema ---------- */
  function init() {
    const btns = $$('nav.tabs button'), panes = $$('.pane');
    const show = id => {
      if (!panes.some(p => p.id === id)) id = panes[0].id;
      panes.forEach(p => p.classList.toggle('on', p.id === id)); btns.forEach(b => b.classList.toggle('on', b.dataset.pane === id));
      history.replaceState(null, '', '#' + id); window.scrollTo({ top: 0 });
    };
    btns.forEach(b => b.addEventListener('click', () => show(b.dataset.pane)));
    $$('[data-goto]').forEach(b => b.addEventListener('click', () => show(b.dataset.goto)));
    show(location.hash.slice(1) || panes[0].id);
    const tb = h('button', { class: 'btn themebtn', title: 'Ganti tema', onclick() {
      const d = document.documentElement, dark = getComputedStyle(d).getPropertyValue('--bg').trim() === '#0e1424';
      d.dataset.theme = dark ? 'light' : 'dark'; try { localStorage.setItem('bi-theme', d.dataset.theme); } catch (e) {}
    } }, '◐ Tema');
    document.body.append(tb);
    try { const t = localStorage.getItem('bi-theme'); if (t) document.documentElement.dataset.theme = t; } catch (e) {}
  }

  return { $, $$, h, S, T, el, col, fmt, rp, pct, short, sum, avg, MON, range, groupBy, tip, hover, bar, hbar, line, pie, scatter, funnel, heat, gauge, bullet, spark, kpi, table, quiz, checklist, agenda, toast, soal, parseNum, sqlDump, downloadText, steps, seg, slider, select, rng, pick, wpick, data, toCSV, download, dlButton, init, REGION, CATALOG };
})();
