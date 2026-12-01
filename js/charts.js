/* Panorama Pro · gráficos SVG propios: línea, barras, barras horizontales, anillo, radar, medidor, pila y chispa.
   Reglas: marcas finas, un solo eje Y, tooltip en hover, leyenda con ≥2 series, colores categóricos en orden fijo. */
(function () {
  'use strict';
  const { h, fmt, tooltip } = PP;
  const PALETTE = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)'];
  const color = (s, i) => s.color || PALETTE[i % PALETTE.length];

  function nice(min, max, count = 4) {
    if (min === max) { max = min + (Math.abs(min) || 1); min = min - (Math.abs(min) * 0.1 || 0); }
    const span = max - min, raw = span / count, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) || raw;
    const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step, ticks = [];
    for (let v = lo; v <= hi + step / 2; v += step) ticks.push(+v.toFixed(10));
    return { lo, hi, ticks };
  }
  const width = el => Math.max(260, Math.round(el.clientWidth || el.parentElement?.clientWidth || 600));
  const ttRow = (c, label, val) => h('div', { class: 'tt-row' }, c ? h('i', { style: { background: c } }) : null, h('span', null, label + ': '), h('b', null, val));

  function legend(series) {
    if (!series || series.length < 2) return null;
    return h('div', { class: 'legend' }, series.map((s, i) => h('span', null, h('i', { style: { background: color(s, i) } }), s.name)));
  }

  /* ---------- Línea / área con crosshair ---------- */
  function line(el, o) {
    PP.clear(el); el.classList.add('chart');
    const W = width(el), H = o.height || 240, P = { l: 56, r: 16, t: 14, b: 30 };
    const series = o.series.filter(s => s.values.length);
    if (!series.length) return el.appendChild(h('p', { class: 'muted small' }, 'Sin datos para graficar.'));
    const n = Math.max(...series.map(s => s.values.length));
    const all = series.flatMap(s => s.values.map(v => v.y)).concat((o.refLines || []).map(r => r.y));
    let mn = Math.min(...all), mx = Math.max(...all);
    if (o.zero) mn = Math.min(0, mn);
    const pad = (mx - mn) * 0.08 || 1; const sc = nice(o.zero ? mn : mn - pad, mx + pad, 4);
    const x = i => P.l + (n === 1 ? (W - P.l - P.r) / 2 : (i * (W - P.l - P.r)) / (n - 1));
    const y = v => P.t + (1 - (v - sc.lo) / (sc.hi - sc.lo)) * (H - P.t - P.b);
    const yF = o.yFmt || (v => fmt.num(v)), xF = o.xFmt || (v => v);
    const svg = h('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.label || 'Gráfico de línea' });
    sc.ticks.forEach(t => { svg.appendChild(h('line', { class: 'grid-l', x1: P.l, x2: W - P.r, y1: y(t), y2: y(t) })); svg.appendChild(h('text', { x: P.l - 8, y: y(t) + 4, 'text-anchor': 'end' }, yF(t))); });
    const labels = series[0].values.map(v => v.x);
    const every = Math.ceil(n / Math.max(2, Math.floor((W - P.l) / 80)));
    labels.forEach((l, i) => { if ((i % every === 0 && (n - 1 - i) >= every * 0.7) || i === n - 1) svg.appendChild(h('text', { x: x(i), y: H - 8, 'text-anchor': i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle' }, xF(l))); });
    (o.refLines || []).forEach(r => {
      svg.appendChild(h('line', { x1: P.l, x2: W - P.r, y1: y(r.y), y2: y(r.y), style: 'stroke:' + (r.color || 'var(--warn)') + ';stroke-width:1.5;stroke-dasharray:5 4' }));
      svg.appendChild(h('text', { x: W - P.r, y: y(r.y) - 6, 'text-anchor': 'end', class: 'lbl' }, r.label));
    });
    series.forEach((s, si) => {
      const c = color(s, si), pts = s.values.map((v, i) => [x(i), y(v.y)]);
      const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
      if (o.area !== false && series.length === 1) {
        const gid = 'g' + Math.random().toString(36).slice(2, 7);
        svg.appendChild(h('defs', null, h('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, h('stop', { offset: '0', style: `stop-color:${c};stop-opacity:.22` }), h('stop', { offset: '1', style: `stop-color:${c};stop-opacity:0` }))));
        svg.appendChild(h('path', { d: d + ` L${pts[pts.length - 1][0]} ${H - P.b} L${pts[0][0]} ${H - P.b} Z`, style: `fill:url(#${gid})` }));
      }
      svg.appendChild(h('path', { d, style: `fill:none;stroke:${c};stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round` + (s.dashed ? ';stroke-dasharray:6 5' : '') }));
      const last = pts[pts.length - 1];
      svg.appendChild(h('circle', { cx: last[0], cy: last[1], r: 4.5, style: `fill:${c};stroke:var(--surface);stroke-width:2` }));
    });
    const cross = h('line', { y1: P.t, y2: H - P.b, style: 'stroke:var(--line-2);stroke-width:1', visibility: 'hidden' });
    const dots = series.map((s, si) => h('circle', { r: 5, style: `fill:${color(s, si)};stroke:var(--surface);stroke-width:2`, visibility: 'hidden' }));
    svg.appendChild(cross); dots.forEach(d => svg.appendChild(d));
    const hit = h('rect', { class: 'hit', x: P.l, y: P.t, width: W - P.l - P.r, height: H - P.t - P.b });
    hit.addEventListener('mousemove', e => {
      const r = svg.getBoundingClientRect(), mxp = ((e.clientX - r.left) / r.width) * W;
      const i = PP.clamp(Math.round(((mxp - P.l) / (W - P.l - P.r)) * (n - 1)), 0, n - 1);
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
      series.forEach((s, si) => { const v = s.values[i]; if (!v) return; dots[si].setAttribute('cx', x(i)); dots[si].setAttribute('cy', y(v.y)); dots[si].setAttribute('visibility', 'visible'); });
      tooltip.show(h('div', null, h('div', { style: { fontWeight: 700, marginBottom: '4px' } }, xF(labels[i], true)), series.map((s, si) => s.values[i] ? ttRow(series.length > 1 ? color(s, si) : null, s.name, yF(s.values[i].y)) : null)), e.clientX, e.clientY);
    });
    hit.addEventListener('mouseleave', () => { cross.setAttribute('visibility', 'hidden'); dots.forEach(d => d.setAttribute('visibility', 'hidden')); tooltip.hide(); });
    svg.appendChild(hit);
    el.appendChild(svg);
    const lg = legend(series); if (lg) el.appendChild(lg);
    return el;
  }

  /* ---------- Barras verticales (agrupadas) ---------- */
  function bars(el, o) {
    PP.clear(el); el.classList.add('chart');
    const W = width(el), H = o.height || 240, P = { l: 58, r: 10, t: 16, b: 34 };
    const series = o.series, labels = o.labels, n = labels.length;
    if (!n) return el.appendChild(h('p', { class: 'muted small' }, 'Sin datos para graficar.'));
    const vals = series.flatMap(s => s.values);
    const sc = nice(Math.min(0, ...vals), Math.max(0, ...vals), 4);
    const y = v => P.t + (1 - (v - sc.lo) / (sc.hi - sc.lo)) * (H - P.t - P.b);
    const yF = o.yFmt || (v => fmt.num(v));
    const band = (W - P.l - P.r) / n, inner = Math.min(band * 0.72, 26 * series.length + 8), bw = (inner - (series.length - 1) * 2) / series.length;
    const svg = h('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.label || 'Gráfico de barras' });
    sc.ticks.forEach(t => { svg.appendChild(h('line', { class: t === 0 ? 'axis-l' : 'grid-l', x1: P.l, x2: W - P.r, y1: y(t), y2: y(t) })); svg.appendChild(h('text', { x: P.l - 8, y: y(t) + 4, 'text-anchor': 'end' }, yF(t))); });
    const every = Math.ceil(n / Math.max(2, Math.floor((W - P.l) / 64)));
    labels.forEach((l, i) => {
      const x0 = P.l + band * i + (band - inner) / 2;
      const showAll = n <= 7, lt = String(o.xFmt ? o.xFmt(l) : l), mc = Math.max(4, Math.floor(band / 6.4));
      if (showAll || i % every === 0) svg.appendChild(h('text', { x: P.l + band * i + band / 2, y: H - 10, 'text-anchor': 'middle' }, showAll && lt.length > mc ? lt.slice(0, mc - 1) + '…' : lt));
      series.forEach((s, si) => {
        const v = s.values[i]; if (!Number.isFinite(v)) return;
        const c = (o.colorFor && o.colorFor(i, si, v)) || color(s, si);
        const yy = Math.min(y(v), y(0)), hh = Math.max(1.5, Math.abs(y(v) - y(0))), xx = x0 + si * (bw + 2), r = Math.min(4, bw / 2, hh);
        const d = v >= 0
          ? `M${xx} ${yy + hh}V${yy + r}Q${xx} ${yy} ${xx + r} ${yy}H${xx + bw - r}Q${xx + bw} ${yy} ${xx + bw} ${yy + r}V${yy + hh}Z`
          : `M${xx} ${yy}V${yy + hh - r}Q${xx} ${yy + hh} ${xx + r} ${yy + hh}H${xx + bw - r}Q${xx + bw} ${yy + hh} ${xx + bw} ${yy + hh - r}V${yy}Z`;
        const bar = h('path', { d, class: 'mk', style: `fill:${c}` });
        const hit = h('rect', { x: P.l + band * i, y: P.t, width: band, height: H - P.t - P.b, class: 'hit' });
        const show = e => tooltip.show(h('div', null, h('div', { style: { fontWeight: 700, marginBottom: '4px' } }, o.xFmt ? o.xFmt(l) : l), series.map((ss, k) => Number.isFinite(ss.values[i]) ? ttRow(series.length > 1 ? color(ss, k) : null, ss.name, yF(ss.values[i])) : null)), e.clientX, e.clientY);
        if (si === 0) { hit.addEventListener('mousemove', show); hit.addEventListener('mouseleave', tooltip.hide); svg.appendChild(bar); svg.appendChild(hit); }
        else svg.insertBefore(bar, svg.lastChild);
        if (o.valueLabels && series.length === 1) svg.appendChild(h('text', { x: xx + bw / 2, y: v >= 0 ? yy - 6 : yy + hh + 14, 'text-anchor': 'middle', class: 'val-l' }, (o.valueFmt || yF)(v)));
      });
    });
    el.appendChild(svg);
    const lg = legend(series); if (lg) el.appendChild(lg);
    return el;
  }

  /* ---------- Barras horizontales (rankings) ---------- */
  function hbars(el, o) {
    PP.clear(el); el.classList.add('chart');
    const items = o.items; if (!items.length) return el.appendChild(h('p', { class: 'muted small' }, 'Sin datos.'));
    const W = width(el), rowH = o.rowH || 38, labW = Math.min(o.labelWidth || 170, W * 0.42), valW = o.valueWidth || 92;
    const H = items.length * rowH + 6;
    const max = o.max || Math.max(...items.map(i => Math.abs(i.value))) || 1;
    const svg = h('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.label || 'Ranking' });
    const F = o.fmt || (v => fmt.num(v));
    items.forEach((it, i) => {
      const y0 = i * rowH + 4, bw = Math.max(3, ((W - labW - valW - 12) * Math.abs(it.value)) / max);
      const c = it.color || (o.highlight !== undefined ? (i === o.highlight ? 'var(--brand)' : 'color-mix(in oklab, var(--brand) 30%, var(--surface-3))') : 'var(--brand)');
      const maxCh = Math.max(6, Math.floor(labW / 7.2) - 1); const txt = it.label.length > maxCh ? it.label.slice(0, maxCh - 1) + '…' : it.label;
      svg.appendChild(h('text', { x: 0, y: y0 + rowH / 2, class: 'lbl', 'dominant-baseline': 'middle', style: 'font-size:12.5px' }, txt));
      svg.appendChild(h('rect', { x: labW, y: y0 + rowH / 2 - 7, width: W - labW - valW - 12, height: 14, rx: 7, style: 'fill:var(--surface-2)' }));
      const bar = h('rect', { x: labW, y: y0 + rowH / 2 - 7, width: bw, height: 14, rx: 7, class: 'mk', style: `fill:${c}` });
      svg.appendChild(bar);
      svg.appendChild(h('text', { x: W, y: y0 + rowH / 2, 'text-anchor': 'end', 'dominant-baseline': 'middle', class: 'val-l', style: 'font-size:12.5px' }, F(it.value)));
      const hit = h('rect', { x: 0, y: y0, width: W, height: rowH, class: 'hit' });
      hit.addEventListener('mousemove', e => tooltip.show(h('div', null, h('div', { style: { fontWeight: 700 } }, it.label), h('div', null, F(it.value)), it.sub ? h('div', { style: { opacity: .8 } }, it.sub) : null), e.clientX, e.clientY));
      hit.addEventListener('mouseleave', tooltip.hide);
      if (o.onClick) { hit.style.cursor = 'pointer'; hit.addEventListener('click', () => o.onClick(it)); }
      svg.appendChild(hit);
    });
    el.appendChild(svg);
    return el;
  }

  /* ---------- Anillo ---------- */
  function donut(el, o) {
    PP.clear(el); el.classList.add('chart');
    const items = o.items.filter(i => i.value > 0), total = PP.sum(items, i => i.value);
    const S = o.size || 200, R = S / 2 - 6, r = R * 0.64, cx = S / 2, cy = S / 2;
    const svg = h('svg', { viewBox: `0 0 ${S} ${S}`, role: 'img', 'aria-label': o.label || 'Distribución', style: `max-width:${S}px;margin:0 auto` });
    const F = o.fmt || (v => fmt.num(v));
    if (!total) svg.appendChild(h('circle', { cx, cy, r: (R + r) / 2, style: `fill:none;stroke:var(--surface-3);stroke-width:${R - r}` }));
    let a0 = -Math.PI / 2;
    const gap = items.length > 1 ? 0.025 : 0;
    items.forEach((it, i) => {
      const a = (it.value / total) * Math.PI * 2, a1 = a0 + a;
      const s0 = a0 + gap / 2, s1 = Math.max(s0 + 0.001, a1 - gap / 2), large = s1 - s0 > Math.PI ? 1 : 0;
      const p = (rad, ang) => [cx + rad * Math.cos(ang), cy + rad * Math.sin(ang)];
      const [x1, y1] = p(R, s0), [x2, y2] = p(R, s1), [x3, y3] = p(r, s1), [x4, y4] = p(r, s0);
      const d = items.length === 1 ? `M${cx} ${cy - R}A${R} ${R} 0 1 1 ${cx - 0.01} ${cy - R}L${cx - 0.01} ${cy - r}A${r} ${r} 0 1 0 ${cx} ${cy - r}Z`
        : `M${x1} ${y1}A${R} ${R} 0 ${large} 1 ${x2} ${y2}L${x3} ${y3}A${r} ${r} 0 ${large} 0 ${x4} ${y4}Z`;
      const c = it.color || PALETTE[i % PALETTE.length];
      const seg = h('path', { d, class: 'mk', style: `fill:${c}` });
      seg.addEventListener('mousemove', e => { el.classList.add('dim'); seg.classList.add('on'); tooltip.show(h('div', null, ttRow(c, it.label, F(it.value)), h('div', { style: { opacity: .8 } }, fmt.pct((it.value / total) * 100))), e.clientX, e.clientY); });
      seg.addEventListener('mouseleave', () => { el.classList.remove('dim'); seg.classList.remove('on'); tooltip.hide(); });
      if (o.onClick) { seg.style.cursor = 'pointer'; seg.addEventListener('click', () => o.onClick(it)); }
      svg.appendChild(seg);
      a0 = a1;
    });
    if (o.center) {
      svg.appendChild(h('text', { x: cx, y: cy + 2, 'text-anchor': 'middle', class: 'val-l', style: `font-size:${S / 8}px` }, o.center.value));
      svg.appendChild(h('text', { x: cx, y: cy + S / 9, 'text-anchor': 'middle', style: 'font-size:11px' }, o.center.label));
    }
    el.appendChild(svg);
    if (o.legend !== false) el.appendChild(h('div', { class: 'legend', style: { justifyContent: 'center' } }, items.map((it, i) => h('span', null, h('i', { style: { background: it.color || PALETTE[i % PALETTE.length] } }), it.label + ' · ' + fmt.pct((it.value / total) * 100, 0)))));
    return el;
  }

  /* ---------- Radar ---------- */
  function radar(el, o) {
    PP.clear(el); el.classList.add('chart');
    const S = o.size || 300, cx = S / 2, cy = S / 2, R = S / 2 - 46, n = o.axes.length, max = o.max || 5;
    const svg = h('svg', { viewBox: `0 0 ${S} ${S}`, role: 'img', 'aria-label': o.label || 'Radar', style: `max-width:${S + 40}px;margin:0 auto` });
    const pt = (i, v) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [cx + R * (v / max) * Math.cos(a), cy + R * (v / max) * Math.sin(a)]; };
    for (let k = 1; k <= max; k++) svg.appendChild(h('polygon', { points: o.axes.map((_, i) => pt(i, k).join(',')).join(' '), style: 'fill:none;stroke:var(--line-2);stroke-width:1' }));
    o.axes.forEach((a, i) => {
      const [x, y] = pt(i, max); svg.appendChild(h('line', { x1: cx, y1: cy, x2: x, y2: y, class: 'grid-l' }));
      const [lx, ly] = pt(i, max * 1.2);
      svg.appendChild(h('text', { x: lx, y: ly + 4, 'text-anchor': Math.abs(lx - cx) < 8 ? 'middle' : lx > cx ? 'start' : 'end', class: 'lbl', style: 'font-size:11.5px' }, a));
    });
    o.series.forEach((s, si) => {
      const c = color(s, si), pts = s.values.map((v, i) => pt(i, v));
      const poly = h('polygon', { points: pts.map(p => p.join(',')).join(' '), class: 'mk', style: `fill:${c};fill-opacity:.14;stroke:${c};stroke-width:2;stroke-linejoin:round` });
      svg.appendChild(poly);
      pts.forEach((p, i) => {
        const dot = h('circle', { cx: p[0], cy: p[1], r: 4, style: `fill:${c};stroke:var(--surface);stroke-width:1.5` });
        dot.addEventListener('mousemove', e => tooltip.show(ttRow(c, s.name + ' · ' + o.axes[i], fmt.num(s.values[i], 1) + ' / ' + max), e.clientX, e.clientY));
        dot.addEventListener('mouseleave', tooltip.hide);
        svg.appendChild(dot);
      });
    });
    el.appendChild(svg);
    const lg = legend(o.series); if (lg) { lg.style.justifyContent = 'center'; el.appendChild(lg); }
    return el;
  }

  /* ---------- Medidor (0–100) ---------- */
  function gauge(el, o) {
    PP.clear(el); el.classList.add('chart', 'gauge-wrap');
    const S = o.size || 180, cx = S / 2, cy = S * 0.58, R = S / 2 - 12, v = PP.clamp(o.value, 0, 100);
    const arc = (a0, a1) => { const p = a => [cx + R * Math.cos(a), cy + R * Math.sin(a)]; const [x0, y0] = p(a0), [x1, y1] = p(a1); return `M${x0} ${y0}A${R} ${R} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1}`; };
    const start = Math.PI * 0.85, end = Math.PI * 2.15, cur = start + ((end - start) * v) / 100;
    const tone = v >= 70 ? 'var(--good)' : v >= 45 ? 'var(--warn)' : 'var(--bad)';
    const svg = h('svg', { viewBox: `0 0 ${S} ${S * 0.86}`, role: 'img', 'aria-label': (o.label || 'Índice') + ': ' + Math.round(v) + ' de 100', style: `max-width:${S}px` },
      h('path', { d: arc(start, end), style: 'fill:none;stroke:var(--surface-3);stroke-width:14;stroke-linecap:round' }),
      v > 0 ? h('path', { d: arc(start, cur), style: `fill:none;stroke:${tone};stroke-width:14;stroke-linecap:round` }) : null,
      h('text', { x: cx, y: cy + 6, 'text-anchor': 'middle', class: 'val-l', style: `font-size:${S / 4.6}px` }, Math.round(v)),
      h('text', { x: cx, y: cy + S / 6.2, 'text-anchor': 'middle', style: 'font-size:11.5px' }, o.label || 'de 100'));
    el.appendChild(svg);
    return el;
  }

  /* ---------- Barra apilada única (composición de un costo) ---------- */
  function stack(el, o) {
    PP.clear(el); el.classList.add('chart');
    const items = o.items.filter(i => i.value > 0), total = PP.sum(items, i => i.value);
    const F = o.fmt || (v => fmt.num(v));
    const row = h('div', { style: { display: 'flex', gap: '2px', height: (o.height || 22) + 'px', borderRadius: '8px', overflow: 'hidden' } });
    items.forEach((it, i) => {
      const c = it.color || PALETTE[i % PALETTE.length];
      const seg = h('div', { style: { flex: String(it.value), background: c, minWidth: '3px' } });
      seg.addEventListener('mousemove', e => tooltip.show(h('div', null, ttRow(c, it.label, F(it.value)), h('div', { style: { opacity: .8 } }, fmt.pct((it.value / total) * 100))), e.clientX, e.clientY));
      seg.addEventListener('mouseleave', tooltip.hide);
      row.appendChild(seg);
    });
    el.appendChild(row);
    el.appendChild(h('div', { class: 'legend' }, items.map((it, i) => h('span', null, h('i', { style: { background: it.color || PALETTE[i % PALETTE.length] } }), it.label + ' ' + fmt.pct((it.value / total) * 100, 0)))));
    return el;
  }

  /* ---------- Chispa (sparkline) ---------- */
  function spark(values, o = {}) {
    const W = 100, H = 34, mn = Math.min(...values), mx = Math.max(...values), span = mx - mn || 1;
    const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - 3 - ((v - mn) / span) * (H - 6)]);
    const c = o.color || 'var(--brand)';
    return h('svg', { viewBox: `0 0 ${W} ${H}`, class: o.cls || '', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
      h('path', { d: pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' '), style: `fill:none;stroke:${c};stroke-width:2;vector-effect:non-scaling-stroke;stroke-linecap:round;stroke-linejoin:round` }));
  }

  PP.chart = { line, bars, hbars, donut, radar, gauge, stack, spark, legend, PALETTE, nice };
})();
