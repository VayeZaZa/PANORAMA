/* Panorama Pro · Inicio: bienvenida, salud de la empresa, alertas y accesos rápidos. */
(function () {
  'use strict';
  const { h, icon, fmt } = PP;

  /* ---------- Métricas compartidas ---------- */
  PP.metrics = {
    months(n = 12) {
      const out = [], now = new Date(PP.today() + 'T12:00:00');
      for (let i = n - 1; i >= 0; i--) out.push(new Date(now.getFullYear(), now.getMonth() - i, 15).toISOString().slice(0, 7));
      return out;
    },
    finance(n = 12) {
      const tx = PP.db().transactions, months = this.months(n);
      const rows = months.map(m => {
        const t = tx.filter(x => x.date && x.date.startsWith(m));
        const inc = PP.sum(t.filter(x => x.type === 'ingreso'), x => x.amount), exp = PP.sum(t.filter(x => x.type === 'gasto'), x => x.amount);
        return { month: m, income: inc, expense: exp, net: inc - exp };
      });
      const withData = rows.filter(r => r.income || r.expense);
      const last3 = withData.slice(-3);
      const inc3 = PP.sum(last3, r => r.income), exp3 = PP.sum(last3, r => r.expense);
      const cur = rows[rows.length - 1], prev = rows[rows.length - 2];
      return { rows, has: withData.length > 0, margin: inc3 ? ((inc3 - exp3) / inc3) * 100 : NaN, avgExpense: last3.length ? exp3 / last3.length : NaN, avgIncome: last3.length ? inc3 / last3.length : NaN, cur, prev, lastFull: withData[withData.length - 1] };
    },
    inventory() {
      const p = PP.db().products;
      const value = PP.sum(p, x => (x.cost || 0) * (x.stock || 0));
      const low = p.filter(x => Number.isFinite(x.minStock) && x.stock <= x.minStock);
      const sellable = p.filter(x => x.price > 0 && x.cost > 0);
      const margin = sellable.length ? PP.sum(sellable, x => ((x.price - x.cost) / x.price) * 100) / sellable.length : NaN;
      return { count: p.length, value, low, margin };
    },
    runway() {
      const f = this.finance(), cash = PP.db().cash?.balance;
      if (!Number.isFinite(cash) || !Number.isFinite(f.avgExpense) || !f.avgExpense) return NaN;
      const burn = f.avgExpense - (f.avgIncome || 0);
      return burn <= 0 ? Infinity : cash / burn;
    },
    health() {
      const on = new Set(PP.co().modules), d = PP.db(), parts = [];
      if (on.has('finanzas')) {
        const f = this.finance();
        if (Number.isFinite(f.margin)) parts.push({ label: 'Rentabilidad', value: PP.clamp(f.margin * 3.4, 0, 100), text: 'Margen neto ' + fmt.pct(f.margin) });
        const cash = d.cash?.balance;
        if (Number.isFinite(cash) && Number.isFinite(f.avgExpense) && f.avgExpense) {
          const months = cash / f.avgExpense;
          parts.push({ label: 'Liquidez', value: PP.clamp((months / 4) * 100, 0, 100), text: 'Caja para ' + fmt.num(months, 1) + ' meses de gastos' });
        }
      }
      if (on.has('inventario') && d.products.length) {
        const ok = d.products.filter(p => !(Number.isFinite(p.minStock) && p.stock <= p.minStock)).length;
        parts.push({ label: 'Inventario', value: (ok / d.products.length) * 100, text: ok + ' de ' + d.products.length + ' productos con stock sano' });
      }
      // Solo cuenta si ya registró riesgos: sin registros no hay con qué medir (antes salía 100 en una empresa vacía).
      if (on.has('riesgos') && d.risks.length) {
        const open = d.risks.filter(r => r.status !== 'cerrado');
        const crit = open.filter(r => r.prob * r.impact >= 15).length, high = open.filter(r => r.prob * r.impact >= 10 && r.prob * r.impact < 15).length;
        parts.push({ label: 'Riesgos', value: PP.clamp(100 - crit * 22 - high * 9, 0, 100), text: crit + ' críticos · ' + high + ' altos abiertos' });
      }
      const scores = d.suppliers.map(s => PP.supplierScore(s)).filter(Number.isFinite);
      if (on.has('proveedores') && scores.length) {
        const avg = PP.sum(scores) / scores.length;
        parts.push({ label: 'Proveedores', value: (avg / 5) * 100, text: 'Calificación promedio ' + fmt.num(avg, 1) + ' / 5' });
      }
      if (on.has('decisiones') && d.decisions.length) {
        const late = d.decisions.filter(x => x.status !== 'cerrada' && x.review && x.review < PP.today()).length;
        parts.push({ label: 'Seguimiento', value: PP.clamp(100 - (late / d.decisions.length) * 100, 0, 100), text: late ? late + ' decisiones sin revisar a tiempo' : 'Decisiones al día' });
      }
      return { score: parts.length ? PP.sum(parts, p => p.value) / parts.length : NaN, parts };
    },
    alerts() {
      const on = new Set(PP.co().modules), d = PP.db(), out = [], today = PP.today();
      if (on.has('inventario')) d.products.filter(p => Number.isFinite(p.minStock) && p.stock <= p.minStock).slice(0, 4).forEach(p => out.push({ tone: 'amber', icon: 'box', title: `${p.name}: quedan ${fmt.num(p.stock)} ${p.unit || 'und'}`, text: `Por debajo del mínimo (${fmt.num(p.minStock)}). Cubre ~${p.monthlySales ? fmt.num((p.stock / p.monthlySales) * 30) : '—'} días.`, go: 'inventario' }));
      if (on.has('riesgos')) d.risks.filter(r => r.status !== 'cerrado' && r.prob * r.impact >= 15).forEach(r => out.push({ tone: 'red', icon: 'shield', title: 'Riesgo crítico: ' + r.title, text: 'Prioridad ' + r.prob * r.impact + '/25 · Responsable: ' + (r.owner || 'sin asignar'), go: 'riesgos' }));
      if (on.has('riesgos')) d.risks.filter(r => r.status !== 'cerrado' && r.review && r.review < today).slice(0, 2).forEach(r => out.push({ tone: 'amber', icon: 'clock', title: 'Revisión vencida: ' + r.title, text: 'Debía revisarse el ' + fmt.date(r.review), go: 'riesgos' }));
      if (on.has('decisiones')) d.decisions.filter(x => x.status !== 'cerrada' && x.review && x.review <= today).forEach(x => out.push({ tone: 'blue', icon: 'notebook', title: '¿Funcionó? ' + x.title, text: 'Registra el resultado real para aprender de esta decisión.', go: 'decisiones' }));
      if (on.has('divisas')) {
        const t = PP.live.trm().points, pr = d.prefs || {};
        if (t.length) {
          const v = t[t.length - 1].value;
          if (pr.trmAlertHigh && v >= pr.trmAlertHigh) out.push({ tone: 'red', icon: 'dollar', title: 'El dólar superó tu alerta', text: `TRM ${fmt.cop(v)} ≥ ${fmt.cop(pr.trmAlertHigh)}. Revisa compras en USD pendientes.`, go: 'divisas' });
          if (pr.trmAlertLow && v <= pr.trmAlertLow) out.push({ tone: 'good', icon: 'dollar', title: 'Buen momento para comprar dólares', text: `TRM ${fmt.cop(v)} ≤ tu meta de ${fmt.cop(pr.trmAlertLow)}.`, go: 'divisas' });
          const m30 = t.slice(-22);
          if (m30.length > 5) { const ch = ((m30[m30.length - 1].value - m30[0].value) / m30[0].value) * 100; if (Math.abs(ch) >= 3) out.push({ tone: ch > 0 ? 'amber' : 'good', icon: 'dollar', title: `El dólar ${ch > 0 ? 'subió' : 'bajó'} ${fmt.pct(Math.abs(ch))} en los últimos ${m30.length} registros`, text: ch > 0 ? 'Tus importaciones y compras en USD están más caras. Revisa precios de venta.' : 'Puede ser buen momento para anticipar compras en dólares.', go: 'divisas' }); }
        }
      }
      if (on.has('finanzas')) {
        const f = this.finance();
        if (f.cur && f.prev && f.prev.income && f.cur.income && f.cur.income < f.prev.income * 0.8 && new Date(PP.today()).getDate() > 25) out.push({ tone: 'amber', icon: 'wallet', title: 'Ingresos del mes por debajo del anterior', text: `Van ${fmt.copShort(f.cur.income)} frente a ${fmt.copShort(f.prev.income)}.`, go: 'finanzas' });
        const r = this.runway();
        if (Number.isFinite(r) && r < 3) out.push({ tone: 'red', icon: 'wallet', title: `La caja alcanza para ~${fmt.num(r, 1)} meses`, text: 'Los gastos superan los ingresos. Revisa gastos fijos o acelera cobros.', go: 'finanzas' });
      }
      if (on.has('entorno') || on.has('envios')) {
        const city = PP.geo.byId(PP.co().city), wx = PP.live.weather(city).points;
        const heavy = wx.filter(p => p.value >= 20);
        if (heavy.length) out.push({ tone: 'blue', icon: 'rain', title: `Lluvia fuerte prevista en ${city.name}`, text: heavy.map(p => fmt.dateShort(p.date) + ' (' + fmt.num(p.value) + ' mm)').join(', ') + '. Planea despachos y avisa a clientes.', go: on.has('entorno') ? 'entorno' : 'envios' });
      }
      return out.map(alert => {
        const data = alert.icon === 'dollar' ? PP.live.trm() : alert.icon === 'rain' ? PP.live.weather(PP.geo.byId(PP.co().city)) : null;
        return data ? { ...alert, text: alert.text + ' ' + PP.live.citation(data).textContent } : alert;
      });
    }
  };


  /* Cada acción usa el primer módulo disponible de su lista. */
  const ART = { envios: 'envios', proveedores: 'proveedores', inventario: 'inventario', finanzas: 'finanzas', divisas: 'divisas', escenarios: 'escenarios', riesgos: 'riesgos', decisiones: 'decisiones' };
  const ACTIONS = [
    { color: 'var(--a-enviar)', options: [['envios', 'truck', 'Cotizar envío', 'Precio y tiempo']] },
    { color: 'var(--a-comprar)', options: [['proveedores', 'search', 'Buscar proveedor', 'Con su contacto'], ['inventario', 'box', 'Ver inventario', 'Qué falta']] },
    { color: 'var(--a-dinero)', options: [['finanzas', 'plus', 'Anotar dinero', 'Ingreso o gasto', 'new'], ['divisas', 'dollar', 'Importar', 'Costo real', 'import']] },
    { color: 'var(--a-decidir)', options: [['escenarios', 'compass', 'Simular', '¿Qué pasaría si…?'], ['riesgos', 'shield', 'Ver riesgos', 'Qué vigilar'], ['decisiones', 'notebook', 'Decidir', 'Anotar y medir']] }
  ];
  const ORDER = { red: 0, amber: 1, blue: 2, good: 3 };

  function ring(score) {
    const R = 56, C = 2 * Math.PI * R, has = Number.isFinite(score);
    const value = h('circle', { class: 'value' + (score >= 70 ? '' : score >= 45 ? ' mid' : ' low'), cx: 64, cy: 64, r: R, 'stroke-dasharray': C, 'stroke-dashoffset': C });
    if (has) requestAnimationFrame(() => requestAnimationFrame(() => value.setAttribute('stroke-dashoffset', C * (1 - score / 100))));
    return h('div', { class: 'ring', role: 'img', 'aria-label': has ? 'Puntaje ' + score + ' de 100' : 'Sin puntaje' },
      h('svg', { viewBox: '0 0 128 128' }, h('circle', { class: 'track', cx: 64, cy: 64, r: R }), has ? value : null),
      h('b', null, has ? String(score) : '—', h('small', null, 'de 100')));
  }

  PP.register({
    id: 'dashboard', title: 'Inicio', icon: 'home', group: 'inicio', order: 0, always: true, live: ['trm', 'wx', 'precio'],
    render(el) {
      const c = PP.co(), d = PP.db(), on = new Set(c.modules), u = PP.state.user;
      const alerts = PP.metrics.alerts().sort((a, b) => ORDER[a.tone] - ORDER[b.tone]);
      const first = u.name.split(' ')[0];
      const date = new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
      el.append(h('section', { class: 'cover' },
        h('div', null,
          h('span', { class: 'kicker' }, date),
          h('h1', null, 'Un mejor ', h('span', null, 'panorama.')),
          h('p', null, `Hola, ${first}. Cotiza, compara y decide con la información de ${c.name} en un solo lugar.`),
          d.demo ? h('button', { class: 'btn sm soft', type: 'button', onclick: () => PP.go('ajustes') }, 'Datos de ejemplo') : null),
        PP.tema ? PP.tema.portada(c) : h('img', { src: 'assets/ilustracion-panorama.png', alt: '', width: 420, height: 280 })));

      const bento = h('div', { class: 'bento' });
      el.append(bento);

      /* Estado de la empresa */
      const hl = PP.metrics.health(), score = Math.round(hl.score), facts = [];
      const fact = (label, value, go) => facts.push(h('button', { type: 'button', onclick: () => PP.go(go) }, h('small', null, label), h('b', null, value)));
      const fin = on.has('finanzas') ? PP.metrics.finance(8) : null;
      if (fin) fact(fin.lastFull ? 'Ganancia de ' + fmt.month(fin.lastFull.month).split(' ')[0] + (d.demo ? ' (ejemplo)' : '') : 'Ganancia del mes', fin.lastFull ? fmt.copShort(fin.lastFull.net) : '—', 'finanzas');
      if (on.has('inventario')) fact('Por pedir', String(PP.metrics.inventory().low.length), 'inventario');
      if (on.has('riesgos')) fact('Riesgos abiertos', String(d.risks.filter(r => r.status !== 'cerrado').length), 'riesgos');
      if (facts.length < 3 && on.has('envios')) fact('Envíos por llegar', String(d.shipments.filter(x => x.status !== 'entregado').length), 'envios');
      if (facts.length < 3 && on.has('decisiones')) fact('Decisiones activas', String(d.decisions.filter(x => x.status !== 'cerrada').length), 'decisiones');
      const word = !Number.isFinite(hl.score) ? 'Registra tus datos' : score >= 70 ? 'Tu empresa va bien' : score >= 45 ? 'Hay cosas por mejorar' : 'Necesita atención';
      const weakest = hl.parts.length ? hl.parts.reduce((a, b) => (b.value < a.value ? b : a)) : null;
      bento.append(h('section', { class: 'hero-card b-7' },
        h('h3', null, 'Salud de ' + c.name),
        h('div', { class: 'score' }, ring(Number.isFinite(hl.score) ? score : NaN), h('div', { class: 'score-text' }, h('strong', null, word), h('p', null, weakest ? 'Empieza por: ' + weakest.label.toLowerCase() + '. ' + weakest.text + '.' : 'Con ingresos, inventario o riesgos calculamos tu puntaje.'))),
        h('div', { class: 'glass-row' }, facts.slice(0, 3)), PP.source({ name: d.demo ? 'Registros de la empresa, incluidos ejemplos' : 'Registros de la empresa', kind: 'estimado' }),
        hl.parts.length ? h('details', { class: 'fold' }, h('summary', null, 'Ver el detalle del puntaje'), h('div', { class: 'health-list' }, hl.parts.map(p => h('div', null, h('strong', null, p.label), h('span', { class: 'num' }, fmt.num(p.value)), h('div', { class: 'bar' }, h('i', { style: { width: p.value + '%' } })), h('small', { style: { gridColumn: '1/-1' } }, p.text))))) : null));

      /* Acciones */
      const acts = ACTIONS.map(a => ({ ...a, pick: a.options.find(o => on.has(o[0])) })).filter(a => a.pick);
      bento.append(h('div', { class: 'b-5 actions-grid' }, acts.map(a => h('button', { type: 'button', class: 'action', style: '--t:' + a.color, onclick: () => (a.pick[4] ? PP.goWith(a.pick[0], a.pick[4]) : PP.go(a.pick[0])) },
        h('span', { class: 'a-art', 'aria-hidden': 'true', html: PPArt[ART[a.pick[0]]] }), h('span', null, h('strong', null, a.pick[2]), h('small', null, a.pick[3]))))));

      /* Widgets con datos */
      const widgets = [], later = [];
      const widget = (title, extra, ...body) => h('section', { class: 'card widget' }, h('header', null, h('span', null, title), extra), ...body);
      const trm = PP.live.trm().points;
      if (trm.length) {
        const month = trm.slice(-22), last = month[month.length - 1].value, box = h('div');
        widgets.push(widget('Dólar (TRM)', PP.delta(((last - month[0].value) / month[0].value) * 100, ' % en ' + month.length + ' registros', true), h('div', { class: 'big-num' }, fmt.cop(last)), box, PP.live.citation(PP.live.trm())));
        later.push(() => PP.chart.line(box, { series: [{ name: 'TRM', values: trm.slice(-44).map(p => ({ x: p.date, y: p.value })) }], yFmt: v => fmt.num(v), xFmt: fmt.dateShort, height: 150 }));
      }
      if (fin && fin.has) {
        const rows = fin.rows.slice(-6), box = h('div'), lf = fin.lastFull;
        widgets.push(widget('Ingresos y gastos', Number.isFinite(fin.margin) ? PP.badge('Margen ' + fmt.pct(fin.margin, 0), fin.margin < 10 ? 'warn' : 'good') : null, h('div', { class: 'big-num' }, fmt.copShort(lf.income)),
          h('p', { class: 'tiny muted', style: { margin: '0 0 6px' } }, 'Ingresos de ' + fmt.month(lf.month) + ': la suma de lo que se anotó como ingreso en Dinero ese mes.'),
          box, PP.source({ name: d.demo ? 'Movimientos de ejemplo (inventados)' : 'Tus movimientos en Dinero', kind: d.demo ? 'ejemplo' : 'tuyo' })));
        later.push(() => PP.chart.bars(box, { labels: rows.map(r => r.month), xFmt: m => fmt.month(m).split(' ')[0], series: [{ name: 'Ingresos', values: rows.map(r => r.income), color: 'var(--c1)' }, { name: 'Gastos', values: rows.map(r => r.expense), color: 'var(--c2)' }], yFmt: fmt.copShort, height: 150 }));
      }
      const city = PP.geo.byId(c.city), wx = city ? PP.live.weather(city).points : [];
      if (wx.length && (on.has('envios') || on.has('entorno'))) {
        const max = Math.max(20, ...wx.map(p => p.value)), rainy = wx.filter(p => p.value >= 10).length;
        widgets.push(widget('Lluvia en ' + city.name, PP.badge(rainy ? rainy + (rainy === 1 ? ' día fuerte' : ' días fuertes') : 'Menos de 10 mm diarios', rainy ? 'info' : 'good'),
          h('div', { class: 'big-num' }, fmt.num(PP.sum(wx, p => p.value)) + ' mm'),
          PP.live.citation(PP.live.weather(city)), h('div', { class: 'days' }, wx.map(p => h('div', { class: 'day', title: fmt.dateShort(p.date) + ': ' + fmt.num(p.value, 1) + ' mm' }, h('i', null, h('span', { style: { height: (p.value / max) * 100 + '%' } })), new Date(p.date + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'narrow' }))))));
      }
      // Precio del café o del cacao, para las empresas de esos sectores.
      if (PP.tema) PP.tema.precios(c).forEach(p => { const box = h('div'); widgets.push(widget(p.title, p.badge, ...p.nodes(box))); later.push(() => p.chart(box)); });
      const span = widgets.length === 1 ? 'b-12' : widgets.length === 2 ? 'b-7' : 'b-4';
      widgets.forEach((w, i) => { w.classList.add(widgets.length === 2 && i === 1 ? 'b-5' : span); bento.append(w); });

      /* Tu sector: indicadores, proveedores, obligaciones y riesgos propios de la actividad */
      if (PP.tema) bento.append(PP.tema.card(c));

      /* Pendientes */
      const row = a => h('button', { class: 'alert', type: 'button', onclick: () => PP.go(a.go) }, h('span', { class: 'bubble ' + (a.tone === 'good' ? '' : a.tone) }, icon(a.icon)), h('div', null, h('strong', null, a.title), h('small', null, a.text)), icon('arrow', 'sm'));
      const more = h('div', { class: 'alerts', hidden: true }, alerts.slice(3).map(row));
      const todo = PP.card('Para hoy', null, alerts.length
        ? h('div', { class: 'stack-sm' }, h('div', { class: 'alerts' }, alerts.slice(0, 3).map(row)), more,
          alerts.length > 3 ? h('button', { class: 'linkbtn', type: 'button', onclick: e => { more.hidden = !more.hidden; e.currentTarget.textContent = more.hidden ? 'Ver ' + (alerts.length - 3) + ' más' : 'Ver menos'; } }, 'Ver ' + (alerts.length - 3) + ' más') : null)
        : h('div', { class: 'callout good' }, icon('check'), h('span', null, h('strong', null, 'Todo en orden. '), 'Aquí te avisaremos si algo necesita atención.')),
      alerts.length ? PP.badge(alerts.length + (alerts.length === 1 ? ' pendiente' : ' pendientes'), 'brand') : null);
      todo.classList.add('b-12');
      bento.append(todo);
      requestAnimationFrame(() => later.forEach(fn => fn()));
    }
  });
})();
