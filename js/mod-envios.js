/* Panorama · Enviar: 1) ruta, 2) qué envías, 3) elige. Mapa y distancia reales; precios estimados + cotizaciones reales. */
(function () {
  'use strict';
  const { h, icon, fmt } = PP;
  const PRESETS = [
    { id: 'sobre', name: 'Sobre', kg: 0.5, l: 30, w: 22, hgt: 2 }, { id: 'peq', name: 'Pequeña', kg: 3, l: 30, w: 20, hgt: 15 },
    { id: 'med', name: 'Mediana', kg: 8, l: 40, w: 30, hgt: 30 }, { id: 'gra', name: 'Grande', kg: 25, l: 60, w: 40, hgt: 40 },
    { id: 'est', name: 'Estiba', kg: 500, l: 120, w: 100, hgt: 150 }
  ];
  let state = null, routeInfo = null, routeKey = '', tab = 'calc';
  const usualMode = () => ({ paquetes: 'paq', carga: 'carga', camion: 'camion' }[PP.co().shipping] || null);
  const dias = n => n + (n === 1 ? ' día' : ' días');

  /* Cajas en perspectiva: ancho, alto y fondo. */
  const cube = (x, y, w, hh, d) => `<path class="bx-t" d="M${x} ${y}l${w / 2} ${-d}l${w / 2} ${d}l${-w / 2} ${d}z"/><path class="bx-l" d="M${x} ${y}l${w / 2} ${d}v${hh}l${-w / 2} ${-d}z"/><path class="bx-r" d="M${x + w / 2} ${y + d}l${w / 2} ${-d}v${hh}l${-w / 2} ${d}z"/>`;
  const BOX_ART = {
    sobre: cube(10, 30, 50, 5, 13), peq: cube(23, 27, 24, 17, 7), med: cube(17, 22, 36, 22, 10), gra: cube(10, 18, 50, 28, 12),
    est: cube(8, 40, 54, 4, 12) + cube(14, 29, 22, 12, 6) + cube(34, 29, 22, 12, 6) + cube(24, 17, 22, 12, 6)
  };
  const art = body => `<svg viewBox="0 0 70 60" aria-hidden="true">${body}</svg>`;

  function init() {
    const c = PP.co();
    if (state && state.companyId === c.id) return;
    const start = { paquetes: 'med', carga: 'gra', camion: 'est' }[c.shipping] || 'med';
    const p = PRESETS.find(x => x.id === start);
    state = { companyId: c.id, origin: c.city || 'bogota', dest: c.city === 'medellin' ? 'bogota' : 'medellin', box: start, weightKg: { carga: 350, camion: 6000 }[c.shipping] || p.kg, pieces: 1, l: p.l, w: p.w, hgt: p.hgt, value: 500000, km: NaN, product: '', qty: 1 };
    routeInfo = null; routeKey = '';
  }
  const kmUsed = () => (state.km > 0 ? state.km : routeInfo && routeInfo.km ? routeInfo.km : NaN);
  const quoteNow = () => PP.geo.quote({ ...state, km: kmUsed() });

  /* ---------- Calculadora ---------- */
  function calculator(el) {
    const d = PP.db();
    const results = h('div'), mapBox = h('div'), stats = h('div', { class: 'route-stats' }), formBox = h('div', { class: 'stack' });
    let t; const update = () => { clearTimeout(t); t = setTimeout(() => drawResults(results), 120); };
    const num = (label, key, suffix, extra = {}) => PP.field({ label, name: key, type: 'number', value: Number.isFinite(state[key]) ? state[key] : '', suffix, min: 0, oninput: e => { state[key] = e.target.value === '' ? NaN : Number(e.target.value); if (key !== 'value' && key !== 'km') { state.box = ''; PP.$$('.boxpick', formBox).forEach(b => b.setAttribute('aria-pressed', 'false')); } update(); }, ...extra });

    function drawMap() {
      const o = PP.geo.byId(state.origin), dest = PP.geo.byId(state.dest);
      const key = o.id + '>' + dest.id;
      const paint = () => {
        if (!mapBox.isConnected) return;
        PP.map(mapBox, { from: o, to: dest, coords: routeInfo && routeInfo.coords, height: 330 });
        PP.clear(stats);
        const real = routeInfo && routeInfo.km;
        stats.append(
          h('div', null, h('b', null, fmt.num(real ? routeInfo.km : PP.geo.roadKm(o, dest)) + ' km'), h('small', null, real ? 'por carretera según OSRM' : routeInfo && routeInfo.none ? 'sin carretera · estimado' : 'estimado')),
          real ? h('div', null, h('b', null, fmt.num(routeInfo.hours, 1) + ' h'), h('small', null, 'manejando, sin paradas')) : null,
          PP.source({ name: real ? 'OSRM · OpenStreetMap' : 'Modelo de distancia de Panorama', kind: 'estimado', url: routeInfo?.sourceUrl, date: real ? PP.stamp(routeInfo.checkedAt) || 'consulta sin fecha' : '' }));
      };
      if (key !== routeKey) {
        routeKey = key; routeInfo = null;
        requestAnimationFrame(paint);
        PP.web.route(o, dest).then(r => { if (routeKey === key) { routeInfo = r; paint(); drawResults(results); } }).catch(() => {});
      } else requestAnimationFrame(paint);
    }

    function drawForm() {
      PP.clear(formBox);
      const cities = PP.geo.CITIES.slice().sort((a, b) => a.name.localeCompare(b.name, 'es')).map(x => [x.id, x.name]);
      const city = (label, key) => PP.field({ label, name: key, type: 'select', value: state[key], options: cities, span: 'big', onchange: e => { state[key] = e.target.value; state.km = NaN; drawMap(); drawResults(results); } });
      const swap = h('button', { class: 'btn icon ghost', type: 'button', 'aria-label': 'Intercambiar origen y destino', onclick: () => { [state.origin, state.dest] = [state.dest, state.origin]; drawForm(); drawMap(); drawResults(results); } }, icon('swap'));
      const boxes = h('div', { class: 'boxes', role: 'group', 'aria-label': 'Tamaño' }, PRESETS.map(p => h('button', { type: 'button', class: 'boxpick', 'aria-pressed': String(state.box === p.id), onclick: () => { Object.assign(state, { box: p.id, weightKg: p.kg * (state.pieces || 1), l: p.l, w: p.w, hgt: p.hgt, product: '' }); drawForm(); drawResults(results); } },
        h('span', { html: art(BOX_ART[p.id]) }), h('strong', null, p.name), h('small', null, '~' + fmt.num(p.kg, 1) + ' kg'))));
      const withWeight = d.products.filter(p => p.weightKg > 0);
      const more = h('details', { class: 'fold' }, h('summary', null, 'Medidas, valor y mis productos'), h('div', { class: 'stack' },
        withWeight.length ? h('div', { class: 'form-grid two' },
          PP.field({ label: 'Enviar un producto mío', name: 'product', type: 'select', value: state.product, options: [['', 'Ninguno'], ...withWeight.map(p => [p.id, p.name])], onchange: e => { state.product = e.target.value; applyProduct(); drawForm(); drawResults(results); formBox.querySelector('details').open = true; } }),
          state.product ? PP.field({ label: 'Cantidad', name: 'qty', type: 'number', value: state.qty, min: 1, suffix: 'und', onchange: e => { state.qty = Math.max(1, Number(e.target.value) || 1); applyProduct(); drawForm(); drawResults(results); formBox.querySelector('details').open = true; } }) : h('div')) : null,
        h('div', { class: 'form-grid three' }, num('Largo', 'l', 'cm'), num('Ancho', 'w', 'cm'), num('Alto', 'hgt', 'cm')),
        h('div', { class: 'form-grid two' }, num('Valor de la mercancía', 'value', '$', { hint: 'Para el seguro' }), num('Distancia (si la conoces)', 'km', 'km'))));
      formBox.append(
        h('div', null, h('h3', { class: 'step-title' }, h('b', null, '1'), '¿De dónde a dónde?'), h('div', { class: 'route-fields' }, city('Sale de', 'origin'), swap, city('Llega a', 'dest'))),
        h('div', null, h('h3', { class: 'step-title mt-s' }, h('b', null, '2'), '¿Qué vas a enviar?'), boxes),
        h('div', { class: 'form-grid two' }, num('Peso total', 'weightKg', 'kg', { span: 'big' }), num('Cantidad de paquetes', 'pieces', '', { span: 'big', step: 1, min: 1 })),
        more);
    }
    function applyProduct() {
      const p = d.products.find(x => x.id === state.product); if (!p) return;
      Object.assign(state, { box: '', weightKg: +(p.weightKg * state.qty).toFixed(2), pieces: state.qty, l: p.l || 0, w: p.w || 0, hgt: p.h || 0 });
      if (p.price) state.value = p.price * state.qty;
    }
    drawForm();
    el.append(h('div', { class: 'grid g2', style: { alignItems: 'start' } }, h('section', { class: 'card' }, formBox), h('section', { class: 'card' }, mapBox, stats)), results);
    drawMap();
    drawResults(results);
  }

  function drawResults(box) {
    PP.clear(box);
    const q = quoteNow();
    if (!q || !(state.weightKg > 0)) { box.append(h('div', { class: 'mt' }, PP.card(null, null, PP.empty({ art: PPArt.envios, title: 'Escribe el peso', text: 'Con el peso te mostramos las opciones.' })))); return; }
    const valid = q.options.filter(o => o.ok), cheap = valid.find(o => o.cheapest);
    if (!cheap) { box.append(h('div', { class: 'callout warn mt' }, icon('alert'), h('span', null, 'Ninguna modalidad cubre este envío con estos datos.'))); return; }
    box.append(h('h3', { class: 'step-title mt' }, h('b', null, '3'), 'Elige cómo mandarlo'));
    const picks = [];
    [[cheap, 'Más barata', ''], [valid.find(o => o.fastest), 'Más rápida', 'fast'], [valid.find(o => o.balanced), 'Equilibrada', 'bal']].forEach(([o, label, cls]) => {
      if (!o) return; const had = picks.find(p => p.o === o);
      if (had) had.labels.push(label.toLowerCase()); else picks.push({ o, labels: [label], cls });
    });
    box.append(h('div', { class: 'winners' }, picks.map(({ o, labels, cls }, i) => h('article', { class: 'winner ' + cls + (i ? '' : ' top') },
      h('div', { class: 'winner-head' }, h('span', { class: 'w-ic' }, icon(o.icon, 'lg')), h('div', null, h('span', { class: 'flag' }, labels.join(' · ')), h('h4', null, o.name))),
      h('div', { class: 'big' }, fmt.cop(o.total)), PP.source({ name: o.custom ? 'Tarifa registrada' : 'Modelo de flete de Panorama', kind: 'estimado', date: PP.today() }),
      h('div', { class: 'meta' }, h('span', null, icon('clock', 'sm'), dias(o.days)), h('span', null, icon('scale', 'sm'), fmt.cop(o.perKg) + ' / kg')),
      h('button', { class: 'btn ' + (i ? 'ghost' : 'primary'), type: 'button', onclick: () => save(q, o) }, 'Elegir esta', icon('arrow', 'sm'))))));
    const usual = valid.find(o => o.id === usualMode());
    box.append(h('p', { class: 'small muted mt-s' }, 'Precios estimados para comparar. Confírmalos con la transportadora.' + (usual && usual !== cheap ? ` Con «${cheap.name}» ahorrarías ${fmt.cop(usual.total - cheap.total)} frente a lo que usas normalmente.` : '')));

    const ins = PP.geo.insights(q);
    box.append(h('div', { class: 'stack mt' },
      PP.fold('Preguntar el precio real a una transportadora', b => realQuotes(b, q), { icon: 'chat' }),
      PP.fold('Ver todas las opciones (' + q.options.length + ')', b => {
        b.append(h('div', { class: 'options' }, q.options.map(o => h('div', { class: 'opt' + (o.ok ? '' : ' na') },
          h('span', { class: 'opt-ic' }, icon(o.icon)),
          h('div', { style: { minWidth: 0 } }, h('h4', null, o.name, o.custom ? PP.badge('Tu tarifa', 'brand') : null), h('small', null, o.ok ? [dias(o.days), fmt.kg(o.chargeKg) + ' cobrables', o.note].filter(Boolean).join(' · ') : o.why)),
          h('div', { class: 'price' }, o.ok ? fmt.cop(o.total) : '—'),
          o.ok ? h('button', { class: 'btn sm ghost', type: 'button', onclick: () => save(q, o) }, 'Elegir') : h('span')))));
        b.append(h('div', { class: 'row mt' },
          PP.btn('Excel', () => exportQuote(q), 'ghost sm', 'sheet'), PP.btn('Word', () => wordQuote(q, ins), 'ghost sm', 'file'),
          PP.enabled().some(m => m.id === 'decisiones') ? PP.btn('Guardar como decisión', () => PP.decide({ title: `Enviar ${q.origin.name} → ${q.dest.name} por ${cheap.name}`, context: `${fmt.kg(q.realKg)}, ${q.pieces} paquetes, ${fmt.num(q.km)} km. ${valid.map(o => o.name + ' ' + fmt.cop(o.total)).join('; ')}`, chosen: cheap.name, expected: 'Costo estimado de ' + fmt.cop(cheap.total) + ' y entrega en ' + dias(cheap.days), source: 'Envíos' }), 'ghost sm', 'notebook') : null));
      }, { icon: 'layers' }),
      PP.fold('Consejos para pagar menos', b => {
        const vol = q.volKgPaq;
        b.append(h('div', { class: 'insights' }, ins.map(i => h('div', { class: 'insight' }, h('span', { class: 'bubble ' + i.tone }, icon(i.icon)), h('div', null, h('strong', null, i.title), h('p', null, i.text))))),
          h('p', { class: 'small muted mt' }, 'El modelo de flete usa el mayor entre el peso real y el peso por volumen (largo × ancho × alto ÷ ' + fmt.num(1e6 / PP.geo.rates().paq.factor) + ').'),
          h('div', { class: 'weigh mt-s' }, h('div', { class: q.realKg >= vol ? 'on' : '' }, h('small', null, 'Peso real'), h('strong', null, fmt.kg(q.realKg))), h('div', { class: vol > q.realKg ? 'on' : '' }, h('small', null, 'Por volumen'), h('strong', null, fmt.kg(vol))), h('div', null, h('small', null, 'Peso estimado de cobro'), h('strong', null, fmt.kg(Math.max(q.realKg, vol))))));
      }, { icon: 'bulb' })));
  }

  /* Cotizaciones reales: se abre el sitio oficial y se anota el precio para compararlo. */
  const initials = n => PP.initials(n.replace(/[^\p{L}\p{N} ]/gu, ' '));
  const carrierHead = c => h('div', { class: 'row', style: { flexWrap: 'nowrap' } }, h('span', { class: 'co-av', style: { background: c.color } }, initials(c.name)), h('div', null, h('h4', null, c.name), h('small', { class: 'muted' }, c.kind)));
  const siteLink = c => h('a', { class: 'btn sm ghost', href: c.url, target: '_blank', rel: 'noopener noreferrer' }, icon('link', 'sm'), c.quote ? 'Cotizar en su web' : 'Ir a su web');

  function realQuotes(box, q) {
    const d = PP.db(), route = q.origin.id + '>' + q.dest.id;
    const list = h('div');
    const drawList = () => {
      PP.clear(list);
      const rows = d.liveQuotes.filter(x => x.route === route).sort((a, b) => a.price - b.price);
      if (!rows.length) return;
      list.append(h('div', { class: 'mt' }, h('h4', null, 'Precios que anotaste para ' + q.origin.name + ' → ' + q.dest.name), PP.table([
        { label: 'Transportadora', render: x => h('strong', null, x.carrier) }, { label: 'Peso', render: x => fmt.kg(x.kg) }, { label: 'Fecha', render: x => fmt.date(x.date) },
        { label: 'Precio', cls: 'r', render: x => h('div', null, fmt.cop(x.price), PP.source({ name: 'Precio anotado', kind: 'tuyo', date: x.date })) },
        { label: '', cls: 'acts', render: x => h('button', { class: 'btn icon sm ghost', type: 'button', 'aria-label': 'Eliminar', onclick: () => { PP.remove('liveQuotes', x.id); drawList(); } }, icon('trash', 'sm')) }
      ], rows, { rowClass: x => (x === rows[0] && rows.length > 1 ? 'win' : '') })));
    };
    box.append(h('p', { class: 'small muted' }, `Abre el sitio oficial, cotiza ${fmt.kg(q.realKg)} de ${q.origin.name} a ${q.dest.name} y anota aquí el precio para compararlos.`),
      h('div', { class: 'carriers mt-s' }, PP.web.CARRIERS.filter(c => !c.air || (q.origin.air && q.dest.air)).map(c => {
        const input = h('input', { class: 'input', type: 'number', min: 0, inputmode: 'numeric', 'aria-label': 'Precio de ' + c.name });
        return h('div', { class: 'carrier' }, carrierHead(c), siteLink(c), h('div', { class: 'row', style: { flexWrap: 'nowrap', gap: '6px' } }, input,
          h('button', { class: 'btn icon soft', type: 'button', 'aria-label': 'Guardar precio de ' + c.name, onclick: () => { const price = Number(input.value); if (!(price > 0)) return PP.toast('Escribe el precio', 'bad'); PP.upsert('liveQuotes', { route, carrier: c.name, price, kg: q.realKg, date: PP.today() }); input.value = ''; drawList(); PP.toast('Precio guardado'); } }, icon('check'))));
      })), list);
    drawList();
  }

  function save(q, o) {
    const valid = q.options.filter(x => x.ok), usual = valid.find(x => x.id === usualMode());
    const ref = usual || valid.reduce((a, b) => (b.total > a.total ? b : a));
    PP.upsert('shipments', { date: PP.today(), origin: q.origin.id, dest: q.dest.id, km: q.km, kg: q.realKg, m3: q.volM3, pieces: q.pieces, option: o.name, mode: o.id, total: Math.round(o.total), days: o.days, saving: Math.max(0, Math.round(ref.total - o.total)), ref: ref.name });
    PP.toast('Guardado en «Mis envíos»');
  }
  function exportQuote(q) {
    PP.exp.xlsx('cotizacion-envio-' + PP.exp.slug(q.origin.name + '-' + q.dest.name), [{
      name: 'Cotización', title: 'Cotización de envío · ' + q.origin.name + ' → ' + q.dest.name,
      subtitle: `${PP.co().name} · ${fmt.date(PP.today())} · ${fmt.num(q.km)} km · ${fmt.kg(q.realKg)} reales · ${fmt.num(q.volM3, 3)} m³ · Precios estimados`,
      columns: [{ label: 'Modalidad', key: 'name', width: 30 }, { label: 'Disponible', key: o => (o.ok ? 'Sí' : 'No: ' + o.why), width: 26 }, { label: 'Kg cobrables', key: 'chargeKg', type: 'number' }, { label: 'Flete', key: 'freight', type: 'money' }, { label: 'Seguro', key: 'insurance', type: 'money' }, { label: 'Total', key: 'total', type: 'money' }, { label: 'Días', key: 'days', type: 'number' }, { label: 'CO₂e estimado (kg)', key: 'co2', type: 'number' }],
      rows: q.options
    }]);
    PP.toast('Excel generado');
  }
  function wordQuote(q, ins) {
    const rows = q.options.filter(o => o.ok).map(o => `<tr><td>${PP.esc(o.name)}</td><td class="r">${fmt.kg(o.chargeKg)}</td><td class="r">${o.days}</td><td class="r"><b>${fmt.cop(o.total)}</b></td></tr>`).join('');
    PP.exp.doc('cotizacion-envio', 'Cotización de envío', `<h2>${PP.esc(q.origin.name)} → ${PP.esc(q.dest.name)}</h2>
      <table class="kpi"><tr><td>Distancia<br><b>${fmt.num(q.km)} km</b></td><td>Peso real<br><b>${fmt.kg(q.realKg)}</b></td><td>Volumen<br><b>${fmt.num(q.volM3, 3)} m³</b></td><td>Paquetes<br><b>${q.pieces}</b></td></tr></table>
      <h2>Alternativas</h2><table><tr><th>Modalidad</th><th class="r">Kg cobrables</th><th class="r">Días</th><th class="r">Total</th></tr>${rows}</table>
      <h2>Recomendaciones</h2>${ins.map(i => `<h3>${PP.esc(i.title)}</h3><p>${PP.esc(i.text)}</p>`).join('')}
      <p class="note">Precios estimados con las tarifas configuradas en Panorama. Confirmar con la transportadora.</p>`);
  }

  /* ---------- Transportadoras ---------- */
  function carriers(el) {
    el.append(h('h3', { class: 'step-title' }, 'Transportadoras nacionales'), h('div', { class: 'carriers' }, PP.web.CARRIERS.map(c => h('div', { class: 'carrier' }, carrierHead(c), siteLink(c)))));
    el.append(h('div', { class: 'section-title' }, h('h2', null, 'Empresas de transporte cerca de ti')));
    const box = h('div'); el.append(box);
    PP.companySearch(box, { key: 'transporte', term: 'transportes', chips: ['transportes', 'carga', 'mensajería', 'logística', 'mudanzas'], category: 'Transporte' });
  }

  /* ---------- Mis envíos ---------- */
  function mine(el) {
    const s = PP.db().shipments;
    if (s.length) el.append(PP.source({ name: 'Simulaciones de envío guardadas', kind: 'estimado' }));
    if (!s.length) el.append(PP.card(null, null, PP.empty({ art: PPArt.envios, title: 'Aún no has guardado envíos', text: 'Cuando toques «Elegir esta», quedará aquí con lo que ahorraste.', action: PP.btn('Cotizar un envío', () => { tab = 'calc'; PP.render(); }, 'primary', 'truck') })));
    else {
      el.append(h('div', { class: 'grid g3' },
        PP.kpi({ label: 'Ahorro estimado', value: fmt.cop(PP.sum(s, x => x.saving)), icon: 'leaf', sub: 'Frente a tu forma habitual' }),
        PP.kpi({ label: 'Fletes estimados', value: fmt.copShort(PP.sum(s, x => x.total)), icon: 'truck', sub: s.length + ' envíos' }),
        PP.kpi({ label: 'Costo por kilo', value: fmt.cop(PP.sum(s, x => x.total) / PP.sum(s, x => x.kg)), icon: 'scale', sub: 'Promedio' })));
      el.append(h('div', { class: 'mt' }, PP.card('Envíos guardados', null, PP.table([
        { label: 'Fecha', render: x => fmt.date(x.date) }, { label: 'Ruta', render: x => h('strong', null, PP.geo.byId(x.origin).name + ' → ' + PP.geo.byId(x.dest).name) },
        { label: 'Peso', cls: 'r', render: x => fmt.kg(x.kg) }, { label: 'Opción', key: 'option' }, { label: 'Total', cls: 'r', render: x => fmt.cop(x.total) },
        { label: 'Ahorro', cls: 'r', render: x => (x.saving ? h('span', { style: { color: 'var(--good)', fontWeight: 800 } }, fmt.cop(x.saving)) : '—') },
        { label: '', cls: 'acts', render: x => h('button', { class: 'btn icon sm ghost', type: 'button', 'aria-label': 'Eliminar', onclick: () => { PP.remove('shipments', x.id); PP.render(); } }, icon('trash')) }
      ], s), PP.exp.menu(() => ({ file: 'historial-envios', name: 'Envíos', title: 'Historial de envíos · costos y ahorros estimados', columns: [{ label: 'Fecha', key: 'date' }, { label: 'Origen', key: x => PP.geo.byId(x.origin).name }, { label: 'Destino', key: x => PP.geo.byId(x.dest).name }, { label: 'Km', key: 'km', type: 'number' }, { label: 'Kg', key: 'kg', type: 'number' }, { label: 'Opción', key: 'option', width: 28 }, { label: 'Días', key: 'days', type: 'number' }, { label: 'Total', key: 'total', type: 'money' }, { label: 'Ahorro', key: 'saving', type: 'money' }], rows: s, totals: ['total', 'saving'] })))));
    }
    el.append(h('div', { class: 'mt' }, PP.fold('Mis tarifas con transportadores (' + PP.db().carrierRates.length + ')', rates, { icon: 'handshake' })));
  }

  function rates(el) {
    const list = PP.db().carrierRates;
    const edit = (r = {}) => {
      const f = h('form', { class: 'form-grid two' },
        PP.field({ label: 'Transportador o servicio', name: 'name', value: r.name, span: 'span-2', required: true }),
        PP.field({ label: 'Cómo cobra', name: 'mode', type: 'select', value: r.mode || 'kg', options: [['kg', 'Por kilo'], ['km', 'Por kilómetro'], ['fijo', 'Valor fijo por envío']] }),
        PP.field({ label: 'Días de entrega', name: 'days', type: 'number', value: r.days ?? 2, min: 0 }),
        PP.field({ label: 'Valor por kg', name: 'perKg', type: 'number', value: r.perKg, prefix: '$' }),
        PP.field({ label: 'Valor por km', name: 'perKm', type: 'number', value: r.perKm, prefix: '$' }),
        PP.field({ label: 'Valor fijo', name: 'fixed', type: 'number', value: r.fixed, prefix: '$' }),
        PP.field({ label: 'Cobro mínimo', name: 'min', type: 'number', value: r.min, prefix: '$' }),
        PP.field({ label: 'Factor volumétrico', name: 'factor', type: 'number', value: r.factor ?? 400, suffix: 'kg/m³', hint: '400 carga · 200 paquetería · 0 sin volumen' }),
        PP.field({ label: 'Seguro', name: 'seguro', type: 'number', value: r.seguro ?? 0.5, suffix: '%' }));
      PP.modal({ title: r.id ? 'Editar tarifa' : 'Nueva tarifa', body: f, actions: [{ label: 'Cancelar', kind: 'ghost' }, { label: 'Guardar', kind: 'primary', onClick: () => {
        const v = PP.read(f); if (!v.name) { PP.toast('Escribe un nombre', 'bad'); return false; }
        Object.keys(v).forEach(k => { if (Number.isNaN(v[k])) v[k] = 0; });
        PP.upsert('carrierRates', { ...r, ...v, cities: r.cities || [] }); PP.render(); } }] });
    };
    el.append(h('p', { class: 'small muted' }, 'Anota lo que te cobra tu transportador y aparecerá en cada cotización.'), h('div', { class: 'row mt-s' }, PP.btn('Nueva tarifa', () => edit(), 'primary sm', 'plus')));
    if (list.length) el.append(h('div', { class: 'mt-s' }, PP.table([
      { label: 'Nombre', render: r => h('strong', null, r.name) }, { label: 'Cobro', render: r => ({ kg: fmt.cop(r.perKg) + '/kg', km: fmt.cop(r.perKm) + '/km', fijo: fmt.cop(r.fixed) + ' fijo' }[r.mode]) },
      { label: 'Mínimo', cls: 'r', render: r => fmt.cop(r.min) }, { label: 'Días', cls: 'r', key: 'days' },
      { label: '', cls: 'acts', render: r => h('span', null, h('button', { class: 'btn icon sm ghost', type: 'button', 'aria-label': 'Editar', onclick: () => edit(r) }, icon('edit')), h('button', { class: 'btn icon sm ghost', type: 'button', 'aria-label': 'Eliminar', onclick: async () => { if (await PP.confirm('¿Eliminar la tarifa ' + r.name + '?', { danger: true, ok: 'Eliminar' })) { PP.remove('carrierRates', r.id); PP.render(); } } }, icon('trash'))) }
    ], list)));
  }

  PP.register({
    id: 'envios', title: 'Envíos', icon: 'truck', group: 'operacion', order: 1, desc: 'Cotiza y compara transporte en Colombia', live: [],
    render(el) {
      init();
      el.append(PP.hero({ title: 'Enviar', text: 'Compara precios y tiempos para mandar tu mercancía.', art: PPArt.envios }));
      const tabs = h('div', { class: 'tabs', role: 'tablist' }), body = h('div');
      [['calc', 'Cotizar', 'truck'], ['carriers', 'Transportadoras', 'building'], ['mine', 'Mis envíos', 'chart']].forEach(([id, l, ic]) => tabs.append(h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === id), onclick: () => { tab = id; PP.render(); } }, icon(ic, 'sm'), l)));
      el.append(tabs, body);
      ({ calc: calculator, carriers, mine })[tab](body);
    }
  });
})();
