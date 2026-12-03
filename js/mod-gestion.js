/* Panorama Pro · Riesgos (matriz 5×5) y Decisiones (bitácora con resultado esperado vs. real). */
(function () {
  'use strict';
  const { h, icon, fmt } = PP;
  const CATS = ['Económico', 'Político', 'Social', 'Tecnológico', 'Ambiental', 'Legal', 'Operativo', 'Financiero', 'Proveedores', 'Clientes'];
  const level = s => (s >= 15 ? ['critical', 'Crítico', 'bad'] : s >= 10 ? ['high', 'Alto', 'warn'] : s >= 5 ? ['medium', 'Medio', 'info'] : ['low', 'Bajo', 'good']);
  const PROB = ['', 'Rara vez', 'Poco probable', 'Posible', 'Probable', 'Casi seguro'];
  const IMP = ['', 'Mínimo', 'Menor', 'Moderado', 'Mayor', 'Grave'];
  let cellFilter = null, riskView = 'abiertos', decView = '';

  /* ---------------- Riesgos ---------------- */
  function editRisk(r = {}) {
    const f = h('form', { class: 'form-grid two' },
      PP.field({ label: '¿Qué podría salir mal?', name: 'title', value: r.title, span: 'span-2', required: true }),
      PP.field({ label: 'Categoría', name: 'category', type: 'select', value: r.category || 'Operativo', options: CATS }),
      PP.field({ label: 'Responsable', name: 'owner', value: r.owner }),
      PP.field({ label: 'Probabilidad', name: 'prob', type: 'select', value: r.prob || 3, options: [1, 2, 3, 4, 5].map(v => [v, v + ' · ' + PROB[v]]) }),
      PP.field({ label: 'Impacto', name: 'impact', type: 'select', value: r.impact || 3, options: [1, 2, 3, 4, 5].map(v => [v, v + ' · ' + IMP[v]]) }),
      PP.field({ label: '¿Qué haremos para evitarlo o reducirlo?', name: 'mitigation', type: 'textarea', value: r.mitigation, span: 'span-2' }),
      PP.field({ label: 'Próxima revisión', name: 'review', type: 'date', value: r.review || PP.addDays(PP.today(), 30) }),
      PP.field({ label: 'Estado', name: 'status', type: 'select', value: r.status || 'abierto', options: [['abierto', 'Abierto'], ['mitigando', 'En mitigación'], ['cerrado', 'Cerrado']] }));
    PP.modal({ title: r.id ? 'Editar riesgo' : 'Nuevo riesgo', body: f, wide: true, actions: [
      ...(r.id ? [{ label: 'Eliminar', kind: 'danger', icon: 'trash', onClick: () => { PP.remove('risks', r.id); PP.render(); } }] : []),
      { label: 'Cancelar', kind: 'ghost' },
      { label: 'Guardar', kind: 'primary', onClick: () => { const v = PP.read(f); if (!v.title) { PP.toast('Describe el riesgo', 'bad'); return false; } v.prob = Number(v.prob); v.impact = Number(v.impact); PP.upsert('risks', { ...r, ...v }); PP.toast('Riesgo guardado · prioridad ' + v.prob * v.impact + '/25'); PP.render(); } }] });
  }

  function risks(el) {
    const d = PP.db();
    if (PP.intent === 'new') setTimeout(() => editRisk(), 50);
    el.append(PP.hero({ title: 'Riesgos', text: 'Qué puede salir mal y quién lo está cuidando.', art: PPArt.riesgos,
      actions: [PP.btn('Nuevo riesgo', () => editRisk(), 'primary', 'plus')] }));
    const open = d.risks.filter(r => r.status !== 'cerrado');
    el.append(PP.source({ name: d.demo ? 'Evaluaciones registradas, incluidos ejemplos' : 'Probabilidad e impacto registrados', kind: 'tuyo' }));
    if (!d.risks.length) return el.append(PP.card(null, null, PP.empty({ art: PPArt.riesgos, title: 'Sin riesgos registrados', text: 'Empieza por 3 a 5 cosas que te quitan el sueño: dólar, proveedores, clima, clientes, normas…', action: PP.btn('Registrar el primero', () => editRisk(), 'primary', 'plus') })));
    const cnt = k => open.filter(r => level(r.prob * r.impact)[0] === k).length;
    el.append(h('div', { class: 'grid g4' },
      PP.kpi({ label: 'Abiertos', value: String(open.length), icon: 'shield', sub: d.risks.length - open.length + ' cerrados' }),
      PP.kpi({ label: 'Críticos', value: String(cnt('critical')), icon: 'alert', tone: cnt('critical') ? 'red' : '', sub: 'Prioridad 15 a 25' }),
      PP.kpi({ label: 'Altos', value: String(cnt('high')), icon: 'flag', tone: cnt('high') ? 'amber' : '', sub: 'Prioridad 10 a 14' }),
      PP.kpi({ label: 'Revisiones vencidas', value: String(open.filter(r => r.review && r.review < PP.today()).length), icon: 'clock', tone: 'blue', sub: 'Pendientes de seguimiento' })));
    // Matriz
    const mx = h('div', { class: 'matrix', role: 'grid', 'aria-label': 'Matriz de probabilidad por impacto' });
    for (let imp = 5; imp >= 1; imp--) {
      mx.append(h('div', { class: 'axis' }, String(imp)));
      for (let p = 1; p <= 5; p++) {
        const n = open.filter(r => r.prob === p && r.impact === imp).length, lv = level(p * imp);
        mx.append(h('button', { type: 'button', class: 'cell lv-' + lv[0] + (n ? '' : ' empty-c'), style: { opacity: n ? 1 : 0.35, outline: cellFilter && cellFilter[0] === p && cellFilter[1] === imp ? '3px solid var(--ink)' : null }, title: `Probabilidad ${p} (${PROB[p]}) · Impacto ${imp} (${IMP[imp]}) · ${n} riesgos`, 'aria-label': `Probabilidad ${p}, impacto ${imp}: ${n} riesgos`, onclick: () => { cellFilter = cellFilter && cellFilter[0] === p && cellFilter[1] === imp ? null : [p, imp]; PP.render(); } }, n ? String(n) : '·'));
      }
    }
    mx.append(h('div'), ...[1, 2, 3, 4, 5].map(p => h('div', { class: 'axis', style: { paddingTop: '4px' } }, String(p))));
    el.append(h('div', { class: 'grid g2 mt', style: { alignItems: 'start' } },
      PP.card('Mapa de calor', 'Toca una celda para filtrar · ↑ impacto · → probabilidad', h('div', null, mx, h('div', { class: 'legend' }, [['low', 'Bajo'], ['medium', 'Medio'], ['high', 'Alto'], ['critical', 'Crítico']].map(([k, l]) => h('span', null, h('i', { class: 'lv-' + k }), l))))),
      PP.fold('Riesgos por categoría', box => { const donut = h('div'); box.append(donut); const byC = {}; open.forEach(r => (byC[r.category] = (byC[r.category] || 0) + 1)); PP.chart.donut(donut, { items: Object.entries(byC).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([label, value]) => ({ label, value })), center: { value: String(open.length), label: 'abiertos' } }); }, { icon: 'pie' })));
    // Lista
    let rows = (riskView === 'abiertos' ? open : d.risks).slice();
    if (cellFilter) rows = rows.filter(r => r.prob === cellFilter[0] && r.impact === cellFilter[1]);
    rows.sort((a, b) => b.prob * b.impact - a.prob * a.impact);
    el.append(h('div', { class: 'section-title' }, h('h2', null, cellFilter ? `Riesgos con probabilidad ${cellFilter[0]} e impacto ${cellFilter[1]}` : 'Lista de riesgos'),
      h('div', { class: 'row' }, cellFilter ? PP.btn('Quitar filtro', () => { cellFilter = null; PP.render(); }, 'ghost sm', 'x') : null, PP.seg([['abiertos', 'Abiertos'], ['todos', 'Todos']], riskView, v => { riskView = v; PP.render(); }))));
    el.append(PP.card(null, null, rows.length ? PP.table([
      { label: 'Prioridad', render: r => { const lv = level(r.prob * r.impact); return h('span', { class: 'badge ' + lv[2] }, r.prob * r.impact + ' · ' + lv[1]); } },
      { label: 'Riesgo', render: r => h('div', null, h('strong', null, r.title), h('div', { class: 'tiny muted' }, r.category + (r.mitigation ? ' · ' + r.mitigation.slice(0, 80) + (r.mitigation.length > 80 ? '…' : '') : ''))) },
      { label: 'Responsable', render: r => r.owner || h('span', { class: 'muted' }, 'Sin asignar') },
      { label: 'Revisión', render: r => h('span', { style: { color: r.review && r.review < PP.today() && r.status !== 'cerrado' ? 'var(--bad)' : 'inherit' } }, fmt.date(r.review)) },
      { label: 'Estado', render: r => PP.badge(r.status === 'cerrado' ? 'Cerrado' : r.status === 'mitigando' ? 'En mitigación' : 'Abierto', r.status === 'cerrado' ? '' : 'brand') },
      { label: '', cls: 'acts', render: r => h('button', { class: 'btn icon sm ghost', type: 'button', 'aria-label': 'Editar', onclick: () => editRisk(r) }, icon('edit')) }
    ], rows) : h('p', { class: 'muted' }, 'No hay riesgos en este filtro.'), PP.exp.menu(() => ({ file: 'riesgos', name: 'Riesgos', title: 'Matriz de riesgos · ' + PP.co().name, columns: [{ label: 'Riesgo', key: 'title', width: 36 }, { label: 'Categoría', key: 'category' }, { label: 'Probabilidad', key: 'prob', type: 'number' }, { label: 'Impacto', key: 'impact', type: 'number' }, { label: 'Prioridad', key: r => r.prob * r.impact, type: 'number' }, { label: 'Nivel', key: r => level(r.prob * r.impact)[1] }, { label: 'Mitigación', key: 'mitigation', width: 40 }, { label: 'Responsable', key: 'owner' }, { label: 'Revisión', key: 'review' }, { label: 'Estado', key: 'status' }], rows: d.risks }))));
  }

  /* ---------------- Decisiones ----------------
     Una decisión = las opciones que había, la que elegiste, un número que esperas lograr y una fecha para revisarlo.
     Al revisar anotas el número real y Panorama dice si salió mejor, igual o peor. */
  const UNITS = [['COP', 'Pesos ($)'], ['%', 'Porcentaje (%)'], ['und', 'Unidades'], ['dias', 'Días'], ['otro', 'Otro número']];
  const TOL = 0.03; // ±3 % se considera «como se esperaba»
  const fmtU = (v, unit) => !Number.isFinite(v) ? '—' : unit === 'COP' ? fmt.cop(v) : unit === '%' ? fmt.pct(v) : unit === 'dias' ? fmt.num(v, 1) + ' días' : unit === 'und' ? fmt.num(v) + ' und' : unit === 'pts' ? fmt.num(v, 2) + ' pts' : fmt.num(v, 2);
  const hasMetric = x => !!(x.metric && Number.isFinite(x.metric.expected));
  /** Compara real contra esperado según si conviene que el número baje o suba. */
  function verdict(m, actual) {
    if (!m || !Number.isFinite(m.expected) || !Number.isFinite(actual)) return null;
    const diff = actual - m.expected, base = Math.abs(m.expected) || 1, rel = diff / base;
    const good = m.better === 'higher' ? rel : -rel; // > 0 = salió a favor
    const outcome = Math.abs(rel) <= TOL ? 'igual' : good > 0 ? 'mejor' : 'peor';
    return { diff, rel, outcome, gain: m.better === 'higher' ? diff : -diff };
  }
  const OUT = { mejor: ['Mejor de lo esperado', 'good'], igual: ['Como se esperaba', 'info'], peor: ['Peor de lo esperado', 'bad'] };
  /** Texto corto del resultado esperado (se guarda también para Excel, Word y versiones anteriores). */
  const expectedText = m => (m && Number.isFinite(m.expected) ? (m.label || 'Resultado') + ': ' + fmtU(m.expected, m.unit) + (m.better === 'higher' ? ' o más' : ' o menos') : '');

  PP.decide = (pre = {}) => {
    const optUnit = pre.optUnit || pre.metric?.unit || 'COP';
    let opts = (pre.options && pre.options.length ? pre.options : pre.chosen ? [{ name: pre.chosen }, { name: '' }] : [{ name: '' }, { name: '' }]).map(o => ({ name: o.name || '', value: Number.isFinite(o.value) ? o.value : NaN, note: o.note || '' }));
    let chosen = pre.chosen || '';
    const metric = Object.assign({ label: '', unit: optUnit === 'pts' ? 'COP' : optUnit, better: 'lower', expected: NaN }, pre.metric || {});
    let autoExpected = !pre.id && !!pre.metric; // el esperado sigue a la opción elegida hasta que el usuario lo cambie

    const optBox = h('div', { class: 'dec-opts' });
    const expIn = h('input', { class: 'input', type: 'number', step: 'any', inputmode: 'decimal', value: Number.isFinite(metric.expected) ? metric.expected : '', 'aria-label': 'Valor esperado', oninput: e => { metric.expected = e.target.value === '' ? NaN : Number(e.target.value); autoExpected = false; } });
    const syncExpected = () => {
      const o = opts.find(x => x.name && x.name === chosen);
      if (autoExpected && o && Number.isFinite(o.value) && optUnit === metric.unit) { metric.expected = o.value; expIn.value = +o.value.toFixed(2); }
    };
    function drawOpts() {
      PP.clear(optBox);
      opts.forEach((o, i) => {
        const isChosen = !!o.name && o.name === chosen;
        optBox.append(h('div', { class: 'dec-opt' + (isChosen ? ' on' : '') },
          h('button', { type: 'button', class: 'dec-pick', role: 'radio', 'aria-checked': String(isChosen), 'aria-label': 'Elegir esta opción', title: 'Marcar como la elegida', onclick: () => { if (!o.name) return PP.toast('Escribe primero el nombre de la opción', 'bad'); chosen = o.name; syncExpected(); drawOpts(); } }, isChosen ? icon('check', 'sm') : null),
          h('input', { class: 'input', value: o.name, placeholder: 'Opción ' + (i + 1), 'aria-label': 'Nombre de la opción ' + (i + 1), oninput: e => { const was = o.name === chosen; o.name = e.target.value; if (was) chosen = o.name; } }),
          h('input', { class: 'input', type: 'number', step: 'any', inputmode: 'decimal', value: Number.isFinite(o.value) ? +o.value.toFixed(2) : '', placeholder: optUnit === 'COP' ? 'Valor $ (opcional)' : 'Valor (opcional)', 'aria-label': 'Valor de la opción ' + (i + 1), oninput: e => { o.value = e.target.value === '' ? NaN : Number(e.target.value); if (o.name === chosen) syncExpected(); } }),
          opts.length > 1 ? h('button', { type: 'button', class: 'btn icon sm ghost', 'aria-label': 'Quitar opción', onclick: () => { if (o.name === chosen) chosen = ''; opts.splice(i, 1); drawOpts(); } }, icon('x', 'sm')) : h('span')));
      });
      if (opts.length < 8) optBox.append(h('div', null, PP.btn('Agregar opción', () => { opts.push({ name: '', value: NaN }); drawOpts(); }, 'ghost sm', 'plus')));
    }
    drawOpts();

    const f = h('form', { class: 'stack', onsubmit: e => e.preventDefault() },
      PP.field({ label: '¿Qué decidiste?', name: 'title', value: pre.title, required: true, placeholder: 'Ej.: Con qué proveedor compro las camisetas de diciembre' }),
      h('div', { class: 'field' }, h('span', null, 'Opciones que tenías · toca el círculo de la que elegiste'), optBox),
      h('div', { class: 'dec-metric' },
        h('h4', null, '¿Cómo sabrás si funcionó?'),
        h('p', { class: 'small muted' }, 'Pon un número que puedas comprobar después: lo que esperas pagar, vender, ahorrar o tardar.'),
        h('div', { class: 'form-grid two mt-s' },
          PP.field({ label: 'Qué vas a medir', name: 'mLabel', value: metric.label, placeholder: 'Ej.: Costo por unidad' }),
          h('label', { class: 'field' }, h('span', null, 'Valor esperado'), expIn),
          PP.field({ label: 'En qué se mide', name: 'mUnit', type: 'select', value: metric.unit, options: UNITS }),
          PP.field({ label: '¿Qué es bueno?', name: 'mBetter', type: 'select', value: metric.better, options: [['lower', 'Que baje (costos, días)'], ['higher', 'Que suba (ventas, margen)']] }))),
      PP.field({ label: '¿Por qué elegiste esa opción?', name: 'context', type: 'textarea', value: pre.context, placeholder: 'Lo que pesó en la decisión. Te servirá al revisar.' }),
      h('div', { class: 'form-grid three' },
        PP.field({ label: 'Responsable', name: 'owner', value: pre.owner }),
        PP.field({ label: 'Fecha de la decisión', name: 'date', type: 'date', value: pre.date || PP.today() }),
        PP.field({ label: '¿Cuándo revisamos?', name: 'review', type: 'date', value: pre.review || PP.addDays(PP.today(), 30), hint: 'Cuando ya se pueda saber el resultado' })));

    PP.modal({ title: pre.id ? 'Editar decisión' : 'Registrar decisión', body: f, wide: true, actions: [{ label: 'Cancelar', kind: 'ghost' }, { label: 'Guardar', kind: 'primary', onClick: () => {
      const v = PP.read(f);
      if (!v.title) { PP.toast('Escribe qué decidiste', 'bad'); return false; }
      const options = opts.filter(o => o.name.trim()).map(o => ({ name: o.name.trim(), value: Number.isFinite(o.value) ? o.value : null, note: o.note || '' }));
      if (chosen && !options.some(o => o.name === chosen.trim())) chosen = '';
      if (options.length && !chosen) { PP.toast('Marca cuál opción elegiste', 'bad'); return false; }
      const m = { label: v.mLabel || 'Resultado', unit: v.mUnit, better: v.mBetter, expected: Number.isFinite(metric.expected) ? metric.expected : null };
      const item = { status: 'en curso', source: pre.source || 'Manual', ...pre, title: v.title, context: v.context, owner: v.owner, date: v.date, review: v.review,
        options, optUnit, chosen: chosen.trim(), metric: Number.isFinite(m.expected) ? m : null };
      item.expected = Number.isFinite(m.expected) ? expectedText(m) : pre.expected || '';
      delete item.mLabel; delete item.mUnit; delete item.mBetter;
      const saved = PP.upsert('decisions', item);
      PP.toast('Decisión guardada · la revisarás el ' + fmt.date(v.review));
      if (pre.onSave) pre.onSave(saved);
      if (location.hash.includes('decisiones')) PP.render();
    } }] });
  };

  /** Registrar lo que pasó. Si hay número esperado, el veredicto sale de comparar los dos números. */
  function closeDecision(x) {
    const m = hasMetric(x) ? x.metric : null;
    const preview = h('div');
    let actual = m && Number.isFinite(m.actual) ? m.actual : NaN;
    const drawPreview = () => {
      PP.clear(preview);
      const r = verdict(m, actual); if (!r) return;
      const [label, tone] = OUT[r.outcome];
      preview.append(h('div', { class: 'callout ' + (tone === 'info' ? '' : tone) }, icon(r.outcome === 'peor' ? 'alert' : 'check'),
        h('span', null, h('strong', null, label + '. '), (r.diff === 0 ? 'Exactamente lo esperado.' : `${fmtU(Math.abs(r.diff), m.unit)} ${r.diff > 0 ? 'más' : 'menos'} de lo esperado (${fmt.pct(Math.abs(r.rel) * 100, 0)}).`))));
    };
    const f = h('form', { class: 'stack', onsubmit: e => e.preventDefault() },
      m ? h('div', { class: 'dec-vs' }, h('div', null, h('small', null, 'Esperabas'), h('strong', null, fmtU(m.expected, m.unit)), h('small', null, m.label)),
        h('label', { class: 'field' }, h('span', null, '¿Cuánto fue en realidad?'), h('input', { class: 'input', type: 'number', step: 'any', inputmode: 'decimal', name: 'actualValue', value: Number.isFinite(actual) ? actual : '', oninput: e => { actual = e.target.value === '' ? NaN : Number(e.target.value); drawPreview(); } })))
        : h('p', { class: 'muted' }, 'Esperabas: ' + (x.expected || 'no se anotó un resultado esperado')),
      preview,
      m ? null : PP.field({ label: 'Comparado con lo esperado', name: 'outcome', type: 'select', value: x.outcome || 'igual', options: [['mejor', 'Mejor de lo esperado'], ['igual', 'Como se esperaba'], ['peor', 'Peor de lo esperado']] }),
      PP.field({ label: '¿Qué pasó? (opcional)', name: 'actual', type: 'textarea', value: x.actual, placeholder: 'Ej.: El proveedor entregó 3 días tarde pero el precio se mantuvo' }),
      PP.field({ label: '¿Qué harías distinto la próxima vez? (opcional)', name: 'lesson', type: 'textarea', value: x.lesson }));
    drawPreview();
    PP.modal({ title: 'Revisar: ' + x.title, body: f, actions: [{ label: 'Cancelar', kind: 'ghost' }, { label: 'Guardar resultado', kind: 'primary', onClick: () => {
      const v = PP.read(f);
      if (m) {
        if (!Number.isFinite(actual)) { PP.toast('Escribe el valor real', 'bad'); return false; }
        m.actual = actual; v.outcome = verdict(m, actual).outcome;
        if (!v.actual) v.actual = (m.label || 'Resultado') + ' real: ' + fmtU(actual, m.unit);
      }
      delete v.actualValue;
      Object.assign(x, v, { status: 'cerrada', closedAt: PP.today() }); PP.save();
      PP.toast(OUT[x.outcome][0] + ' · decisión cerrada'); PP.render();
    } }] });
  }
  PP.closeDecision = closeDecision;

  function decisionCard(x) {
    const today = PP.today(), closed = x.status === 'cerrada', due = !closed && x.review && x.review <= today;
    const m = hasMetric(x) ? x.metric : null, r = closed && m ? verdict(m, m.actual) : null;
    const outcome = closed ? (r ? r.outcome : x.outcome || 'igual') : null;
    const opts = x.options || [];
    const vals = opts.filter(o => Number.isFinite(o.value));
    // ¿La elegida era la de mejor número? Si no, se dice cuánto se dejó de lado (y el porqué anotado lo explica).
    const dir = x.metric?.better || (['pts', '%'].includes(x.optUnit) ? 'higher' : 'lower');
    const better = dir === 'higher' ? Math.max : Math.min;
    const bestVal = vals.length > 1 ? better(...vals.map(o => o.value)) : NaN;
    const ch = opts.find(o => o.name === x.chosen);
    const gap = ch && Number.isFinite(ch.value) && Number.isFinite(bestVal) ? Math.abs(ch.value - bestVal) : 0;
    const dot = closed ? { background: outcome === 'peor' ? 'var(--bad-bg)' : 'var(--good-bg)', color: outcome === 'peor' ? 'var(--bad)' : 'var(--good)' } : due ? { background: 'var(--warn-bg)', color: 'var(--warn)' } : null;
    return h('div', { class: 'tl-item' }, h('span', { class: 'tl-dot', style: dot }, icon(closed ? 'check' : due ? 'alert' : 'clock')),
      h('article', { class: 'card dec-card' + (due ? ' due' : '') },
        h('div', { class: 'row between' }, h('strong', { class: 'dec-title' }, x.title),
          h('div', { class: 'row', style: { gap: '6px' } }, PP.badge(x.source || 'Manual'), x.demo ? PP.badge('Ejemplo') : null,
            closed ? PP.badge(OUT[outcome][0], OUT[outcome][1]) : due ? PP.badge('Toca revisar', 'warn') : PP.badge('Revisar ' + fmt.date(x.review)))),
        opts.length ? h('ul', { class: 'dec-list' }, opts.map(o => h('li', { class: o.name === x.chosen ? 'on' : '' },
          h('span', null, o.name === x.chosen ? icon('check', 'sm') : h('i')), h('span', { class: 'grow' }, o.name, o.name === x.chosen ? h('b', null, ' · elegida') : null),
          h('span', { class: 'num' }, Number.isFinite(o.value) ? fmtU(o.value, x.optUnit || x.metric?.unit) : '')))) :
          x.chosen ? h('p', { class: 'small mt-s' }, h('span', { class: 'muted' }, 'Elegida: '), x.chosen) : null,
        gap > 0 && ch ? h('p', { class: 'tiny muted mt-s' }, `Había una opción con mejor número (${dir === 'higher' ? '+' : '−'}${fmtU(gap, x.optUnit || x.metric?.unit)}); el «por qué» explica la elección.`) : null,
        x.context ? h('p', { class: 'small muted mt-s' }, h('b', null, 'Por qué: '), x.context.length > 220 ? x.context.slice(0, 220) + '…' : x.context) : null,
        m ? h('div', { class: 'dec-vs compact mt-s' },
          h('div', null, h('small', null, 'Esperado'), h('strong', null, fmtU(m.expected, m.unit)), h('small', null, m.label + (m.better === 'higher' ? ' · mejor si sube' : ' · mejor si baja'))),
          h('div', null, h('small', null, 'Real'), h('strong', { class: r ? 'tone-' + r.outcome : 'muted' }, closed ? fmtU(m.actual, m.unit) : 'Pendiente'),
            h('small', null, r ? (r.diff === 0 ? 'Igual' : (r.diff > 0 ? '+' : '−') + fmt.pct(Math.abs(r.rel) * 100, 0) + ' vs. esperado') : due ? 'Ya se puede medir' : 'Se mide el ' + fmt.date(x.review))))
          : x.expected ? h('p', { class: 'small mt-s' }, icon('target', 'sm'), ' Esperado: ', x.expected) : null,
        x.actual && closed ? h('div', { class: 'callout mt-s' }, icon('eye'), h('span', null, h('strong', null, 'Qué pasó: '), x.actual, x.lesson ? h('span', null, h('br'), h('strong', null, 'Próxima vez: '), x.lesson) : null)) : null,
        h('div', { class: 'row mt-s small muted' }, h('span', null, icon('users', 'sm'), ' ', x.owner || 'Sin responsable'), h('span', null, icon('clock', 'sm'), ' Decidida el ' + fmt.date(x.date))),
        h('div', { class: 'row mt-s' },
          closed ? PP.btn('Cambiar resultado', () => closeDecision(x), 'ghost sm', 'edit') : PP.btn(due ? 'Registrar qué pasó' : 'Registrar resultado', () => closeDecision(x), (due ? 'primary' : 'soft') + ' sm', 'check'),
          PP.btn('Editar', () => PP.decide(x), 'ghost sm', 'edit'),
          h('button', { class: 'btn icon sm ghost', type: 'button', 'aria-label': 'Eliminar', onclick: async () => { if (await PP.confirm('¿Eliminar esta decisión?', { danger: true, ok: 'Eliminar' })) { PP.remove('decisions', x.id); PP.render(); } } }, icon('trash')))));
  }

  function decisions(el) {
    const d = PP.db(), today = PP.today();
    if (PP.intent === 'new') setTimeout(() => PP.decide(), 50);
    el.append(PP.hero({ title: 'Decisiones', text: 'Anota qué opciones tenías y qué esperabas lograr. Cuando llegue la fecha, compara con lo que pasó.', art: PPArt.decisiones,
      actions: [PP.btn('Registrar decisión', () => PP.decide(), 'primary', 'plus')] }));
    const how = h('div', { class: 'dec-how' }, [['notebook', 'Anota', 'Las opciones, la que elegiste y un número esperado'], ['clock', 'Espera', 'Hasta la fecha en que ya se sabe el resultado'], ['scale', 'Compara', 'Anota el número real: Panorama dice si salió mejor o peor']]
      .map(([ic, t, s], i) => h('div', null, h('span', { class: 'bubble' }, icon(ic)), h('div', null, h('strong', null, (i + 1) + '. ' + t), h('small', null, s)))));
    if (!d.decisions.length) return el.append(how, h('div', { class: 'mt' }, PP.card(null, null, PP.empty({ art: PPArt.decisiones, title: 'Aún no hay decisiones', text: 'También puedes registrarlas al elegir un envío, un proveedor en «Comparar precios», una importación en Divisas o una matriz en Escenarios.', action: PP.btn('Registrar la primera', () => PP.decide(), 'primary', 'plus') }))));

    const closed = d.decisions.filter(x => x.status === 'cerrada'), active = d.decisions.filter(x => x.status !== 'cerrada');
    const due = active.filter(x => x.review && x.review <= today);
    const outcomeOf = x => (hasMetric(x) && Number.isFinite(x.metric.actual) ? verdict(x.metric, x.metric.actual).outcome : x.outcome || 'igual');
    const good = closed.filter(x => outcomeOf(x) !== 'peor').length;
    const money = closed.filter(x => hasMetric(x) && x.metric.unit === 'COP' && Number.isFinite(x.metric.actual));
    const gain = PP.sum(money, x => verdict(x.metric, x.metric.actual).gain);
    el.append(how);
    el.append(h('div', { class: 'grid g4 mt' },
      PP.kpi({ label: 'Por revisar ya', value: String(due.length), icon: 'alert', tone: due.length ? 'amber' : '', sub: due.length ? 'Su fecha ya llegó' : 'Nada pendiente hoy' }),
      PP.kpi({ label: 'En curso', value: String(active.length - due.length), icon: 'clock', sub: 'Esperando su fecha' }),
      PP.kpi({ label: 'Salieron bien', value: closed.length ? fmt.pct((good / closed.length) * 100, 0) : '—', icon: 'target', tone: closed.length && good / closed.length < 0.5 ? 'amber' : '', sub: closed.length ? good + ' de ' + closed.length + ' iguales o mejores' : 'Se calcula al revisar' }),
      PP.kpi({ label: gain >= 0 ? 'A favor vs. lo esperado' : 'En contra vs. lo esperado', value: money.length ? fmt.cop(Math.abs(gain)) : '—', icon: 'wallet', tone: money.length && gain < 0 ? 'red' : '', sub: money.length ? 'Suma de ' + money.length + ' decisiones en pesos' : 'Decisiones en pesos ya revisadas' })));

    if (!['revisar', 'curso', 'cerradas'].includes(decView) || (decView === 'revisar' && !due.length)) decView = due.length ? 'revisar' : 'curso';
    const pools = { revisar: due, curso: active.filter(x => !due.includes(x)), cerradas: closed };
    const list = pools[decView].slice().sort((a, b) => decView === 'cerradas' ? String(b.closedAt || '').localeCompare(String(a.closedAt || '')) : String(a.review || '').localeCompare(String(b.review || '')));
    const donut = h('div');
    el.append(h('div', { class: 'grid g-main mt' },
      h('div', null, h('div', { class: 'row between', style: { marginBottom: '14px' } },
        PP.seg([['revisar', 'Por revisar (' + due.length + ')'], ['curso', 'En curso (' + pools.curso.length + ')'], ['cerradas', 'Revisadas (' + closed.length + ')']], decView, v => { decView = v; PP.render(); }),
        PP.exp.menu(() => ({ file: 'bitacora-decisiones', name: 'Decisiones', title: 'Bitácora de decisiones · ' + PP.co().name, columns: [{ label: 'Fecha', key: 'date' }, { label: 'Decisión', key: 'title', width: 36 }, { label: 'Origen', key: 'source' }, { label: 'Opciones', key: x => (x.options || []).map(o => o.name + (Number.isFinite(o.value) ? ' (' + fmtU(o.value, x.optUnit) + ')' : '')).join('; '), width: 40 }, { label: 'Elegida', key: 'chosen', width: 22 }, { label: 'Por qué', key: 'context', width: 40 }, { label: 'Qué se mide', key: x => x.metric?.label || '' }, { label: 'Esperado', key: x => (hasMetric(x) ? x.metric.expected : x.expected), width: 18 }, { label: 'Real', key: x => (hasMetric(x) && Number.isFinite(x.metric.actual) ? x.metric.actual : x.actual || ''), width: 18 }, { label: 'Resultado', key: x => (x.status === 'cerrada' ? OUT[outcomeOf(x)][0] : 'Pendiente') }, { label: 'Responsable', key: 'owner' }, { label: 'Revisión', key: 'review' }, { label: 'Aprendizaje', key: 'lesson', width: 30 }], rows: d.decisions }))),
        list.length ? h('div', { class: 'timeline' }, list.map(decisionCard)) : PP.card(null, null, h('p', { class: 'muted' }, { revisar: 'Nada por revisar hoy.', curso: 'No hay decisiones esperando su fecha.', cerradas: 'Todavía no revisas ninguna. Cuando llegue la fecha, anota qué pasó.' }[decView]))),
      PP.card('¿Qué tan bien decidimos?', closed.length ? closed.length + ' decisiones revisadas' : 'Se llena al revisar decisiones', donut)));
    requestAnimationFrame(() => closed.length ? PP.chart.donut(donut, { items: [{ label: 'Mejor', value: closed.filter(x => outcomeOf(x) === 'mejor').length, color: 'var(--good)' }, { label: 'Como se esperaba', value: closed.filter(x => outcomeOf(x) === 'igual').length, color: 'var(--c3)' }, { label: 'Peor', value: closed.filter(x => outcomeOf(x) === 'peor').length, color: 'var(--bad)' }], center: { value: fmt.pct((good / closed.length) * 100, 0), label: 'salieron bien' } }) : donut.append(PP.empty({ art: PPArt.decisiones, title: 'Sin datos aún', text: 'Revisa una decisión anotando el resultado real.' })));
  }

  PP.register({ id: 'riesgos', title: 'Riesgos', icon: 'shield', group: 'estrategia', order: 2, desc: 'Matriz 5×5 con responsables', render: risks });
  PP.register({ id: 'decisiones', title: 'Decisiones', icon: 'notebook', group: 'estrategia', order: 3, desc: 'Bitácora: esperado vs. real', render: decisions });
})();
