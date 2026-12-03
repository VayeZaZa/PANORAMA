/* Panorama · Envíos: 1) ruta, 2) qué envías, 3) elige. Mapa y distancia reales; precios estimados + cotizaciones reales. */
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
    const ruta = PP.db().prefs?.rutaEnvio || c.perfil?.rutas?.[0] || {};
    const origen = [ruta.origen, c.city, 'bogota'].find(id => PP.geo.byId(id));
    state = { companyId: c.id, origin: origen, dest: PP.geo.byId(ruta.destino) ? ruta.destino : '', cargo: '', box: start, weightKg: { carga: 350, camion: 6000 }[c.shipping] || p.kg, pieces: 1, l: p.l, w: p.w, hgt: p.hgt, value: 500000, km: NaN, product: '', qty: 1 };
    routeInfo = null; routeKey = '';
  }
  const kmUsed = () => (state.km > 0 ? state.km : routeInfo && routeInfo.km ? routeInfo.km : NaN);
  const quoteNow = () => PP.geo.byId(state.dest) && PP.geo.byId(state.origin) && PP.geo.quote({ ...state, km: kmUsed() });

  /* ---------- Calculadora ---------- */
  function calculator(el) {
    const d = PP.db();
    const results = h('div'), mapBox = h('div'), stats = h('div', { class: 'route-stats' }), formBox = h('div', { class: 'stack' });
    let t; const update = () => { clearTimeout(t); t = setTimeout(() => drawResults(results), 120); };
    const num = (label, key, suffix, extra = {}) => PP.field({ label, name: key, type: 'number', value: Number.isFinite(state[key]) ? state[key] : '', suffix, min: 0, oninput: e => { state[key] = e.target.value === '' ? NaN : Number(e.target.value); if (key !== 'value' && key !== 'km') { state.box = ''; PP.$$('.boxpick', formBox).forEach(b => b.setAttribute('aria-pressed', 'false')); } update(); }, ...extra });

    function drawMap() {
      const o = PP.geo.byId(state.origin), dest = PP.geo.byId(state.dest);
      if (!o || !dest) {
        routeKey = ''; routeInfo = null;
        mapBox.replaceChildren(h('div', { class: 'callout' }, icon('truck'), 'Elige el destino para ver el recorrido en el mapa.'));
        stats.replaceChildren();
        return;
      }
      const key = state.companyId + ':' + o.id + '>' + dest.id;
      const paint = () => {
        if (!mapBox.isConnected) return;
        PP.map(mapBox, { from: o, to: dest, coords: routeInfo && routeInfo.coords, height: 330 });
        PP.clear(stats);
        const real = routeInfo && routeInfo.km;
        stats.append(...[
          h('div', null, h('b', null, fmt.num(real ? routeInfo.km : PP.geo.roadKm(o, dest)) + ' km'), h('small', null, real ? 'por carretera (OpenStreetMap)' : routeInfo && routeInfo.none ? 'sin carretera · estimado' : 'estimado en línea recta + desvío típico')),
          real ? h('div', null, h('b', null, fmt.num(routeInfo.hours, 1) + ' h'), h('small', null, 'manejando, sin paradas')) : null,
          PP.source({ name: real ? 'Rutas de OpenStreetMap' : 'Modelo de distancia de Panorama', kind: 'estimado', url: routeInfo?.sourceUrl, date: real ? PP.stamp(routeInfo.checkedAt) || 'consulta sin fecha' : '' })].filter(Boolean));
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
      const city = (label, key) => PP.field({ label, name: key, type: 'select', value: state[key], options: key === 'dest' ? [['', 'Elige el destino'], ...cities] : cities, span: 'big', onchange: e => { state[key] = e.target.value; state.km = NaN; drawMap(); drawResults(results); } });
      const swap = h('button', { class: 'btn icon ghost', type: 'button', 'aria-label': 'Intercambiar origen y destino', onclick: () => { if (!state.dest) return; state.km = NaN; [state.origin, state.dest] = [state.dest, state.origin]; drawForm(); drawMap(); drawResults(results); } }, icon('swap'));
      const boxes = h('div', { class: 'boxes', role: 'group', 'aria-label': 'Tamaño' }, PRESETS.map(p => h('button', { type: 'button', class: 'boxpick', 'aria-pressed': String(state.box === p.id), onclick: () => { Object.assign(state, { box: p.id, weightKg: p.kg * (state.pieces || 1), l: p.l, w: p.w, hgt: p.hgt, product: '' }); drawForm(); drawResults(results); } },
        h('span', { html: art(BOX_ART[p.id]) }), h('strong', null, p.name), h('small', null, '~' + fmt.num(p.kg, 1) + ' kg'))));
      const withWeight = d.products.filter(p => p.weightKg > 0);
      const catalogo = withWeight.length ? h('div', { class: 'form-grid two' },
          PP.field({ label: 'Enviar un producto mío', name: 'product', type: 'select', value: state.product, options: [['', 'Ninguno'], ...withWeight.map(p => [p.id, p.name])], onchange: e => { state.product = e.target.value; applyProduct(); drawForm(); drawResults(results);  } }),
          state.product ? PP.field({ label: 'Cantidad', name: 'qty', type: 'number', value: state.qty, min: 1, suffix: 'und', onchange: e => { state.qty = Math.max(1, Number(e.target.value) || 1); applyProduct(); drawForm(); drawResults(results); formBox.querySelector('details').open = true; } }) : h('div')) : null;
      const more = h('details', { class: 'fold' }, h('summary', null, 'Medidas y valor declarado'), h('div', { class: 'stack' },
        h('div', { class: 'form-grid three' }, num('Largo', 'l', 'cm'), num('Ancho', 'w', 'cm'), num('Alto', 'hgt', 'cm')),
        h('div', { class: 'form-grid two' }, num('Valor de la mercancía', 'value', '$', { hint: 'Para el seguro' }), num('Distancia (si la conoces)', 'km', 'km'))));
      formBox.append(
        h('div', null, h('h3', { class: 'step-title' }, h('b', null, '1'), '¿De dónde a dónde?'), h('div', { class: 'route-fields' }, city('Sale de', 'origin'), swap, city('Llega a', 'dest')), PP.btn('Guardar como ruta habitual', () => { if (!state.dest || state.origin === state.dest) return PP.toast('Elige dos ciudades distintas.', 'bad'); (d.prefs ||= {}).rutaEnvio = { origen: state.origin, destino: state.dest }; PP.save(); PP.toast('Ruta guardada para ' + PP.co().name); }, 'ghost sm')),
        h('div', null, h('h3', { class: 'step-title mt-s' }, h('b', null, '2'), '¿Qué va a enviar ' + PP.co().name + '?'), catalogo, PP.field({ label: 'Descripción de la carga', value: state.cargo, name: 'cargo', placeholder: ({ cacao: 'Ej. sacos de cacao seco', cafe: 'Ej. café empacado', agro: 'Ej. sacos de la cosecha', tecnologia: 'Ej. portátiles para un cliente', manufactura: 'Ej. cajas de cartón', alimentos: 'Ej. productos empacados', construccion: 'Ej. materiales para la obra', servicios: 'Ej. documentos para un cliente', logistica: 'Ej. carga consolidada' })[PP.co().sector] || 'Ej. pedido de un cliente', oninput: e => { state.cargo = e.target.value; } }), boxes),
        h('div', { class: 'form-grid two' }, num('Peso total', 'weightKg', 'kg', { span: 'big' }), num('Cantidad de paquetes', 'pieces', '', { span: 'big', step: 1, min: 1 })),
        more);
    }
    function applyProduct() {
      const p = d.products.find(x => x.id === state.product); if (!p) return;
      Object.assign(state, { box: '', cargo: p.name, weightKg: +(p.weightKg * state.qty).toFixed(2), pieces: state.qty, l: p.l || 0, w: p.w || 0, hgt: p.h || 0 });
      if (p.price) state.value = p.price * state.qty;
    }
    drawForm();
    el.append(h('div', { class: 'grid g2', style: { alignItems: 'start' } }, h('section', { class: 'card' }, formBox), h('section', { class: 'card' }, mapBox, stats)), results);
    drawMap();
    drawResults(results);
  }

  /* Precios reales que el usuario anotó para esta ruta y un peso parecido (±30 %, últimos 60 días). */
  function realOptions(q) {
    const route = q.origin.id + '>' + q.dest.id, since = PP.addDays(PP.today(), -60);
    const best = {};
    PP.db().liveQuotes.filter(x => x.route === route && x.date >= since && x.kg > 0 && Math.abs(x.kg - q.realKg) / q.realKg <= 0.3).forEach(x => {
      const total = x.price * (q.realKg / x.kg) ** 0.6; // ajuste suave si el peso no es idéntico
      if (!best[x.carrier] || total < best[x.carrier].total) best[x.carrier] = { id: 'real:' + x.carrier, name: x.carrier, carrier: x.carrier, total: Math.round(x.kg === q.realKg ? x.price : total), days: Number.isFinite(x.days) ? x.days : null, perKg: x.price / x.kg, real: true, quoteDate: x.date, ok: true, icon: 'handshake', exact: x.kg === q.realKg };
    });
    return Object.values(best);
  }

  function drawResults(box) {
    PP.clear(box);
    const q = quoteNow();
    if (!q && !state.dest) return;
    if (!q || !(state.weightKg > 0)) { box.append(h('div', { class: 'mt' }, PP.card(null, null, PP.empty({ art: PPArt.envios, title: 'Escribe el peso', text: 'Con el peso te mostramos las opciones.' })))); return; }
    if (q.origin.id === q.dest.id) { box.append(h('div', { class: 'callout warn mt' }, icon('alert'), h('span', null, 'El origen y el destino son la misma ciudad. Elige otra ciudad de destino.'))); return; }
    const valid = q.options.filter(o => o.ok), real = realOptions(q);
    if (!valid.length && !real.length) { box.append(h('div', { class: 'callout warn mt' }, icon('alert'), h('span', null, 'Ninguna modalidad cubre este envío con estos datos.'))); return; }
    const all = [...valid, ...real].sort((a, b) => a.total - b.total);
    const cheap = all[0], fast = valid.find(o => o.fastest), bal = valid.find(o => o.balanced);
    box.append(h('h3', { class: 'step-title mt' }, h('b', null, '3'), 'Elige cómo mandarlo'));
    const picks = [];
    [[cheap, 'Más barata', ''], [fast, 'Más rápida', 'fast'], [bal, 'Equilibrada', 'bal']].forEach(([o, label, cls]) => {
      if (!o) return; const had = picks.find(p => p.o === o);
      if (had) had.labels.push(label.toLowerCase()); else picks.push({ o, labels: [label], cls });
    });
    const srcOf = o => o.real ? PP.source({ name: 'Precio que anotaste' + (o.exact ? '' : ' (ajustado al peso)'), kind: 'tuyo', date: fmt.date(o.quoteDate) }) : PP.source({ name: o.custom ? 'Tu tarifa registrada' : 'Modelo de flete de Panorama', kind: 'estimado' });
    if (!picks.some(p => p.o.id === state.pick)) state.pick = picks[0].o.id;
    const winners = h('div', { class: 'winners', role: 'radiogroup', 'aria-label': 'Opciones de envío' });
    const mark = () => PP.$$('.winner', winners).forEach(card => {
      const on = card.dataset.id === state.pick;
      card.classList.toggle('top', on); card.setAttribute('aria-checked', String(on));
      const b = card.querySelector('.winner-go'); b.classList.toggle('primary', on); b.classList.toggle('ghost', !on);
    });
    const selectCard = id => { state.pick = id; mark(); };
    box.append(winners);
    winners.append(...picks.map(({ o, labels, cls }) => h('article', { class: 'winner ' + cls, 'data-id': o.id, role: 'radio', tabindex: 0, style: { cursor: 'pointer' },
        onclick: e => { if (!e.target.closest('button, summary, a')) selectCard(o.id); },
        onkeydown: e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); selectCard(o.id); } } },
      h('div', { class: 'winner-head' }, h('span', { class: 'w-ic' }, icon(o.icon, 'lg')), h('div', null, h('span', { class: 'flag' }, labels.join(' · ')), h('h4', null, o.name, o.real ? ' ' : null, o.real ? PP.badge('Precio real', 'good') : null))),
      h('div', { class: 'big' }, fmt.cop(o.total)), srcOf(o),
      h('div', { class: 'meta' }, h('span', null, icon('clock', 'sm'), o.days != null ? dias(o.days) : 'Días sin anotar'), h('span', null, icon('scale', 'sm'), fmt.cop(o.total / q.realKg) + ' / kg')),
      h('button', { class: 'btn ghost winner-go', type: 'button', onclick: () => { selectCard(o.id); choose(q, o, all); } }, 'Elegir esta', icon('arrow', 'sm')))));
    mark();
    const usual = valid.find(o => o.id === usualMode());
    box.append(h('p', { class: 'small muted mt-s' }, real.length ? 'Incluye ' + real.length + ' precio(s) real(es) que anotaste para esta ruta. ' : 'Son precios estimados para comparar: pide el precio real abajo y anótalo, así la próxima vez aparece aquí. ',
      usual && usual !== cheap && usual.total > cheap.total ? `Con «${cheap.name}» ahorrarías ${fmt.cop(usual.total - cheap.total)} frente a lo que usas normalmente (${usual.name}).` : ''));

    const ins = PP.geo.insights(q);
    box.append(h('div', { class: 'stack mt' },
      PP.fold('Pedir el precio real a una transportadora y anotarlo', b => realQuotes(b, q), { icon: 'chat', open: !real.length && !!PP.db().liveQuotes.length }),
      PP.fold('Elegir otra opción (' + all.length + ' disponibles)', b => {
        b.append(h('div', { class: 'options' }, [...all, ...q.options.filter(o => !o.ok)].map(o => h('div', { class: 'opt' + (o.ok ? '' : ' na') },
          h('span', { class: 'opt-ic' }, icon(o.icon)),
          h('div', { style: { minWidth: 0 } }, h('h4', null, o.name, o.custom ? PP.badge('Tu tarifa', 'brand') : null, o.real ? PP.badge('Precio real', 'good') : null),
            h('small', null, !o.ok ? o.why : o.real ? ['Anotado el ' + fmt.date(o.quoteDate), o.days != null ? dias(o.days) : ''].filter(Boolean).join(' · ') : [dias(o.days), fmt.kg(o.chargeKg) + ' cobrables', o.note].filter(Boolean).join(' · '))),
          h('div', { class: 'price' }, o.ok ? fmt.cop(o.total) : '—', o.ok ? h('small', null, o.real ? 'Cotización registrada' : o.custom ? 'Tu tarifa registrada' : 'Estimado') : null),
          o.ok ? h('button', { class: 'btn sm ghost', type: 'button', onclick: () => choose(q, o, all) }, 'Elegir') : h('span')))));
        b.append(h('div', { class: 'row mt' }, PP.btn('Excel', () => exportQuote(q), 'ghost sm', 'sheet'), PP.btn('Word', () => wordQuote(q, ins), 'ghost sm', 'file')));
      }, { icon: 'layers', open: true }),
      PP.fold('Consejos para pagar menos', b => {
        const vol = q.volKgPaq;
        b.append(h('div', { class: 'insights' }, ins.map(i => h('div', { class: 'insight' }, h('span', { class: 'bubble ' + i.tone }, icon(i.icon)), h('div', null, h('strong', null, i.title), h('p', null, i.text))))),
          h('p', { class: 'small muted mt' }, 'El modelo de flete usa el mayor entre el peso real y el peso por volumen (largo × ancho × alto ÷ ' + fmt.num(1e6 / PP.geo.rates().paq.factor) + ').'),
          h('div', { class: 'weigh mt-s' }, h('div', { class: q.realKg >= vol ? 'on' : '' }, h('small', null, 'Peso real'), h('strong', null, fmt.kg(q.realKg))), h('div', { class: vol > q.realKg ? 'on' : '' }, h('small', null, 'Por volumen'), h('strong', null, fmt.kg(vol))), h('div', null, h('small', null, 'Peso estimado de cobro'), h('strong', null, fmt.kg(Math.max(q.realKg, vol))))));
      }, { icon: 'bulb' })));
  }

  /* Cotizaciones reales: se abre el sitio oficial y se anota el precio (y los días) para compararlo. */
  const initials = n => PP.initials(n.replace(/[^\p{L}\p{N} ]/gu, ' '));
  const carrierHead = c => h('div', { class: 'row', style: { flexWrap: 'nowrap' } }, h('span', { class: 'co-av', style: { background: c.color } }, initials(c.name)), h('div', null, h('h4', null, c.name), h('small', { class: 'muted' }, c.kind)));
  const siteLink = c => h('a', { class: 'btn sm ghost', href: c.url, target: '_blank', rel: 'noopener noreferrer' }, icon('link', 'sm'), c.quote ? 'Cotizar en su web' : 'Ir a su web');
  const carriersFor = q => PP.web.CARRIERS.filter(c => !c.air || (q.origin.air && q.dest.air));

  function realQuotes(box, q) {
    const d = PP.db(), route = q.origin.id + '>' + q.dest.id;
    const list = h('div');
    const drawList = () => {
      PP.clear(list);
      const rows = d.liveQuotes.filter(x => x.route === route).sort((a, b) => a.price / a.kg - b.price / b.kg);
      if (!rows.length) return;
      list.append(h('div', { class: 'mt' }, h('h4', null, 'Precios que anotaste para ' + q.origin.name + ' → ' + q.dest.name), PP.table([
        { label: 'Transportadora', render: x => h('strong', null, x.carrier) }, { label: 'Peso', cls: 'r', render: x => fmt.kg(x.kg) }, { label: 'Fecha', render: x => fmt.date(x.date) },
        { label: 'Precio', cls: 'r', render: x => h('strong', null, fmt.cop(x.price)) }, { label: 'Por kg', cls: 'r', render: x => fmt.cop(x.price / x.kg) },
        { label: '', cls: 'acts', render: x => h('button', { class: 'btn icon sm ghost', type: 'button', 'aria-label': 'Eliminar', onclick: () => { PP.remove('liveQuotes', x.id); PP.render(); } }, icon('trash', 'sm')) }
      ], rows, { rowClass: x => (x === rows[0] && rows.length > 1 ? 'win' : '') })));
    };
    box.append(h('p', { class: 'small muted' }, `1) Abre la web de la transportadora y cotiza ${fmt.kg(q.realKg)} de ${q.origin.name} a ${q.dest.name}. 2) Escribe aquí el precio que te dieron. 3) Aparecerá arriba junto a los estimados.`),
      h('div', { class: 'rq mt-s' }, carriersFor(q).map(c => {
        const price = h('input', { class: 'input', type: 'number', min: 0, inputmode: 'numeric', placeholder: 'Precio $', 'aria-label': 'Precio de ' + c.name });
        const saveIt = () => {
          const v = Number(price.value); if (!(v > 0)) return PP.toast('Escribe el precio que te dio ' + c.name, 'bad');
          PP.upsert('liveQuotes', { route, carrier: c.name, price: v, kg: q.realKg, days: null, date: PP.today() });
          PP.toast('Precio de ' + c.name + ' guardado'); PP.render();
        };
        price.addEventListener('keydown', e => { if (e.key === 'Enter') saveIt(); });
        return h('div', { class: 'rq-card' }, carrierHead(c), siteLink(c),
          h('div', { class: 'rq-in' }, price, h('button', { class: 'btn icon soft', type: 'button', 'aria-label': 'Anotar precio de ' + c.name, title: 'Anotar', onclick: saveIt }, icon('check', 'sm'))));
      })), list);
    drawList();
  }

  /** Confirmar el envío elegido: quién lo lleva, cuándo sale y si se sigue como decisión. */
  function choose(q, o, all) {
    const valid = q.options.filter(x => x.ok), usual = valid.find(x => x.id === usualMode());
    const names = [...new Set([...(o.real ? [o.carrier] : []), ...PP.db().carrierRates.map(r => r.name), ...carriersFor(q).map(c => c.name)])];
    const decOn = PP.enabled().some(m => m.id === 'decisiones');
    const f = h('form', { class: 'form-grid two', onsubmit: e => e.preventDefault() },
      h('div', { class: 'span-all callout' }, icon(o.icon), h('span', null, h('strong', null, `${o.name} · ${fmt.cop(o.total)}`), ` · ${q.origin.name} → ${q.dest.name} · ${fmt.kg(q.realKg)}` + (o.days != null ? ' · ' + dias(o.days) : ''))),
      PP.field({ label: '¿Con qué transportadora?', name: 'carrier', type: 'select', value: o.real ? o.carrier : o.custom ? o.name : '', options: [['', 'Aún no sé'], ...names.map(n => [n, n])] }),
      PP.field({ label: 'Fecha de despacho', name: 'shipDate', type: 'date', value: PP.today() }),
      PP.field({ label: 'Número de guía (opcional)', name: 'guide', value: '' }),
      PP.field({ label: 'Días de entrega', name: 'days', type: 'number', value: o.days ?? 2, min: 0 }),
      decOn ? h('label', { class: 'span-all row small' }, h('input', { type: 'checkbox', name: 'asDecision', checked: true }), 'Seguirlo también en Decisiones (cuando registres la entrega se compara el costo real con el esperado)') : null);
    PP.modal({ title: 'Confirmar envío', body: f, actions: [{ label: 'Cancelar', kind: 'ghost' }, { label: 'Guardar envío', kind: 'primary', icon: 'check', onClick: () => {
      const v = PP.read(f), days = Number.isFinite(v.days) ? v.days : o.days ?? 2;
      const ship = PP.upsert('shipments', { date: PP.today(), shipDate: v.shipDate || PP.today(), eta: PP.addDays(v.shipDate || PP.today(), days), status: 'programado',
        cargo: state.cargo.trim(), productId: state.product || null, origin: q.origin.id, dest: q.dest.id, km: q.km, kg: q.realKg, m3: q.volM3, pieces: q.pieces, option: o.name, mode: o.real ? 'real' : o.id, carrier: v.carrier, guide: v.guide,
        total: Math.round(o.total), days, saving: usual && !o.real && usual.total > o.total ? Math.round(usual.total - o.total) : 0, ref: usual ? usual.name : '' });
      if (decOn && v.asDecision) {
        const dec = PP.upsert('decisions', { status: 'en curso', source: 'Envíos', title: `Cómo enviar ${fmt.kg(q.realKg)} de ${q.origin.name} a ${q.dest.name}`,
          options: [...all.slice(0, 5), ...(all.slice(0, 5).includes(o) ? [] : [o])].map(x => ({ name: x.name + (x.real ? ' (precio real)' : ''), value: Math.round(x.total) })), optUnit: 'COP', chosen: o.name + (o.real ? ' (precio real)' : ''),
          context: v.carrier ? 'Con ' + v.carrier + '.' : '', date: PP.today(), review: ship.eta, owner: '',
          metric: { label: 'Costo del envío', unit: 'COP', better: 'lower', expected: Math.round(o.total) }, expected: 'Costo del envío: ' + fmt.cop(o.total) + ' o menos', shipmentId: ship.id });
        ship.decisionId = dec.id; PP.save();
      }
      PP.toast('Envío guardado. Cuando llegue, registra lo que pagaste.');
      tab = 'mine'; PP.render();
    } }] });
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

  /* ---------- Transportadoras: con quién has enviado, cuánto te cobran y tus tarifas ---------- */
  function carriers(el) {
    const d = PP.db();
    const stats = name => {
      const s = d.shipments.filter(x => x.carrier === name), paid = s.filter(x => x.realCost > 0);
      const q = d.liveQuotes.filter(x => x.carrier === name).sort((a, b) => String(b.date).localeCompare(String(a.date)));
      const late = s.filter(x => x.status === 'entregado' && x.deliveredAt && x.eta && x.deliveredAt > x.eta).length, done = s.filter(x => x.status === 'entregado').length;
      return { n: s.length, perKg: paid.length ? PP.sum(paid, x => x.realCost) / PP.sum(paid, x => x.kg) : NaN, last: q[0], onTime: done ? (done - late) / done : NaN };
    };
    const rows = PP.web.CARRIERS.map(c => ({ c, ...stats(c.name) })).sort((a, b) => b.n - a.n || (b.last ? 1 : 0) - (a.last ? 1 : 0));
    el.append(h('p', { class: 'muted' }, 'Las principales transportadoras del país, con lo que llevas registrado de cada una. Las cotizaciones que anotes en «Cotizar» y los envíos que registres aparecen aquí.'));
    el.append(h('div', { class: 'carriers mt-s' }, rows.map(({ c, n, perKg, last, onTime }) => h('div', { class: 'carrier' }, carrierHead(c),
      h('div', { class: 'carrier-facts' },
        h('div', null, h('small', null, 'Envíos contigo'), h('b', null, n ? String(n) : '—')),
        h('div', null, h('small', null, 'Pagaste por kg'), h('b', null, Number.isFinite(perKg) ? fmt.cop(perKg) : '—')),
        h('div', null, h('small', null, 'A tiempo'), h('b', null, Number.isFinite(onTime) ? fmt.pct(onTime * 100, 0) : '—'))),
      last ? h('small', { class: 'muted' }, `Última cotización: ${fmt.cop(last.price)} por ${fmt.kg(last.kg)} (${PP.geo.byId(last.route.split('>')[0]).name} → ${PP.geo.byId(last.route.split('>')[1]).name}, ${fmt.date(last.date)})`) : h('small', { class: 'muted' }, 'Sin cotizaciones anotadas'),
      siteLink(c)))));
    el.append(h('div', { class: 'stack mt' },
      PP.fold('Mis tarifas acordadas (' + d.carrierRates.length + ')', rates, { icon: 'handshake', open: true }),
      PP.fold('Buscar otras empresas de transporte (registro público SECOP)', box => {
        box.append(h('p', { class: 'small muted' }, 'Empresas de transporte registradas para venderle al Estado. Sirve para encontrar transportadores regionales; verifica antes de contratar.'));
        PP.companySearch(box, { key: 'transporte', term: 'transporte de carga', chips: ['transporte de carga', 'mensajería', 'logística', 'mudanzas', 'transporte refrigerado'], category: 'Transporte' });
      }, { icon: 'search' })));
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
    el.append(h('p', { class: 'small muted' }, 'Si tienes un precio pactado con un transportador, anótalo: entra en cada cotización como una opción más.'), h('div', { class: 'row mt-s' }, PP.btn('Nueva tarifa', () => edit(), 'primary sm', 'plus')));
    if (list.length) el.append(h('div', { class: 'mt-s' }, PP.table([
      { label: 'Nombre', render: r => h('strong', null, r.name) }, { label: 'Cobro', render: r => ({ kg: fmt.cop(r.perKg) + '/kg', km: fmt.cop(r.perKm) + '/km', fijo: fmt.cop(r.fixed) + ' fijo' }[r.mode]) },
      { label: 'Mínimo', cls: 'r', render: r => fmt.cop(r.min) }, { label: 'Días', cls: 'r', key: 'days' },
      { label: '', cls: 'acts', render: r => h('span', null, h('button', { class: 'btn icon sm ghost', type: 'button', 'aria-label': 'Editar', onclick: () => edit(r) }, icon('edit')), h('button', { class: 'btn icon sm ghost', type: 'button', 'aria-label': 'Eliminar', onclick: async () => { if (await PP.confirm('¿Eliminar la tarifa ' + r.name + '?', { danger: true, ok: 'Eliminar' })) { PP.remove('carrierRates', r.id); PP.render(); } } }, icon('trash'))) }
    ], list)));
  }

  /* ---------- Mis envíos: seguimiento, costo real vs. estimado y entregas a tiempo ---------- */
  const STATUS = { programado: ['Por despachar', 'info'], camino: ['En camino', 'warn'], entregado: ['Entregado', 'good'] };
  const statusOf = x => (STATUS[x.status] ? x.status : 'programado');

  function deliver(x) {
    const f = h('form', { class: 'form-grid two', onsubmit: e => e.preventDefault() },
      h('p', { class: 'span-all muted' }, `Estimado: ${fmt.cop(x.total)} · entrega prevista ${fmt.date(x.eta)}`),
      PP.field({ label: '¿Cuánto pagaste en total?', name: 'realCost', type: 'number', value: x.realCost ?? x.total, prefix: '$', hint: 'Lo que salió en la factura de la transportadora' }),
      PP.field({ label: '¿Cuándo llegó?', name: 'deliveredAt', type: 'date', value: x.deliveredAt || PP.today() }),
      PP.field({ label: 'Notas (opcional)', name: 'notes', type: 'textarea', value: x.notes, span: 'span-all', placeholder: 'Ej.: llegó con una caja golpeada' }));
    PP.modal({ title: 'Registrar entrega', body: f, actions: [{ label: 'Cancelar', kind: 'ghost' }, { label: 'Guardar', kind: 'primary', icon: 'check', onClick: () => {
      const v = PP.read(f);
      if (!(v.realCost > 0)) { PP.toast('Escribe lo que pagaste', 'bad'); return false; }
      Object.assign(x, v, { status: 'entregado' }); PP.save();
      // Si el envío se sigue como decisión, se cierra sola con el costo real.
      const dec = x.decisionId && PP.db().decisions.find(dd => dd.id === x.decisionId);
      if (dec && dec.status !== 'cerrada' && dec.metric) {
        dec.metric.actual = v.realCost;
        const rel = (v.realCost - dec.metric.expected) / (dec.metric.expected || 1);
        Object.assign(dec, { status: 'cerrada', closedAt: PP.today(), outcome: Math.abs(rel) <= 0.03 ? 'igual' : rel < 0 ? 'mejor' : 'peor',
          actual: 'Costo real: ' + fmt.cop(v.realCost) + (v.deliveredAt > x.eta ? ` · llegó ${Math.round((new Date(v.deliveredAt) - new Date(x.eta)) / 864e5)} día(s) tarde` : ' · llegó a tiempo') + (v.notes ? ' · ' + v.notes : '') });
        PP.save();
      }
      PP.toast(v.realCost > x.total ? 'Pagaste ' + fmt.cop(v.realCost - x.total) + ' más de lo estimado' : 'Entrega registrada'); PP.render();
    } }] });
  }

  function mine(el) {
    const s = PP.db().shipments;
    if (!s.length) {
      el.append(PP.card(null, null, PP.empty({ art: PPArt.envios, title: 'Aún no registras envíos', text: 'Cotiza, toca «Elegir esta» y confirma. Aquí lo sigues hasta que llegue y anotas lo que realmente pagaste.', action: PP.btn('Cotizar un envío', () => { tab = 'calc'; PP.render(); }, 'primary', 'truck') })));
      return;
    }
    const today = PP.today(), open = s.filter(x => statusOf(x) !== 'entregado'), done = s.filter(x => statusOf(x) === 'entregado');
    const late = open.filter(x => x.eta && x.eta < today), paid = done.filter(x => x.realCost > 0);
    const diff = PP.sum(paid, x => x.realCost - x.total), onTime = done.filter(x => !x.deliveredAt || !x.eta || x.deliveredAt <= x.eta).length;
    el.append(h('div', { class: 'grid g4' },
      PP.kpi({ label: 'Pendientes de llegar', value: String(open.length), icon: 'truck', tone: late.length ? 'amber' : '', sub: late.length ? late.length + ' ya debían haber llegado' : 'Ninguno atrasado' }),
      PP.kpi({ label: 'Pagado en fletes', value: fmt.copShort(PP.sum(paid, x => x.realCost)), icon: 'wallet', sub: paid.length + ' envíos con costo real' }),
      PP.kpi({ label: 'Real vs. estimado', value: paid.length ? (diff > 0 ? '+' : diff < 0 ? '−' : '') + fmt.cop(Math.abs(diff)) : '—', icon: 'scale', tone: diff > 0 ? 'red' : '', sub: paid.length ? (diff > 0 ? 'Pagaste más de lo estimado' : 'Pagaste lo estimado o menos') : 'Se calcula al registrar entregas' }),
      PP.kpi({ label: 'Llegaron a tiempo', value: done.length ? fmt.pct((onTime / done.length) * 100, 0) : '—', icon: 'clock', sub: done.length ? onTime + ' de ' + done.length + ' entregados' : 'Sin entregas aún' })));
    const sorted = [...open.sort((a, b) => String(a.eta).localeCompare(String(b.eta))), ...done.sort((a, b) => String(b.deliveredAt || b.date).localeCompare(String(a.deliveredAt || a.date)))];
    el.append(h('div', { class: 'mt' }, PP.card('Envíos', 'Primero los que faltan por llegar', PP.table([
      { label: 'Ruta', render: x => h('div', null, h('strong', null, PP.geo.byId(x.origin).name + ' → ' + PP.geo.byId(x.dest).name), h('div', { class: 'tiny muted' }, (x.cargo ? x.cargo + ' · ' : '') + fmt.kg(x.kg) + ' · ' + (x.carrier || x.option) + (x.guide ? ' · guía ' + x.guide : ''))) },
      { label: 'Sale', render: x => fmt.date(x.shipDate || x.date) },
      { label: 'Llega', render: x => { const st = statusOf(x); const l = st !== 'entregado' && x.eta && x.eta < today; return h('div', null, h('span', { style: { color: l ? 'var(--bad)' : null, fontWeight: l ? 700 : null } }, fmt.date(st === 'entregado' ? x.deliveredAt || x.eta : x.eta)), st === 'entregado' && x.deliveredAt && x.eta && x.deliveredAt > x.eta ? h('div', { class: 'tiny', style: { color: 'var(--bad)' } }, 'Tarde') : l ? h('div', { class: 'tiny', style: { color: 'var(--bad)' } }, 'Atrasado') : null); } },
      { label: 'Estimado', cls: 'r', render: x => fmt.cop(x.total) },
      { label: 'Real', cls: 'r', render: x => (x.realCost > 0 ? h('div', null, h('strong', null, fmt.cop(x.realCost)), h('div', { class: 'tiny', style: { color: x.realCost > x.total * 1.03 ? 'var(--bad)' : 'var(--good)' } }, (x.realCost >= x.total ? '+' : '−') + fmt.cop(Math.abs(x.realCost - x.total)))) : h('span', { class: 'muted' }, '—')) },
      { label: 'Estado', render: x => { const [l, t] = STATUS[statusOf(x)]; return PP.badge(l, t); } },
      { label: '', cls: 'acts', render: x => h('span', { class: 'row', style: { gap: '4px', flexWrap: 'nowrap', justifyContent: 'flex-end' } },
        statusOf(x) === 'programado' ? PP.btn('Ya salió', () => { x.status = 'camino'; PP.save(); PP.render(); }, 'ghost sm') : null,
        statusOf(x) !== 'entregado' ? PP.btn('Llegó', () => deliver(x), 'soft sm', 'check') : h('button', { class: 'btn icon sm ghost', type: 'button', 'aria-label': 'Editar entrega', onclick: () => deliver(x) }, icon('edit')),
        h('button', { class: 'btn icon sm ghost', type: 'button', 'aria-label': 'Eliminar', onclick: async () => { if (await PP.confirm('¿Eliminar este envío?', { danger: true, ok: 'Eliminar' })) { PP.remove('shipments', x.id); PP.render(); } } }, icon('trash'))) }
    ], sorted, { rowClass: x => (statusOf(x) !== 'entregado' && x.eta && x.eta < today ? 'late' : '') }), PP.exp.menu(() => ({ file: 'historial-envios', name: 'Envíos', title: 'Envíos · estimado vs. real', columns: [{ label: 'Fecha', key: x => x.shipDate || x.date }, { label: 'Origen', key: x => PP.geo.byId(x.origin).name }, { label: 'Destino', key: x => PP.geo.byId(x.dest).name }, { label: 'Kg', key: 'kg', type: 'number' }, { label: 'Modalidad', key: 'option', width: 26 }, { label: 'Transportadora', key: 'carrier', width: 20 }, { label: 'Guía', key: 'guide' }, { label: 'Entrega prevista', key: 'eta' }, { label: 'Entregado', key: 'deliveredAt' }, { label: 'Estado', key: x => STATUS[statusOf(x)][0] }, { label: 'Estimado', key: 'total', type: 'money' }, { label: 'Real', key: 'realCost', type: 'money' }], rows: sorted, totals: ['total', 'realCost'] })))));
  }

  PP.register({
    id: 'envios', title: 'Envíos', icon: 'truck', group: 'operacion', order: 1, desc: 'Cotiza y compara transporte en Colombia', live: [],
    render(el) {
      init();
      el.append(PP.hero({ title: 'Envíos', text: 'Cotiza los despachos de ' + PP.co().name + ' con sus productos, rutas y transportadoras.', art: PPArt.envios }));
      const tabs = h('div', { class: 'tabs', role: 'tablist' }), body = h('div');
      [['calc', 'Cotizar', 'truck'], ['carriers', 'Transportadoras', 'building'], ['mine', 'Mis envíos', 'chart']].forEach(([id, l, ic]) => tabs.append(h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === id), onclick: () => { tab = id; PP.render(); } }, icon(ic, 'sm'), l)));
      el.append(tabs, body);
      ({ calc: calculator, carriers, mine })[tab](body);
    }
  });
})();
