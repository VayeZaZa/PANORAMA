/* Panorama Pro · Riesgos (matriz 5×5) y Decisiones (bitácora con resultado esperado vs. real). */
(function () {
  'use strict';
  const { h, icon, fmt } = PP;
  const CATS = ['Económico', 'Político', 'Social', 'Tecnológico', 'Ambiental', 'Legal', 'Operativo', 'Financiero', 'Proveedores', 'Clientes'];
  const level = s => (s >= 15 ? ['critical', 'Crítico', 'bad'] : s >= 10 ? ['high', 'Alto', 'warn'] : s >= 5 ? ['medium', 'Medio', 'info'] : ['low', 'Bajo', 'good']);
  const PROB = ['', 'Rara vez', 'Poco probable', 'Posible', 'Probable', 'Casi seguro'];
  const IMP = ['', 'Mínimo', 'Menor', 'Moderado', 'Mayor', 'Grave'];
  let cellFilter = null, riskView = 'abiertos', decView = 'curso';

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

  /* ---------------- Decisiones ---------------- */
  PP.decide = (pre = {}) => {
    const f = h('form', { class: 'form-grid two' },
      PP.field({ label: 'Decisión', name: 'title', value: pre.title, span: 'span-2', required: true }),
      PP.field({ label: 'Contexto y opciones evaluadas', name: 'context', type: 'textarea', value: pre.context, span: 'span-2' }),
      PP.field({ label: 'Opción elegida', name: 'chosen', value: pre.chosen }),
      PP.field({ label: 'Responsable', name: 'owner', value: pre.owner }),
      PP.field({ label: 'Resultado esperado', name: 'expected', value: pre.expected, span: 'span-2' }),
      PP.field({ label: 'Fecha de la decisión', name: 'date', type: 'date', value: pre.date || PP.today() }),
      PP.field({ label: '¿Cuándo revisamos si funcionó?', name: 'review', type: 'date', value: pre.review || PP.addDays(PP.today(), 30) }));
    PP.modal({ title: pre.id ? 'Editar decisión' : 'Registrar decisión', body: f, wide: true, actions: [{ label: 'Cancelar', kind: 'ghost' }, { label: 'Guardar', kind: 'primary', onClick: () => {
      const v = PP.read(f); if (!v.title) { PP.toast('Escribe la decisión', 'bad'); return false; }
      PP.upsert('decisions', { status: 'en curso', source: pre.source || 'Manual', ...pre, ...v }); PP.toast('Decisión registrada en la bitácora');
      if (location.hash.includes('decisiones')) PP.render(); } }] });
  };
  function closeDecision(x) {
    const f = h('form', { class: 'stack' },
      h('p', { class: 'muted' }, 'Esperabas: ' + (x.expected || '—')),
      PP.field({ label: '¿Qué pasó realmente?', name: 'actual', type: 'textarea', value: x.actual }),
      PP.field({ label: 'Comparado con lo esperado', name: 'outcome', type: 'select', value: x.outcome || 'igual', options: [['mejor', 'Mejor de lo esperado'], ['igual', 'Como se esperaba'], ['peor', 'Peor de lo esperado']] }),
      PP.field({ label: 'Aprendizaje (opcional)', name: 'lesson', type: 'textarea', value: x.lesson }));
    PP.modal({ title: 'Cerrar: ' + x.title, body: f, actions: [{ label: 'Cancelar', kind: 'ghost' }, { label: 'Cerrar decisión', kind: 'primary', onClick: () => { Object.assign(x, PP.read(f), { status: 'cerrada', closedAt: PP.today() }); PP.save(); PP.toast('Decisión cerrada. ¡Bien hecho aprendiendo de ella!'); PP.render(); } }] });
  }

  function decisions(el) {
    const d = PP.db();
    if (PP.intent === 'new') setTimeout(() => PP.decide(), 50);
    el.append(PP.hero({ title: 'Decisiones', text: 'Anota lo que decides y revisa si funcionó.', art: PPArt.decisiones,
      actions: [PP.btn('Registrar decisión', () => PP.decide(), 'primary', 'plus')] }));
    el.append(PP.source({ name: d.demo ? 'Decisiones registradas, incluidos ejemplos' : 'Bitácora de la empresa', kind: 'tuyo' }));
    if (!d.decisions.length) return el.append(PP.card(null, null, PP.empty({ art: PPArt.decisiones, title: 'Tu bitácora está vacía', text: 'Registra decisiones desde aquí o directamente desde Envíos, Divisas, Proveedores o Escenarios con el botón «Registrar decisión».', action: PP.btn('Registrar la primera', () => PP.decide(), 'primary', 'plus') })));
    const closed = d.decisions.filter(x => x.status === 'cerrada'), active = d.decisions.filter(x => x.status !== 'cerrada');
    const good = closed.filter(x => x.outcome !== 'peor').length;
    const donut = h('div');
    el.append(h('div', { class: 'grid g4' },
      PP.kpi({ label: 'En curso', value: String(active.length), icon: 'clock', sub: active.filter(x => x.review && x.review <= PP.today()).length + ' listas para revisar' }),
      PP.kpi({ label: 'Cerradas', value: String(closed.length), icon: 'check', sub: 'Con resultado registrado' }),
      PP.kpi({ label: 'Tasa de acierto', value: closed.length ? fmt.pct((good / closed.length) * 100, 0) : '—', icon: 'target', tone: closed.length && good / closed.length < 0.5 ? 'amber' : '', sub: 'Igual o mejor de lo esperado' }),
      PP.kpi({ label: 'Origen más usado', value: (Object.entries(d.decisions.reduce((o, x) => ((o[x.source || 'Manual'] = (o[x.source || 'Manual'] || 0) + 1), o), {})).sort((a, b) => b[1] - a[1])[0] || ['—'])[0], icon: 'layers', tone: 'blue', sub: 'Módulo desde donde decides' })));
    const list = (decView === 'curso' ? active : closed).slice().sort((a, b) => (a.review || '') < (b.review || '') ? -1 : 1);
    const tl = h('div', { class: 'timeline' }, list.map(x => {
      const due = x.status !== 'cerrada' && x.review && x.review <= PP.today();
      return h('div', { class: 'tl-item' }, h('span', { class: 'tl-dot', style: due ? { background: 'var(--warn-bg)', color: 'var(--warn)' } : x.status === 'cerrada' ? { background: x.outcome === 'peor' ? 'var(--bad-bg)' : 'var(--good-bg)', color: x.outcome === 'peor' ? 'var(--bad)' : 'var(--good)' } : null }, icon(x.status === 'cerrada' ? 'check' : due ? 'alert' : 'clock')),
        h('div', { class: 'card', style: { padding: '16px' } },
          h('div', { class: 'row between' }, h('strong', null, x.title), h('div', { class: 'row', style: { gap: '6px' } }, PP.badge(x.source || 'Manual'), x.status === 'cerrada' ? PP.badge({ mejor: 'Mejor', igual: 'Como se esperaba', peor: 'Peor' }[x.outcome] || 'Cerrada', x.outcome === 'peor' ? 'bad' : 'good') : due ? PP.badge('Revisar', 'warn') : null)),
          x.chosen ? h('p', { class: 'small mt-s' }, h('span', { class: 'muted' }, 'Elegida: '), x.chosen) : null,
          x.context ? h('p', { class: 'small muted mt-s' }, x.context.length > 220 ? x.context.slice(0, 220) + '…' : x.context) : null,
          h('div', { class: 'row mt-s small' }, h('span', { class: 'muted' }, icon('target', 'sm'), ' ', x.expected || 'Sin resultado esperado'), h('span', { class: 'muted' }, icon('users', 'sm'), ' ', x.owner || '—'), h('span', { class: 'muted' }, icon('clock', 'sm'), ' Revisar ' + fmt.date(x.review))),
          x.actual ? h('div', { class: 'callout mt-s' }, icon('eye'), h('span', null, h('strong', null, 'Resultado: '), x.actual, x.lesson ? h('span', null, h('br'), h('strong', null, 'Aprendizaje: '), x.lesson) : null)) : null,
          h('div', { class: 'row mt-s' }, x.status !== 'cerrada' ? PP.btn('Registrar resultado', () => closeDecision(x), 'soft sm', 'check') : PP.btn('Editar resultado', () => closeDecision(x), 'ghost sm', 'edit'), PP.btn('Editar', () => PP.decide(x), 'ghost sm', 'edit'),
            h('button', { class: 'btn icon sm ghost', type: 'button', 'aria-label': 'Eliminar', onclick: async () => { if (await PP.confirm('¿Eliminar esta decisión de la bitácora?', { danger: true, ok: 'Eliminar' })) { PP.remove('decisions', x.id); PP.render(); } } }, icon('trash')))));
    }));
    el.append(h('div', { class: 'grid g-main mt' },
      h('div', null, h('div', { class: 'row between', style: { marginBottom: '14px' } }, PP.seg([['curso', 'En curso (' + active.length + ')'], ['cerradas', 'Cerradas (' + closed.length + ')']], decView, v => { decView = v; PP.render(); }),
        PP.exp.menu(() => ({ file: 'bitacora-decisiones', name: 'Decisiones', title: 'Bitácora de decisiones · ' + PP.co().name, columns: [{ label: 'Fecha', key: 'date' }, { label: 'Decisión', key: 'title', width: 36 }, { label: 'Origen', key: 'source' }, { label: 'Elegida', key: 'chosen', width: 22 }, { label: 'Contexto', key: 'context', width: 50 }, { label: 'Esperado', key: 'expected', width: 30 }, { label: 'Responsable', key: 'owner' }, { label: 'Revisión', key: 'review' }, { label: 'Estado', key: 'status' }, { label: 'Real', key: 'actual', width: 30 }, { label: 'Comparación', key: 'outcome' }, { label: 'Aprendizaje', key: 'lesson', width: 30 }], rows: d.decisions }))),
        list.length ? tl : PP.card(null, null, h('p', { class: 'muted' }, decView === 'curso' ? 'No hay decisiones en curso.' : 'Aún no cierras decisiones. Cuando llegue la fecha de revisión, registra qué pasó.'))),
      PP.card('¿Qué tan bien decidimos?', closed.length ? 'Decisiones cerradas' : 'Se llena al cerrar decisiones', donut)));
    requestAnimationFrame(() => closed.length ? PP.chart.donut(donut, { items: [{ label: 'Mejor', value: closed.filter(x => x.outcome === 'mejor').length, color: 'var(--good)' }, { label: 'Como se esperaba', value: closed.filter(x => x.outcome === 'igual' || !x.outcome).length, color: 'var(--c3)' }, { label: 'Peor', value: closed.filter(x => x.outcome === 'peor').length, color: 'var(--bad)' }], center: { value: fmt.pct((good / closed.length) * 100, 0), label: 'acierto' } }) : donut.append(PP.empty({ art: PPArt.decisiones, title: 'Sin datos aún', text: 'Cierra decisiones registrando el resultado real.' })));
  }

  PP.register({ id: 'riesgos', title: 'Riesgos', icon: 'shield', group: 'estrategia', order: 2, desc: 'Matriz 5×5 con responsables', render: risks });
  PP.register({ id: 'decisiones', title: 'Decisiones', icon: 'notebook', group: 'estrategia', order: 3, desc: 'Bitácora: esperado vs. real', render: decisions });
})();
