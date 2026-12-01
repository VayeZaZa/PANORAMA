/* Panorama Pro · Finanzas: ingresos y gastos, utilidad, caja, punto de equilibrio y precio sugerido. */
(function () {
  'use strict';
  const { h, icon, fmt } = PP;
  let tab = 'resumen', monthSel = 'all', typeSel = 'all';
  const DEFAULT_CATS = { ingreso: ['Ventas', 'Servicios', 'Otros ingresos'], gasto: ['Nómina', 'Arriendo', 'Compras', 'Fletes', 'Servicios públicos', 'Impuestos', 'Publicidad', 'Otros gastos'] };
  const cats = type => [...new Set([...DEFAULT_CATS[type], ...PP.db().transactions.filter(t => t.type === type).map(t => t.category)])];

  function edit(t = {}) {
    const type = t.type || 'gasto';
    const f = h('form', { class: 'form-grid two' });
    const catList = h('datalist', { id: 'cat-list' });
    const fillCats = ty => { PP.clear(catList); cats(ty).forEach(c => catList.append(h('option', { value: c }))); };
    fillCats(type);
    f.append(
      h('div', { class: 'span-all' }, PP.seg([['ingreso', '↑ Ingreso'], ['gasto', '↓ Gasto']], type, v => { f.dataset.type = v; fillCats(v); })),
      PP.field({ label: 'Valor', name: 'amount', type: 'number', value: t.amount, prefix: '$', required: true }),
      PP.field({ label: 'Fecha', name: 'date', type: 'date', value: t.date || PP.today() }),
      PP.field({ label: 'Categoría', name: 'category', value: t.category, list: 'cat-list' }), catList,
      PP.field({ label: 'Nota (opcional)', name: 'note', value: t.note }));
    f.dataset.type = type;
    PP.modal({ title: t.id ? 'Editar movimiento' : 'Nuevo movimiento', body: f, actions: [
      ...(t.id ? [{ label: 'Eliminar', kind: 'danger', icon: 'trash', onClick: () => { PP.remove('transactions', t.id); PP.render(); } }] : []),
      { label: 'Cancelar', kind: 'ghost' },
      { label: 'Guardar', kind: 'primary', onClick: () => { const v = PP.read(f); if (!(v.amount > 0)) { PP.toast('Escribe un valor', 'bad'); return false; } PP.upsert('transactions', { ...t, ...v, type: f.dataset.type, category: v.category || (f.dataset.type === 'ingreso' ? 'Ventas' : 'Otros gastos') }); PP.toast('Movimiento guardado'); PP.render(); } }] });
  }
  function editCash() {
    const f = h('form', null, PP.field({ label: 'Dinero disponible hoy (bancos + efectivo)', name: 'balance', type: 'number', value: PP.db().cash.balance ?? '', prefix: '$' }));
    PP.modal({ title: 'Caja disponible', body: f, actions: [{ label: 'Cancelar', kind: 'ghost' }, { label: 'Guardar', kind: 'primary', onClick: () => { const v = PP.read(f); PP.db().cash.balance = Number.isFinite(v.balance) ? v.balance : null; PP.save(); PP.render(); } }] });
  }

  function summary(el) {
    const d = PP.db(), f = PP.metrics.finance(12);
    if (!f.has) return el.append(PP.card(null, null, PP.empty({ art: PPArt.finanzas, title: 'Registra tu primer movimiento', text: 'Anota ingresos y gastos (o impórtalos). Verás tu utilidad mes a mes, en qué se va el dinero y cuánto aguanta tu caja.', action: PP.btn('Registrar movimiento', () => edit(), 'primary', 'plus') })));
    const lf = f.lastFull, prevI = f.rows.indexOf(lf) - 1, prev = prevI >= 0 ? f.rows[prevI] : null;
    const runway = PP.metrics.runway(), cash = d.cash.balance;
    const ch = (a, b) => (b ? ((a - b) / Math.abs(b)) * 100 : NaN);
    el.append(h('div', { class: 'grid g4' },
      PP.kpi({ label: 'Ingresos ' + fmt.month(lf.month), value: fmt.copShort(lf.income), icon: 'up', delta: prev ? { value: ch(lf.income, prev.income), suffix: ' %' } : null, sub: 'vs. mes anterior' }),
      PP.kpi({ label: 'Gastos ' + fmt.month(lf.month), value: fmt.copShort(lf.expense), icon: 'down', tone: 'amber', delta: prev ? { value: ch(lf.expense, prev.expense), suffix: ' %', invert: true } : null, sub: 'vs. mes anterior' }),
      PP.kpi({ label: 'Utilidad ' + fmt.month(lf.month), value: fmt.copShort(lf.net), icon: 'wallet', tone: lf.net < 0 ? 'red' : '', sub: 'Margen ' + fmt.pct(lf.income ? (lf.net / lf.income) * 100 : NaN) }),
      h('button', { class: 'card kpi', type: 'button', style: { textAlign: 'left', cursor: 'pointer' }, onclick: editCash },
        h('div', { class: 'kpi-top' }, h('span', { class: 'bubble blue' }, icon('wallet')), 'Caja disponible', icon('edit', 'sm')),
        h('div', { class: 'val' }, Number.isFinite(cash) ? fmt.copShort(cash) : 'Definir'),
        h('div', { class: 'sub' }, Number.isFinite(runway) ? (runway === Infinity ? 'Ingresos cubren los gastos' : 'Alcanza para ' + fmt.num(runway, 1) + ' meses') : 'Toca para registrarla'))));
    const c1 = h('div');
    el.append(h('div', { class: 'mt' }, PP.card('Ingresos y gastos', 'Últimos 12 meses', c1)));
    el.append(h('div', { class: 'stack mt' },
      PP.fold('¿En qué se va el dinero?', box => {
        const c2 = h('div'); box.append(c2);
        const months3 = PP.metrics.months(3), byCat = {};
        d.transactions.filter(t => t.type === 'gasto' && months3.some(m => t.date.startsWith(m))).forEach(t => (byCat[t.category] = (byCat[t.category] || 0) + t.amount));
        const items = Object.entries(byCat).sort((a, b) => b[1] - a[1]); const top = items.slice(0, 5).map(([label, value]) => ({ label, value }));
        if (items.length > 5) top.push({ label: 'Otros', value: PP.sum(items.slice(5), x => x[1]) });
        PP.chart.donut(c2, { items: top, fmt: fmt.copShort, center: { value: fmt.copShort(PP.sum(items, x => x[1])), label: '3 meses' } });
      }, { icon: 'pie' }),
      PP.fold('Utilidad mes a mes', box => { const c3 = h('div'); box.append(c3); PP.chart.bars(c3, { labels: f.rows.map(r => r.month), xFmt: fmt.month, series: [{ name: 'Utilidad', values: f.rows.map(r => r.net) }], colorFor: (i, s, v) => (v < 0 ? 'var(--bad)' : 'var(--good)'), yFmt: fmt.copShort, height: 220 }); }, { icon: 'chart' }),
      PP.fold('Consejos según tus números', box => box.append(h('div', { class: 'insights' }, insights(f))), { icon: 'bulb' })));
    requestAnimationFrame(() => PP.chart.bars(c1, { labels: f.rows.map(r => r.month), xFmt: fmt.month, series: [{ name: 'Ingresos', values: f.rows.map(r => r.income), color: 'var(--c1)' }, { name: 'Gastos', values: f.rows.map(r => r.expense), color: 'var(--c2)' }], yFmt: fmt.copShort, height: 260 }));
  }

  function insights(f) {
    const d = PP.db(), out = [], rows = f.rows.filter(r => r.income || r.expense);
    const add = (ic, tone, title, text) => out.push(h('div', { class: 'insight' }, h('span', { class: 'bubble ' + tone }, icon(ic)), h('div', null, h('strong', null, title), h('p', null, text))));
    if (rows.length >= 3) {
      const best = rows.reduce((a, b) => (b.income > a.income ? b : a)), worst = rows.reduce((a, b) => (b.income < a.income ? b : a));
      add('chart', 'blue', `Tu mejor mes fue ${fmt.month(best.month)}`, `Con ${fmt.copShort(best.income)} en ingresos, ${fmt.pct(((best.income - worst.income) / worst.income) * 100, 0)} más que el más bajo (${fmt.month(worst.month)}). Prepara inventario y caja para la temporada alta.`);
    }
    const m3 = PP.metrics.months(3), m6 = PP.metrics.months(6).slice(0, 3);
    const catSum = ms => { const o = {}; d.transactions.filter(t => t.type === 'gasto' && ms.some(m => t.date.startsWith(m))).forEach(t => (o[t.category] = (o[t.category] || 0) + t.amount)); return o; };
    const a = catSum(m3), b = catSum(m6);
    const growth = Object.keys(a).filter(k => b[k] > 0).map(k => ({ k, g: ((a[k] - b[k]) / b[k]) * 100 })).sort((x, y) => y.g - x.g)[0];
    if (growth && growth.g > 8) add('alert', 'amber', `${growth.k} creció ${fmt.pct(growth.g, 0)}`, 'Comparando los últimos 3 meses con los 3 anteriores. Vale la pena revisar por qué.');
    if (Number.isFinite(f.margin)) add('wallet', f.margin < 10 ? 'red' : '', `Margen neto de ${fmt.pct(f.margin)}`, f.margin < 10 ? 'Está ajustado. Revisa precios, gastos fijos o productos de bajo margen.' : f.margin < 20 ? 'Saludable, con espacio para mejorar.' : 'Muy buen margen. Considera reinvertir en crecimiento.');
    if (Number.isFinite(f.avgExpense)) add('target', 'blue', `Necesitas vender ${fmt.copShort(f.avgExpense)} al mes para no perder`, 'Es tu gasto promedio de los últimos 3 meses (punto de equilibrio en caja).');
    return out.length ? out : [h('p', { class: 'muted small' }, 'Registra más meses para ver tendencias.')];
  }

  function movements(el) {
    const d = PP.db();
    const months = [...new Set(d.transactions.map(t => t.date.slice(0, 7)))].sort().reverse();
    const rows = d.transactions.filter(t => (monthSel === 'all' || t.date.startsWith(monthSel)) && (typeSel === 'all' || t.type === typeSel)).sort((a, b) => (a.date < b.date ? 1 : -1));
    el.append(h('div', { class: 'row between' },
      h('div', { class: 'row' }, h('select', { class: 'input', style: { width: 'auto' }, 'aria-label': 'Mes', onchange: e => { monthSel = e.target.value; PP.render(); } }, h('option', { value: 'all' }, 'Todos los meses'), months.map(m => h('option', { value: m, selected: m === monthSel }, fmt.month(m)))),
        PP.seg([['all', 'Todo'], ['ingreso', 'Ingresos'], ['gasto', 'Gastos']], typeSel, v => { typeSel = v; PP.render(); })),
      PP.btn('Nuevo movimiento', () => edit(), 'primary', 'plus')));
    const inc = PP.sum(rows.filter(r => r.type === 'ingreso'), r => r.amount), exp = PP.sum(rows.filter(r => r.type === 'gasto'), r => r.amount);
    el.append(h('div', { class: 'row mt-s' }, PP.badge('Ingresos ' + fmt.cop(inc), 'good'), PP.badge('Gastos ' + fmt.cop(exp), 'warn'), PP.badge('Neto ' + fmt.cop(inc - exp), inc - exp >= 0 ? 'brand' : 'bad'), PP.badge(rows.length + ' movimientos')));
    el.append(h('div', { class: 'mt-s' }, PP.card(null, null, rows.length ? PP.table([
      { label: 'Fecha', render: t => fmt.date(t.date) }, { label: 'Categoría', render: t => h('span', { class: 'row', style: { gap: '8px' } }, h('span', { class: 'dot', style: { background: t.type === 'ingreso' ? 'var(--good)' : 'var(--warn)' } }), t.category) },
      { label: 'Nota', render: t => h('span', { class: 'muted' }, t.note || '') },
      { label: 'Valor', cls: 'r', render: t => h('strong', { style: { color: t.type === 'ingreso' ? 'var(--good)' : 'var(--ink)' } }, (t.type === 'ingreso' ? '+' : '−') + fmt.cop(t.amount)) },
      { label: '', cls: 'acts', render: t => h('button', { class: 'btn icon sm ghost', type: 'button', 'aria-label': 'Editar', onclick: () => edit(t) }, icon('edit')) }
    ], rows.slice(0, 300)) : h('p', { class: 'muted' }, 'Sin movimientos en este filtro.'), PP.exp.menu(() => ({ file: 'movimientos', name: 'Movimientos', title: 'Ingresos y gastos · ' + PP.co().name, columns: [{ label: 'Fecha', key: 'date' }, { label: 'Tipo', key: 'type' }, { label: 'Categoría', key: 'category', width: 22 }, { label: 'Nota', key: 'note', width: 30 }, { label: 'Ingreso', key: t => (t.type === 'ingreso' ? t.amount : ''), type: 'money' }, { label: 'Gasto', key: t => (t.type === 'gasto' ? t.amount : ''), type: 'money' }], rows, totals: [] })))));
  }

  function tools(el) {
    el.append(PP.source({ name: 'Costos y margen del simulador', kind: 'estimado' }));
    const base = PP.demo.base(PP.co().sector);
    const fixedGuess = PP.metrics.finance().avgExpense;
    const s = { fixed: Number.isFinite(fixedGuess) ? Math.round(fixedGuess * 0.55 / 1000) * 1000 : base.fixed, price: base.price, varCost: base.cost, cost: base.cost, margin: 35 };
    const be = h('div'), pr = h('div');
    const draw = () => {
      PP.clear(be);
      const cm = s.price - s.varCost;
      if (!(cm > 0) || !(s.fixed >= 0)) { be.append(h('p', { class: 'muted small' }, 'El precio debe ser mayor que el costo variable.')); }
      else {
        const units = s.fixed / cm, sales = units * s.price, ch = h('div');
        be.append(h('div', { class: 'grid g2' }, h('div', { class: 'callout good' }, icon('target'), h('span', null, h('strong', null, fmt.num(Math.ceil(units)) + ' unidades al mes'), h('br'), 'para cubrir costos fijos')), h('div', { class: 'callout' }, icon('wallet'), h('span', null, h('strong', null, fmt.cop(sales)), h('br'), 'en ventas mensuales'))),
          h('p', { class: 'small muted mt-s' }, `Cada unidad deja ${fmt.cop(cm)} de contribución (${fmt.pct((cm / s.price) * 100)} del precio) para pagar los fijos.`), ch);
        requestAnimationFrame(() => { const max = Math.ceil(units * 2), pts = []; for (let i = 0; i <= 10; i++) { const u = Math.round((max * i) / 10); pts.push({ x: fmt.num(u) + ' und', y: u * cm - s.fixed }); } PP.chart.line(ch, { series: [{ name: 'Utilidad', values: pts }], yFmt: fmt.copShort, height: 200, refLines: [{ y: 0, label: 'Equilibrio', color: 'var(--muted)' }] }); });
      }
      PP.clear(pr);
      const price = s.cost / (1 - s.margin / 100), markup = ((price - s.cost) / s.cost) * 100;
      pr.append(s.margin < 100 && s.cost > 0 ? h('div', { class: 'stack' }, h('div', { class: 'callout good' }, icon('dollar'), h('span', null, 'Precio sugerido: ', h('strong', null, fmt.cop(price)), ' (sin IVA)')),
        h('p', { class: 'small muted' }, `Para ganar ${fmt.pct(s.margin, 0)} sobre el precio de venta, el recargo sobre el costo debe ser de ${fmt.pct(markup, 0)}. Error común: sumar ${fmt.pct(s.margin, 0)} al costo da ${fmt.cop(s.cost * (1 + s.margin / 100))} y solo deja ${fmt.pct((s.margin / (100 + s.margin)) * 100, 1)} de margen.`),
        h('p', { class: 'small' }, 'Con IVA 19 %: ', h('strong', null, fmt.cop(price * 1.19)))) : h('p', { class: 'muted small' }, 'Revisa los valores.'));
    };
    const num = (label, key, opt = {}) => PP.field({ label, name: key, type: 'number', value: s[key], oninput: e => { s[key] = Number(e.target.value); draw(); }, ...opt });
    el.append(h('div', { class: 'grid g2' },
      PP.card('Punto de equilibrio', '¿Cuánto debo vender para no perder?', h('div', { class: 'stack' }, h('div', { class: 'form-grid three' }, num('Costos fijos al mes', 'fixed', { prefix: '$' }), num('Precio de venta', 'price', { prefix: '$' }), num('Costo variable und.', 'varCost', { prefix: '$' })), be)),
      PP.card('Precio sugerido', 'A partir del costo y el margen que quieres', h('div', { class: 'stack' }, h('div', { class: 'form-grid two' }, num('Costo unitario', 'cost', { prefix: '$' }), num('Margen deseado', 'margin', { suffix: '%' })), pr))));
    draw();
  }

  PP.register({
    id: 'finanzas', title: 'Finanzas', icon: 'wallet', group: 'dinero', order: 2, desc: 'Flujo de caja, utilidad y equilibrio',
    render(el) {
      if (PP.intent === 'new') setTimeout(() => edit(), 50);
      el.append(PP.hero({ title: 'Finanzas', text: 'Lo que entra, lo que sale y lo que te queda.', art: PPArt.finanzas,
        actions: [PP.btn('Registrar movimiento', () => edit(), 'primary', 'plus')] }));
      const tabs = h('div', { class: 'tabs', role: 'tablist' }), body = h('div');
      [['resumen', 'Resumen', 'chart'], ['movimientos', 'Movimientos', 'sheet'], ['herramientas', 'Calculadoras', 'target']].forEach(([id, l, ic]) => tabs.append(h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === id), onclick: () => { tab = id; PP.render(); } }, icon(ic, 'sm'), l)));
      el.append(tabs, PP.source({ name: PP.db().demo ? 'Movimientos registrados, incluidos ejemplos' : 'Movimientos y saldo registrados', kind: 'tuyo' }), body);
      ({ resumen: summary, movimientos: movements, herramientas: tools })[tab](body);
    }
  });
})();
