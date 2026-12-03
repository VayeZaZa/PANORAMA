/* Panorama · simulador ilustrado «¿Qué pasaría si…?» y matriz de decisión.
   La escena es el control: cada personaje es una variable del negocio (clientes, precio, proveedor, dólar, transporte, gastos fijos).
   Lógica: ganancia = unidades × precio − unidades × costo − unidades × flete − gastos fijos (PP.scen.evaluate).
   Solo se ofrece un valor sugerido cuando sale de una fuente verificable (TRM oficial, inflación del Banco Mundial o tus movimientos). */
(function () {
  'use strict';
  const { h, icon, fmt, scen } = PP;
  let tab = 'whatif', company, model, matrix;
  const avatar = (char, mood = 'tranquilo', size = 40) => h('span', {
    class: 'sim-avatar', style: { width: size + 'px' }, 'aria-hidden': 'true', html: PPScene.character(char, mood)
  });
  const signed = v => (v > 0 ? '+' : v < 0 ? '−' : '') + fmt.copShort(Math.abs(v));
  const pct = v => (v > 0 ? '+' : v < 0 ? '−' : '') + fmt.num(Math.abs(v), Number.isInteger(v) ? 0 : 1) + ' %';
  /* El elenco: cada personaje mueve una variable. good = 1 si subirla mejora la ganancia. */
  const CAST = [
    { key: 'sales', char: 'cliente', name: 'Clientes', q: '¿Vienen más o menos clientes?', good: 1 },
    { key: 'price', char: 'precio', name: 'Tu precio', q: '¿Subes o bajas tu precio?', good: 1 },
    { key: 'cost', char: 'proveedor', name: 'Proveedor', q: '¿Tu proveedor te cobra más o menos?', good: -1 },
    { key: 'usd', char: 'dolar', name: 'Dólar', q: '¿Sube o baja el dólar?', good: -1 },
    { key: 'freight', char: 'camion', name: 'Transporte', q: '¿El flete sube o baja?', good: -1 },
    { key: 'fixed', char: 'arriendo', name: 'Gastos fijos', q: '¿Arriendo, nómina y servicios suben o bajan?', good: -1 }
  ];
  const COIN = [
    ['cogs', 'proveedor', 'Proveedor', 'var(--c2)'], ['freight', 'camion', 'Transporte', 'var(--c3)'],
    ['fixed', 'arriendo', 'Gastos fijos', 'var(--c5)'], ['profit', 'duenio', 'Para ti', '#e9b949']
  ];
  const FIELDS = [
    ['units', 'Unidades que vendes al mes', { suffix: 'und' }],
    ['price', 'Precio promedio de venta', { prefix: '$' }],
    ['cost', 'Lo que te cuesta cada unidad', { prefix: '$' }],
    ['usdShare', 'Parte de ese costo que pagas en dólares', { suffix: '%', max: 100 }],
    ['ship', 'Flete por unidad', { prefix: '$' }],
    ['fixed', 'Gastos fijos al mes', { prefix: '$', hint: 'Arriendo, nómina, servicios y demás pagos que no dependen de cuánto vendes.' }]
  ];
  const COLS = [
    ['name', 'Escenario'], ['units', 'Unidades', 'number'], ['price', 'Precio', 'money'], ['revenue', 'Ingresos', 'money'],
    ['cogs', 'Costo de lo vendido', 'money'], ['freight', 'Transporte', 'money'], ['fixed', 'Gastos fijos', 'money'],
    ['profit', 'Ganancia', 'money'], ['margin', 'Margen', 'pct']
  ].map(([key, label, type]) => ({ key, label, type }));

  /* Sugerencias verificables por variable (vienen del motor). */
  function suggestions(base, sector) {
    const s = Object.fromEntries(scen.situations(sector, base).map(x => [x.id, x.suggestion]));
    return { usd: s.dolar, cost: s.inflacion, fixed: s.inflacion, sales: s.temporada };
  }

  /* Monedas: de cada $100 que vendes, cuánto se lleva cada quien (20 monedas de $5). */
  function coinRow(r) {
    const rev = r.revenue || 1, n = 20, row = h('div', { class: 'sim-coins', role: 'img' });
    const costs = COIN.slice(0, 3).map(([k]) => Math.max(0, r[k]) / rev);
    const totalCost = costs.reduce((a, b) => a + b, 0);
    const scale = totalCost > 1 ? 1 / totalCost : 1;
    const shares = [...costs.map(c => c * scale), Math.max(0, r.profit) / rev];
    let acc = 0, given = 0;
    shares.forEach((sh, i) => {
      acc += sh * n; const upto = Math.round(acc), count = Math.max(0, upto - given); given = upto;
      for (let j = 0; j < count; j++) row.append(h('i', { class: 'sim-coin', style: { background: COIN[i][3] } }));
    });
    const missing = r.profit < 0 ? Math.min(12, Math.round(-r.profit / rev * n)) : 0;
    for (let j = 0; j < missing; j++) row.append(h('i', { class: 'sim-coin miss' }));
    row.setAttribute('aria-label', COIN.map(([k, , l], i) => l + ' ' + Math.round(shares[i] * 100) + ' %').join(', ') + (missing ? ', faltan ' + Math.round(-r.profit / rev * 100) + ' %' : ''));
    return row;
  }

  function whatif(el) {
    const sector = PP.co().sector;
    // Empieza vacío: la persona juega primero con los personajes y luego escribe sus propios números.
    if (!model) model = { base: { units: 0, price: 0, cost: 0, usdShare: 0, ship: 0, fixed: 0, trm: Math.round(PP.live.trmNow()) }, origin: {}, manual: {}, sel: 'sales', name: '', step: 1 };
    model.manual ||= {}; model.sel ||= 'sales'; model.step ||= 1;
    const b = model.base;
    const isEmpty = () => !(b.units > 0 && b.price > 0);
    const sugg = suggestions(b, sector);
    const sceneBox = h('div', { class: 'sim-scene' }), castBar = h('div', { class: 'sim-cast', role: 'toolbar', 'aria-label': 'Personajes' });
    const panel = h('div', { class: 'sim-panel' }), resultBox = h('div'), savedBox = h('div'), receipt = h('div');

    const deltas = () => Object.fromEntries(CAST.map(c => [c.key, Number(model.manual[c.key]) || 0]));
    const changed = () => CAST.filter(c => Number(model.manual[c.key]));

    function select(key) { model.sel = key; drawCast(); drawPanel(); drawScene(); }
    function setValue(key, v) {
      v = PP.clamp(Math.round(v * 10) / 10, -80, 200);
      if (v) model.manual[key] = v; else delete model.manual[key];
      drawScene(); drawCast(); drawResult();
    }

    /* Escena con puntos tocables */
    function drawScene() {
      const sc = scen.scene(b, deltas()), spots = PPScene.hotspots(sc);
      sceneBox.replaceChildren(h('div', { html: PPScene.stage(sc) }),
        h('div', { class: 'sim-bubble' }, !changed().length ? '¡Juega con los valores en escenarios hipotéticos!' : isEmpty() ? '¡Muy bien! Cuando termines, toca «Continuar».' : sc.headline),
        ...CAST.map(c => {
          const [x, y] = spots[c.key], v = Number(model.manual[c.key]) || 0;
          return h('button', {
            type: 'button', class: 'sim-spot' + (model.sel === c.key ? ' sel' : '') + (v ? ' set' : ''), style: { left: (x / 720 * 100) + '%', top: (y / 330 * 100) + '%' },
            'aria-label': c.name + (v ? ' ' + pct(v) : ''), title: c.name, onclick: () => select(c.key)
          }, v ? pct(v) : '+');
        }));
    }
    /* Elenco */
    function drawCast() {
      castBar.replaceChildren(...CAST.map(c => {
        const v = Number(model.manual[c.key]) || 0, good = v * c.good > 0;
        return h('button', { type: 'button', class: 'sim-castbtn' + (model.sel === c.key ? ' sel' : ''), 'aria-pressed': String(model.sel === c.key), onclick: () => select(c.key) },
          avatar(c.char, !v ? 'tranquilo' : good ? 'feliz' : 'preocupado', 54), h('strong', null, c.name),
          h('span', { class: 'sim-chip ' + (!v ? '' : good ? 'pos' : 'neg') }, v ? pct(v) : 'igual'));
      }));
    }
    /* Control del personaje elegido */
    function drawPanel() {
      const c = CAST.find(x => x.key === model.sel), v = () => Number(model.manual[c.key]) || 0, s = sugg[c.key];
      const input = h('input', {
        class: 'input', type: 'number', inputmode: 'decimal', step: 'any', value: v() || '', 'aria-label': c.q + ' en %',
        oninput: e => setValue(c.key, Number(e.target.value) || 0)
      });
      const bump = d => { setValue(c.key, v() + d); input.value = v() || ''; };
      const note = isEmpty() ? '' : c.key === 'usd' && !(b.usdShare > 0) ? 'Hoy pusiste 0 % de tu costo en dólares, así que el dólar no te afecta. Cámbialo en «Mis números».'
        : c.key === 'freight' && !(b.ship > 0) ? 'Hoy pusiste $0 de flete por unidad, así que el transporte no te afecta. Cámbialo en «Mis números».' : '';
      panel.replaceChildren(
        avatar(c.char, 'tranquilo', 96),
        h('div', { class: 'sim-panel-main' },
          h('strong', { class: 'sim-q' }, c.q),
          h('div', { class: 'sim-stepper' },
            h('button', { type: 'button', class: 'btn soft', onclick: () => bump(-5) }, '−5'),
            h('label', { class: 'sim-pct' }, input, h('span', null, '%')),
            h('button', { type: 'button', class: 'btn soft', onclick: () => bump(5) }, '+5')),
          h('div', { class: 'row' },
            s ? PP.btn('Dato real: ' + pct(s.value), () => { setValue(c.key, s.value); input.value = s.value; }, 'soft sm', 'check') : null,
            PP.btn('Dejar igual', () => { setValue(c.key, 0); input.value = ''; }, 'ghost sm', 'refresh')),
          s ? h('div', { class: 'sim-sug' }, h('p', null, s.text), s.data ? PP.live.citation(s.data) : PP.source({ name: s.demo ? 'Tus movimientos (datos de ejemplo)' : 'Tus movimientos en Dinero', kind: s.demo ? 'ejemplo' : 'tuyo' })) : null,
          note ? h('p', { class: 'tiny sim-needs' }, note) : null));
    }

    /* Resultado ilustrado */
    function drawResult() {
      resultBox.replaceChildren();
      if (isEmpty() || model.step !== 3) return;
      const today = scen.evaluate(b), d = deltas(), now = scen.evaluate(b, d), diff = now.profit - today.profit;
      const top = Math.max(today.profit, now.profit, 1);
      const pig = (label, r, mood) => h('div', { class: 'sim-pig' }, h('span', { class: 'kicker' }, label),
        h('div', { class: 'sim-pig-art', html: PPScene.piggyBank(Math.max(0, r.profit) / top, r.profit < 0) }),
        h('b', { class: r.profit < 0 ? 'neg' : '' }, (r.profit < 0 ? '−' : '') + fmt.cop(Math.abs(r.profit))), h('small', null, r.profit < 0 ? 'pierdes al mes' : 'te queda al mes'));
      const mood = now.profit < 0 ? 'apuros' : diff < -1 ? 'preocupado' : diff > 1 ? 'feliz' : 'tranquilo';
      const parts = changed().map(c => ({ c, v: Number(model.manual[c.key]), e: scen.evaluate(b, { [c.key]: Number(model.manual[c.key]) }).profit - today.profit })).sort((x, y) => x.e - y.e);
      resultBox.append(h('section', { class: 'card sim-result' },
        h('div', { class: 'sim-pigs' },
          pig('Hoy', today),
          h('div', { class: 'sim-arrow ' + (Math.abs(diff) < 1 ? '' : diff > 0 ? 'pos' : 'neg') }, avatar('duenio', mood, 70), h('b', null, Math.abs(diff) < 1 ? 'Igual' : signed(diff)), h('span', { 'aria-hidden': 'true' }, '→')),
          pig('Con el cambio', now)),
        parts.length ? h('div', { class: 'sim-why' }, parts.map(p => h('span', { class: 'sim-whychip ' + (p.e >= 0 ? 'pos' : 'neg') }, avatar(p.c.char, p.e >= 0 ? 'feliz' : 'preocupado', 30), p.c.name + ' ' + pct(p.v), h('b', null, signed(p.e))))) : null,
        h('div', { class: 'sim-coinbox' },
          h('p', { class: 'sim-sub' }, 'De cada $100 que vendes, ¿quién se lleva cuánto?'),
          h('div', { class: 'sim-coinrow' }, h('span', null, 'Hoy'), coinRow(today)),
          h('div', { class: 'sim-coinrow' }, h('span', null, 'Con el cambio'), coinRow(now)),
          h('div', { class: 'sim-legend' }, COIN.map(([k, char, l, color]) => h('span', null, h('i', { class: 'sim-coin', style: { background: color } }), avatar(char, 'tranquilo', 26), l,
            h('b', null, '$' + fmt.num(Math.max(0, now[k]) / (now.revenue || 1) * 100, 0)))),
            now.profit < 0 ? h('span', null, h('i', { class: 'sim-coin miss' }), 'Te faltan') : null)),
        PP.fold('Ver en números', body => body.append(h('div', { class: 'table-wrap' }, h('table', { class: 'tbl sim-cmp' },
          h('thead', null, h('tr', null, h('th', null, 'Concepto'), h('th', { class: 'r' }, 'Hoy'), h('th', { class: 'r' }, 'Con el cambio'), h('th', { class: 'r' }, 'Diferencia'))),
          h('tbody', null, [['Ingresos', 'revenue', 1], ['Costo de lo que vendes', 'cogs', -1], ['Transporte', 'freight', -1], ['Gastos fijos', 'fixed', -1], ['Ganancia', 'profit', 1]].map(([l, k, sg]) => {
            const dd = now[k] - today[k];
            return h('tr', { class: k === 'profit' ? 'total' : '' }, h('td', { 'data-label': 'Concepto' }, l), h('td', { class: 'r', 'data-label': 'Hoy' }, fmt.cop(today[k])),
              h('td', { class: 'r', 'data-label': 'Con el cambio' }, fmt.cop(now[k])), h('td', { class: 'r ' + (Math.abs(dd) < 1 ? '' : dd * sg > 0 ? 'pos' : 'neg'), 'data-label': 'Diferencia' }, Math.abs(dd) < 1 ? '—' : signed(dd)));
          })))), (() => { const be = scen.scene(b, d).breakEvenUnits; return h('p', { class: 'small mt-s' }, Number.isFinite(be) ? 'Para no perder necesitarías vender al menos ' + fmt.num(Math.ceil(be)) + ' und al mes (en este escenario vendes ' + fmt.num(Math.round(now.units)) + ').' : 'Así, cada unidad te cuesta más de lo que cobras: vender más no cubriría los gastos.'); })()), { icon: 'sheet' }),
        saveRow(today, now)));
    }
    function saveRow(today, now) {
      let saveBtn;
      const name = h('input', { class: 'input', value: model.name || '', 'aria-label': 'Nombre del escenario', oninput: e => { model.name = e.target.value; saveBtn.disabled = !model.name.trim(); } });
      saveBtn = PP.btn('Guardar', () => { model.id = scen.store.save({ id: model.id, name: model.name.trim(), manual: { ...model.manual }, base: b }); PP.toast('Escenario guardado'); drawSaved(); }, 'primary', 'check');
      saveBtn.disabled = !model.name.trim();
      return h('div', { class: 'sim-save mt' }, h('label', { class: 'field' }, h('span', null, 'Nombre del escenario'), name), saveBtn,
        PP.exp.menu(() => ({ file: 'escenario', name: 'Escenario', title: 'Escenario · ' + PP.co().name, columns: COLS, rows: [{ name: 'Hoy', ...today }, { name: model.name || 'Con el cambio', ...now }] })));
    }
    function drawSaved() {
      const list = scen.store.list();
      savedBox.replaceChildren();
      if (!list.length) return;
      savedBox.append(PP.card('Escenarios guardados', null, h('div', { class: 'sim-saved-list' }, list.map(m => {
        const dl = Object.keys(m.values).length ? scen.fromValues(m.base, m.values, sector).deltas : scen.combine(m.events, m.manual);
        const p = scen.evaluate(m.base, dl).profit;
        return h('div', { class: 'sim-saved-row' }, h('div', { class: 'sim-saved-pig', html: PPScene.piggyBank(p > 0 ? 0.7 : 0, p < 0) }),
          h('div', null, h('strong', null, m.name), h('small', null, fmt.date(m.date))), h('b', { class: p < 0 ? 'neg' : '' }, fmt.cop(p)),
          PP.btn('Abrir', () => {
            model = { id: m.id, name: m.name, base: { ...m.base }, origin: Object.fromEntries(Object.keys(m.base).map(k => [k, 'guardado'])), manual: Object.fromEntries(Object.entries(dl).filter(([, v]) => v)), sel: 'sales', step: 3 };
            PP.render();
          }, 'soft sm'),
          h('button', { class: 'btn icon ghost sm', type: 'button', 'aria-label': 'Eliminar ' + m.name, onclick: () => { scen.store.remove(m.id); if (model.id === m.id) delete model.id; drawSaved(); } }, icon('trash')));
      }))));
    }

    /* Mis números: de dónde sale cada cifra */
    function drawReceipt() {
      const e = scen.evaluate(b);
      const line = (char, label, math, value, keys, cls = '') => h('div', { class: 'sim-line ' + cls }, avatar(char, 'tranquilo', 34),
        h('div', null, h('strong', null, label), math ? h('small', null, math) : null), h('b', null, fmt.cop(value)));
      receipt.replaceChildren(isEmpty() ? h('p', { class: 'small muted' }, 'Escribe tus números en las casillas de abajo.') : h('div', { class: 'sim-receipt' },
        line('cliente', 'Lo que vendes', fmt.num(b.units) + ' und × ' + fmt.cop(b.price), e.revenue, ['units', 'price']),
        line('proveedor', '− Lo que te cuesta lo vendido', fmt.num(b.units) + ' und × ' + fmt.cop(b.cost) + (b.usdShare ? ' · ' + fmt.num(b.usdShare) + ' % en dólares' : ''), e.cogs, ['cost']),
        b.ship ? line('camion', '− Transporte', fmt.num(b.units) + ' und × ' + fmt.cop(b.ship), e.freight, ['ship']) : null,
        line('arriendo', '− Gastos fijos', null, e.fixed, ['fixed']),
        line('duenio', e.profit >= 0 ? '= Te queda al mes' : '= Te falta al mes', null, e.profit, [], 'total ' + (e.profit < 0 ? 'neg' : 'pos'))));
    }
    const fieldsBox = h('div', { class: 'form-grid two' }, FIELDS.map(([k, label, opt]) => PP.field({
      label, name: k, type: 'number', min: 0, value: b[k] || model.origin[k] ? b[k] : '', ...opt,
      oninput: e => { b[k] = Math.max(0, Number(e.target.value) || 0); model.origin[k] = 'tuyo'; drawReceipt(); drawResult(); }
    })));
    const err = h('p', { class: 'small', style: { color: 'var(--bad)', minHeight: '18px' }, role: 'alert' });
    const top = () => requestAnimationFrame(() => document.querySelector('.sim-view')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    const create = () => {
      if (!(b.units > 0)) { err.textContent = 'Escribe cuántas unidades vendes al mes.'; return; }
      if (!(b.price > 0)) { err.textContent = 'Escribe tu precio promedio de venta.'; return; }
      err.textContent = ''; model.step = 3; drawResult();
      requestAnimationFrame(() => resultBox.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    };
    const changesChips = () => changed().length
      ? h('div', { class: 'sim-why' }, changed().map(c => { const v = Number(model.manual[c.key]), good = v * c.good > 0; return h('span', { class: 'sim-whychip ' + (good ? 'pos' : 'neg') }, avatar(c.char, good ? 'feliz' : 'preocupado', 30), c.name + ' ' + pct(v)); }))
      : h('p', { class: 'small muted' }, 'No cambiaste ningún valor: el escenario mostrará tu negocio tal como está hoy.');

    if (model.step === 1) {
      el.append(h('div', { class: 'sim-view' },
        h('section', { class: 'card sim-play' },
          h('div', null, h('span', { class: 'eyebrow' }, 'Paso 1 de 2'), h('h2', { style: { margin: '4px 0 0' } }, '¡Juega con los valores en escenarios hipotéticos!'),
            h('p', { class: 'small muted', style: { margin: '6px 0 0' } }, 'Toca un personaje y dile cuánto sube (+) o baja (−). El cambio aparece en el dibujo.')),
          sceneBox, castBar, panel,
          h('div', { class: 'row', style: { justifyContent: 'flex-end' } },
            changed().length ? PP.btn('Todo como hoy', () => { model.manual = {}; PP.render(); }, 'ghost sm', 'refresh') : null,
            PP.btn('Continuar', () => { model.step = 2; PP.render(); top(); }, 'primary', 'arrow'))),
        savedBox));
    } else {
      el.append(h('div', { class: 'sim-view' },
        h('section', { class: 'card sim-numbers' },
          h('div', { class: 'stack' },
            h('div', null, h('span', { class: 'eyebrow' }, 'Paso 2 de 2'), h('h2', { style: { margin: '4px 0 0' } }, 'Mis números · de dónde sale cada cifra')),
            h('div', { class: 'callout' }, icon('info'), h('span', null, h('strong', null, '¿Para qué sirve esto? '),
              'Con los números de hoy de tu negocio calculamos cuánto te queda al mes y cuánto te quedaría con los cambios que elegiste. Así ves el escenario en pesos antes de que pase.')),
            h('div', null, h('p', { class: 'sim-sub', style: { margin: '0 0 6px' } }, 'Los cambios de tu escenario'), changesChips()),
            fieldsBox, receipt, err,
            h('div', { class: 'row between' },
              PP.btn('Volver a los personajes', () => { model.step = 1; PP.render(); top(); }, 'ghost', 'back'),
              PP.btn('Crear escenario', create, 'primary', 'arrow')))),
        resultBox, savedBox));
    }
    drawScene(); drawCast(); drawPanel(); drawReceipt(); drawResult(); drawSaved();
  }

  /* Matriz de decisión */
  const TEMPLATES = {
    importar: { title: '¿Importar o comprar en Colombia?', options: ['Importar directo', 'Proveedor nacional', 'Mezcla 50/50'], criteria: [['Costo total', 5], ['Tiempo de entrega', 4], ['Riesgo cambiario', 3], ['Calidad', 4], ['Flexibilidad', 2]] },
    transporte: { title: '¿Con qué transportador trabajar?', options: ['Transportador A', 'Transportador B', 'Flota propia'], criteria: [['Tarifa', 5], ['Cumplimiento', 5], ['Cobertura', 3], ['Seguimiento', 2], ['Manejo de daños', 3]] },
    contratar: { title: '¿Contratar o tercerizar?', options: ['Contratar personal', 'Tercerizar', 'Automatizar'], criteria: [['Costo mensual', 5], ['Control y calidad', 4], ['Velocidad', 3], ['Riesgo laboral', 3], ['Escalabilidad', 3]] },
    sede: { title: '¿Dónde abrir la nueva sede?', options: ['Bogotá', 'Medellín', 'Cali'], criteria: [['Arriendo', 4], ['Cercanía a clientes', 5], ['Logística', 4], ['Talento', 3], ['Seguridad', 3]] },
    blanco: { title: '', options: ['', ''], criteria: [['', 3], ['', 3], ['', 3]] }
  };
  const newMatrix = key => { const t = TEMPLATES[key]; return { title: t.title, options: t.options.slice(), criteria: t.criteria.map(([name, weight]) => ({ name, weight })), scores: t.options.map(() => t.criteria.map(() => 3)) }; };
  const scoreOf = (m, oi, w = m.criteria.map(c => c.weight)) => { const tot = PP.sum(w) || 1; return PP.sum(m.criteria.map((c, ci) => (m.scores[oi][ci] || 0) * w[ci])) / tot; };

  const contestants = ['cliente', 'proveedor', 'competidor', 'asesor', 'duenio'];
  function matrixView(el) {
    matrix ||= newMatrix('blanco');
    const m = matrix, editor = h('div', { class: 'sim-view' }), criteria = h('div'), cards = h('div', { class: 'sim-contenders' });
    const podium = h('div', { class: 'sim-podium' }), summary = h('div', { class: 'stack-sm' }), library = h('div');
    const figures = [], labels = [], groups = [];
    const optionName = i => m.options[i].trim() || 'Opción ' + (i + 1);
    const criterionName = i => m.criteria[i].name.trim() || 'Criterio ' + (i + 1);
    const refreshEditor = () => { drawCriteria(); drawCards(); results(); };
    const removeButton = (label, fn) => h('button', { class: 'btn ghost icon sm', type: 'button', 'aria-label': label, onclick: fn }, icon('trash'));
    function drawCriteria() {
      criteria.replaceChildren(...m.criteria.map((c, i) => h('div', { class: 'sim-criterion' },
        h('label', { class: 'field' }, h('span', null, 'Criterio ' + (i + 1)), h('input', { class: 'input', value: c.name, 'aria-label': 'Criterio ' + (i + 1),
          oninput: e => { c.name = e.target.value; results(); } })),
        h('label', { class: 'field' }, h('span', null, 'Importancia'), h('select', { class: 'input', 'aria-label': 'Importancia del criterio ' + (i + 1),
          onchange: e => { c.weight = Number(e.target.value); results(); } },
          ['Baja', 'Algo', 'Media', 'Alta', 'Crítica'].map((l, j) => h('option', { value: j + 1, selected: j + 1 === c.weight }, l)))),
        m.criteria.length > 1 ? removeButton('Quitar criterio ' + (i + 1), () => {
          m.criteria.splice(i, 1); m.scores.forEach(s => s.splice(i, 1)); refreshEditor();
        }) : null)));
    }
    function drawCards() {
      figures.length = labels.length = groups.length = 0;
      cards.replaceChildren(...m.options.map((o, i) => {
        figures[i] = h('div'); labels[i] = []; groups[i] = [];
        return h('article', { class: 'sim-contender' }, figures[i],
          h('label', { class: 'field' }, h('span', null, 'Opción ' + (i + 1)), h('input', { class: 'input', value: o, 'aria-label': 'Nombre de la opción ' + (i + 1),
            oninput: e => { m.options[i] = e.target.value; results(); } })),
          m.criteria.map((_, j) => {
            labels[i][j] = h('b');
            const group = h('div', { class: 'sim-stars', role: 'group' });
            groups[i][j] = group;
            for (let v = 1; v <= 5; v++) group.append(h('button', { type: 'button', 'aria-label': v + ' de 5',
              onclick: () => { m.scores[i][j] = v; results(); } }, '★'));
            return h('div', null, labels[i][j], group);
          }),
          m.options.length > 2 ? removeButton('Quitar opción ' + (i + 1), () => {
            m.options.splice(i, 1); m.scores.splice(i, 1); refreshEditor();
          }) : null);
      }));
      addOption.disabled = m.options.length >= 5;
    }
    const ranking = () => m.options.map((_, i) => ({ i, name: optionName(i), score: scoreOf(m, i) })).sort((a, b) => b.score - a.score);
    function results() {
      const ranked = ranking(), top = ranked[0].score, last = ranked[ranked.length - 1].score;
      const winners = ranked.filter(r => r.score === top);
      let holds = 0;
      for (let j = 0; j < m.criteria.length; j++) for (const change of [-2, 2]) {
        const weights = m.criteria.map(c => c.weight);
        weights[j] = PP.clamp(weights[j] + change, 0, 7);
        const scores = m.options.map((_, i) => scoreOf(m, i, weights));
        if (scores[ranked[0].i] === Math.max(...scores)) holds++;
      }
      podium.replaceChildren(...ranked.map(r => {
        const mood = r.score === top ? 'feliz' : r.score === last ? 'preocupado' : 'tranquilo';
        if (figures[r.i].dataset.mood !== mood) {
          figures[r.i].dataset.mood = mood; figures[r.i].replaceChildren(avatar(contestants[r.i], mood, 78));
        }
        m.criteria.forEach((_, j) => {
          labels[r.i][j].textContent = criterionName(j);
          const group = groups[r.i][j], score = m.scores[r.i][j];
          group.setAttribute('aria-label', r.name + ' · ' + criterionName(j));
          Array.from(group.children).forEach((button, k) => {
            button.setAttribute('aria-pressed', String(k + 1 === score)); button.classList.toggle('filled', k < score);
            button.textContent = k < score ? '★' : '☆';
          });
        });
        return h('div', { class: 'sim-place' }, h('strong', null, r.name), avatar(contestants[r.i], mood, 62),
          h('div', { class: 'sim-step' + (r.score === top ? ' first' : ''), style: { height: (r.score * 21) + 'px' } },
            r.score === top ? '🏅 ' : '', fmt.num(r.score, 2)));
      }));
      const tests = 2 * m.criteria.length;
      summary.replaceChildren(h('strong', null, winners.length > 1 ? 'Empate entre ' + winners.map(r => r.name).join(' y ') + '.'
        : ranked[0].name + ' gana por ' + fmt.num(top - ranked[1].score, 2) + ' puntos.'),
        h('span', { class: 'small' }, ranked[0].name + ' conserva o comparte el primer puesto en ' + holds + ' de ' + tests + ' pruebas al variar la importancia.'));
      if (PP.enabled().some(x => x.id === 'decisiones')) {
        const record = PP.btn('Registrar esta decisión', () => PP.decide({ title: m.title, chosen: winners.length === 1 ? ranked[0].name : '', options: ranked.map(r => ({ name: r.name, value: +r.score.toFixed(2) })), optUnit: 'pts',
          context: 'Matriz ponderada · ' + ranked.map(r => r.name + ' ' + fmt.num(r.score, 2)).join(' · ') + '. Criterios: ' + m.criteria.map((c, i) => criterionName(i) + ' (' + c.weight + ')').join(', '),
          expected: '', source: 'Matriz de decisión' }), 'primary', 'notebook');
        summary.append(record);
      }
    }
    function exportMatrix() {
      PP.exp.xlsx('matriz-' + PP.exp.slug(m.title || 'opciones'), [{ name: 'Matriz', title: m.title, columns: [
        { label: 'Criterio', key: 'c', width: 24 }, { label: 'Importancia', key: 'w', type: 'number' },
        ...m.options.map((_, i) => ({ label: optionName(i), key: 'o' + i, type: 'number' }))],
        rows: [...m.criteria.map((c, j) => ({ c: criterionName(j), w: c.weight,
          ...Object.fromEntries(m.scores.map((s, i) => ['o' + i, s[j]])) })),
          { c: 'PUNTAJE PONDERADO', ...Object.fromEntries(m.options.map((_, i) => ['o' + i, +scoreOf(m, i).toFixed(2)])) }] }]);
    }
    function drawLibrary() {
      const saved = PP.db().matrices;
      library.replaceChildren();
      if (saved.length) library.append(PP.card('Matrices guardadas', null, PP.table([
        { label: 'Decisión', render: x => x.title || 'Sin título' }, { label: 'Fecha', render: x => fmt.date(x.date) },
        { label: '', render: x => h('div', { class: 'row' }, PP.btn('Abrir', () => { matrix = JSON.parse(JSON.stringify(x)); PP.render(); }, 'soft sm'),
          removeButton('Eliminar matriz ' + x.title, () => { PP.remove('matrices', x.id); if (m.id === x.id) delete m.id; drawLibrary(); })) }], saved)));
    }
    const templateIcons = { importar: 'box', transporte: 'truck', contratar: 'users', sede: 'pin', blanco: 'plus' };
    const addOption = PP.btn('Agregar opción', () => { m.options.push(''); m.scores.push(m.criteria.map(() => 3)); refreshEditor(); }, 'soft sm', 'plus');
    editor.append(h('div', { class: 'row' }, Object.entries(TEMPLATES).map(([key, t]) =>
      PP.btn(t.title.replace(/[¿?]/g, '') || 'En blanco', () => { matrix = newMatrix(key); PP.render(); }, 'ghost sm', templateIcons[key]))),
      PP.card('Tu decisión', null, h('div', { class: 'stack' }, h('label', { class: 'field' }, h('span', null, 'Título de la decisión'),
        h('input', { class: 'input', value: m.title, 'aria-label': 'Título de la decisión', oninput: e => { m.title = e.target.value; } })),
        criteria, PP.btn('Agregar criterio', () => { m.criteria.push({ name: '', weight: 3 }); m.scores.forEach(s => s.push(3)); refreshEditor(); }, 'ghost sm', 'plus'))),
      PP.card('Califica tus opciones', null, cards, addOption),
      PP.card('Podio', 'Puntaje ponderado sobre 5', h('div', { class: 'stack' }, podium, summary, h('div', { class: 'row' },
        PP.btn('Guardar matriz', () => { m.id = PP.upsert('matrices', { ...JSON.parse(JSON.stringify(m)), date: PP.today() }).id; drawLibrary(); PP.toast('Matriz guardada'); }, 'ghost sm', 'check'),
        PP.btn('Excel', exportMatrix, 'ghost sm', 'sheet')))), library);
    el.append(editor); refreshEditor(); drawLibrary();
  }

  PP.register({
    id: 'escenarios', title: 'Escenarios', icon: 'compass', group: 'estrategia', order: 1, desc: '¿Qué pasaría si…? y matriz de decisión',
    render(el) {
      if (company !== PP.co().id) { company = PP.co().id; model = matrix = null; tab = 'whatif'; }
      if (PP.intent === 'matrix') tab = 'matrix';
      el.append(PP.hero({ title: 'Escenarios', text: 'Juega con los personajes, escribe tus números y crea tu escenario.', art: PPArt.escenarios }));
      const tabs = h('div', { class: 'tabs', role: 'tablist' }), body = h('div');
      [['whatif', '¿Qué pasaría si…?', 'compass'], ['matrix', 'Comparar opciones', 'target']].forEach(([id, l, ic]) => tabs.append(h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === id), onclick: () => { tab = id; PP.render(); } }, icon(ic, 'sm'), l)));
      el.append(tabs, body);
      (tab === 'whatif' ? whatif : matrixView)(body);
    }
  });
})();
