/* Laboratorio de escenarios de Panorama. */
(() => {
  'use strict';
  let labOpen = null; // escenario abierto (sobrevive a un nuevo dibujado de la pantalla)
  const PP = window.PP;
  const { h, fmt } = PP;
  const money = n => fmt.cop(n);
  const num = n => fmt.num(Math.round(n * 100) / 100);
  const months = n => Number.isFinite(n) ? num(n) + ' meses' : 'sin salida';
  const example = 'Ejemplo', estimate = 'Tu estimación';
  const field = (key, label, min, max, step = 1, unit = '') => ({ key, label, min, max, step, unit });
  const quantity = field('qty', 'Cantidad total', 1, 1000);
  const sales = field('sales', 'Ventas por mes', 0, 500);
  const dollar = field('fx', 'Cambio del dólar', -50, 100, 1, '%');
  const templates = {
    volumen: { title: '¿Compro todo junto o por partes?', char: 'proveedor', metric: 'el dinero inmovilizado al dividir la compra',
      levers: [quantity, field('parts', 'Número de compras', 1, 12), sales], base: ['price', 'trm'] },
    dolar: { title: '¿Y si cambia el dólar?', char: 'dolar', metric: 'el costo después del cambio',
      levers: [dollar, field('usd', 'Parte del costo en dólares', 0, 100, 1, '%')], base: ['price', 'freight', 'tax', 'profit', 'trm'] },
    flete: { title: '¿Y si sube el flete o cambio de ruta?', char: 'camion', metric: 'el costo mensual del flete',
      levers: [field('freightChange', 'Cambio en el flete', -100, 200, 1, '%'), field('kg', 'Kilos por envío', 1, 500, 1, 'kg'), field('shipments', 'Envíos por mes', 1, 30)],
      base: ['rate', 'weight'] },
    ventas: { title: '¿Y si vendo menos de lo esperado?', char: 'cliente', metric: 'los meses de inventario',
      levers: [field('salesChange', 'Cambio en las ventas', -100, 100, 1, '%'), field('stock', 'Inventario actual', 0, 1000)], base: ['sales', 'price'] },
    cafe: { title: 'Dólar, precio de la carga y cosecha', char: 'clima', sectors: ['cafe', 'agro'], metric: 'el ingreso estimado',
      levers: [dollar, field('loadPrice', 'Precio de la carga', 0, 5000000, 1000, '$'), field('yieldChange', 'Cambio del rendimiento por lluvias', -100, 100, 1, '%')],
      base: ['loads', 'usd', 'trm'] },
    cacao: { title: '¿Vendo en baba, seco o transformado?', char: 'precio', sectors: ['cacao', 'agro'], metric: 'el mejor ingreso neto',
      levers: [field('wet', 'Kilos en baba', 0, 1000, 1, 'kg'), field('conversion', 'Kilos secos por kilo en baba', 0, 1, 0.01), field('processing', 'Transformación por kilo seco', 0, 30000, 100, '$')],
      base: ['wetPrice', 'dryPrice', 'processedPrice'] }
  };
  const labels = {
    price: 'Precio base por unidad en pesos', trm: 'TRM en pesos por dólar', freight: 'Flete por unidad', tax: 'Impuestos por unidad',
    profit: 'Ganancia por unidad', rate: 'Tarifa base por kilo', weight: 'Kilos por unidad', sales: 'Ventas por mes',
    loads: 'Cargas esperadas', usd: 'Parte del precio sensible al dólar (%)', wetPrice: 'Precio por kilo en baba',
    dryPrice: 'Precio por kilo seco', processedPrice: 'Precio transformado por kilo seco equivalente'
  };
  function defaults(intent) {
    const db = PP.db(), perfil = PP.co().perfil || {};
    const offers = db.ofertas || [];
    const selected = intent?.oferta || intent?.ofertaId || intent?.offer;
    const profileOffer = offers.find(o => (Array.isArray(perfil.compra) ? perfil.compra : [])
      .some(product => typeof product === 'string' && product.toLowerCase().trim() === o.producto?.toLowerCase().trim())
      && !o.demo && o.fuente !== 'ejemplo' && o.escalas?.length);
    const oferta = (typeof selected === 'object' ? selected : offers.find(o => o.id === selected))
      || profileOffer || offers.find(o => !o.demo && o.fuente !== 'ejemplo' && o.escalas?.length)
      || offers.find(o => o.escalas?.length) || null;
    const minimum = oferta?.minimo ?? oferta?.escalas?.[0]?.desde ?? 1;
    const profileQty = Number(perfil.volumen);
    const requestedQty = Number(intent?.cantidad ?? intent?.qty);
    const qty = Math.max(1, Math.round(requestedQty > 0 ? requestedQty : profileQty > 0 ? profileQty
      // Sin dato: el tramo de mayor descuento (y al menos 2 pedidos mínimos) para que comparar «todo junto vs. por partes» tenga sentido.
      : Math.max(oferta?.escalas?.length ? oferta.escalas[oferta.escalas.length - 1].desde : 120, minimum * 2)));
    const trm = PP.live?.trmNow?.();
    const date = PP.live?.trm?.()?.points?.slice(-1)[0]?.date;
    const trmSource = Number.isFinite(trm) ? 'Superintendencia Financiera' + (date ? ' · ' + fmt.date(date) : '') : example;
    const product = (db.products || []).find(p => oferta && p.name?.toLowerCase() === oferta.producto?.toLowerCase())
      || (!oferta ? (db.products || []).find(p => p.monthlySales > 0) : null);
    const offerPrice = tier(oferta, qty);
    const offerSource = !oferta || oferta.demo || oferta.fuente === 'ejemplo' ? example
      : (db.suppliers || []).find(s => s.id === oferta.proveedorId)?.name || 'Oferta ' + (oferta.fuente === 'cotizado' ? 'cotizada' : 'publicada');
    const source = offerSource !== example && oferta.fecha ? offerSource + ' · ' + fmt.date(oferta.fecha) : offerSource;
    const exchange = Number.isFinite(trm) ? trm : 4000;
    const price = offerPrice == null ? 10000 : offerPrice * (oferta.moneda === 'USD' ? exchange : 1);
    const monthlySales = Number(product?.monthlySales);
    const sources = { price: offerPrice == null ? example : source, trm: trmSource,
      qty: requestedQty > 0 || profileQty > 0 ? estimate : example,
      sales: monthlySales > 0 && !product?.demo ? estimate : example,
      weight: oferta?.pesoUnitKg > 0 ? source : example,
      tax: offerPrice != null && oferta.iva != null ? source : example,
      loadPrice: estimate, wetPrice: estimate, dryPrice: estimate, processedPrice: estimate };
    const usd = oferta?.moneda === 'USD' ? 100 : ({ nunca: 0, aveces: 40, mucho: 80 })[perfil.dolares] ?? 40;
    sources.usd = oferta?.moneda === 'USD' ? source : perfil.dolares === 'nunca' ? estimate : example;
    return { qty, parts: qty === 1 ? 1 : 2, sales: monthlySales > 0 ? Math.round(monthlySales) : Math.max(1, Math.round(qty / 4)), // sin dato: se vende en unos 4 meses price,
      trm: exchange, trmDate: date || null, oferta, sources, priceEdited: false, fx: 0, usd,
      freight: 1500, tax: oferta?.iva != null ? price * oferta.iva / 100 : 0, profit: 2500,
      rate: 1200, weight: oferta?.pesoUnitKg > 0 ? oferta.pesoUnitKg : 1,
      freightChange: 0, kg: 30, shipments: 4, salesChange: 0, stock: qty,
      loadPrice: 2200000, loads: 12, yieldChange: 0, wet: 100, conversion: 0.38,
      wetPrice: 4500, dryPrice: 16000, processedPrice: 24000, processing: 5500 };
  }

  function fold(title, ...content) {
    return h('details', { class: 'lb-fold' }, h('summary', {}, title), ...content);
  }

  function chart(id, host) {
    host.classList.add('lb-result');
    if (id !== 'dolar') return (r, v) => {
      PP.clear(host);
      if (id === 'volumen' || id === 'cacao') {
        const tilt = id === 'volumen' && r.metrics.every(o => o.value != null)
          ? Math.sign(r.metrics[0].value - r.metrics[1].value) * -9 : 0;
        if (id === 'volumen') {
          const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          svg.setAttribute('viewBox', '0 0 240 100');
          svg.setAttribute('aria-hidden', 'true');
          svg.classList.add('lb-scale');
          svg.innerHTML = '<path d="M120 29 100 94h40z" fill="currentColor"/><g fill="none" stroke="currentColor" stroke-width="3" transform="rotate(' + tilt + ' 120 29)"><path d="M30 29h180M40 29 18 70h44zM200 29l-22 41h44z"/></g><circle cx="120" cy="29" r="5" fill="currentColor"/>';
          host.append(svg);
        } else {
          const maximum = Math.max(1, ...r.metrics.map(o => Math.abs(o.value)));
          const scale = h('svg', { viewBox: '0 0 240 74', class: 'lb-scale', 'aria-hidden': 'true' },
            h('path', { d: 'M20 18h200M120 18V5m-17 0h34', fill: 'none', stroke: 'currentColor', 'stroke-width': 3 }),
            ...r.metrics.map((o, i) => {
              const x = 40 + 80 * i;
              const y = 43 + Math.round(15 * o.value / maximum);
              return h('path', { d: 'M' + x + ' 18V' + (y - 9) + 'm0 0 -23 14h46z',
                fill: o.value === r.value ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': 2 });
            }));
          host.append(scale);
          host.append(h('div', { class: 'lb-three' }, ...r.metrics.map(o =>
            h('div', { class: 'lb-weigh' + (o.value === r.value ? ' lb-best' : '') },
              h('span', {}, o.name), h('div', { class: 'lb-weigh-track', 'aria-hidden': 'true' },
                h('span', { class: o.value < 0 ? 'lb-negative' : '', style: { width: Math.abs(o.value) / maximum * 100 + '%' } })),
              h('strong', {}, o.display)))));
        }
      }
      if (r.metrics && id !== 'cacao') host.append(h('div', { class: 'lb-metrics' }, ...r.metrics.map(o =>
        h('div', {}, h('span', {}, o.name), h('strong', {}, o.display), o.note && h('span', {}, o.note)))));
      if (r.timeline) {
        const { duration, pace } = r.timeline;
        const end = Number.isFinite(duration) ? Math.ceil(duration) : 3;
        const step = Math.max(1, Math.ceil(end / 4));
        const ticks = Array.from({ length: Math.ceil(end / step) + 1 }, (_, i) => Math.min(end, i * step));
        host.append(h('ol', { class: 'lb-timeline', 'aria-label': 'Dinero que queda en el inventario por mes' }, ...ticks.map(t =>
          h('li', {}, h('span', {}, t ? 'Mes ' + num(t) : 'Hoy'), h('strong', {}, money(Math.max(0, v.stock - pace * t) * v.price))))));
      }
      if (r.risk != null) {
        const status = r.risk > 3 ? ['red', 'Riesgo alto de sobrante']
          : r.risk > 1 ? ['yellow', 'Vigila el inventario'] : ['green', 'Inventario de rotación rápida'];
        host.append(h('p', { class: 'lb-signal lb-' + status[0] }, status[1] + ' · ' + months(r.risk)));
      }
    };
    const names = ['Producto', 'Flete', 'Impuestos', 'Ganancia'];
    const segments = ['Antes', 'Después'].map(label => {
      const parts = names.map((_, i) => h('span', { class: 'lb-segment lb-part-' + i }));
      const total = h('strong', {});
      const bar = h('div', { class: 'lb-bar', role: 'img' }, ...parts);
      host.append(h('div', { class: 'lb-bar-row' }, h('div', {}, label, total), bar));
      return { bar, parts, total, label };
    });
    const legend = names.map((name, i) => h('li', {}, h('span', { class: 'lb-part-' + i }), name));
    host.append(h('ul', { class: 'lb-legend' }, ...legend));
    return r => {
      const sums = r.bars.map(parts => parts.reduce((a, b) => a + b, 0));
      const max = Math.max(1, ...sums);
      // Keep a fixed reference scale while moving a lever.
      const scale = Math.max(sums[0] * 2, max);
      segments.forEach(({ bar, parts, total, label }, row) => {
        total.textContent = money(sums[row]);
        bar.setAttribute('aria-label', label + ': ' + r.bars[row].map((n, i) => names[i] + ' ' + money(n)).join(', '));
        parts.forEach((part, i) => {
          part.style.width = r.bars[row][i] / scale * 100 + '%';
        });
      });
    };
  }

  function compare(host) {
    const saved = (PP.db().scenarios || []).filter(s => s.v === 2 && templates[s.plantilla] && s.valores);
    PP.clear(host);
    if (saved.length < 2) {
      host.append(h('p', {}, 'Guarda dos escenarios para compararlos lado a lado.'));
      return;
    }
    const selects = [0, 1].map(i => h('select', { 'aria-label': i ? 'Escenario B' : 'Escenario A' },
      ...saved.map(s => h('option', { value: s.id }, s.nombre))));
    const columns = [h('section', {}), h('section', {})];
    function update() {
      selects.forEach((select, i) => {
        const savedScenario = saved.find(s => s.id === select.value);
        const result = evaluate(savedScenario.plantilla, savedScenario.valores);
        PP.clear(columns[i]);
        const visual = h('div', {});
        chart(savedScenario.plantilla, visual)(result, savedScenario.valores);
        columns[i].append(h('h3', {}, templates[savedScenario.plantilla].title), visual, h('p', {}, result.phrase));
      });
    }
    selects[1].selectedIndex = 1;
    selects.forEach(select => select.addEventListener('change', update));
    host.append(h('div', { class: 'lb-compare' }, ...selects.map((select, i) =>
      h('div', {}, h('label', {}, i ? 'Escenario B' : 'Escenario A', select), columns[i]))));
    update();
  }

  function scenario(root, id, intent, back) {
    const template = templates[id], v = defaults(intent);
    const visual = h('div', {});
    const renderChart = chart(id, visual);
    const phrase = h('p', { class: 'lb-phrase', 'aria-live': 'polite' });
    const learned = h('span', {}), math = h('p', {}), feedback = h('p', { role: 'status' });
    const toggle = h('input', { type: 'checkbox', role: 'switch' });
    const guesses = ['Sube', 'Baja', 'Igual'].map((label, i) => h('button', {
      type: 'button', 'aria-pressed': 'false', onclick: () => {
        prediction = [1, -1, 0][i];
        guesses.forEach((button, index) => button.setAttribute('aria-pressed', String(index === i)));
        feedback.textContent = 'Ahora cambia una palanca.';
        lockLevers();
      }
    }, label));
    const guessBox = h('div', { hidden: true }, h('p', {}, '¿Qué pasa con ' + template.metric + ' cuando cambies una palanca?'),
      h('div', { class: 'lb-guesses' }, ...guesses), feedback);
    const sliders = [];
    let prediction = null, result;
    function lockLevers() {
      sliders.forEach(input => { input.disabled = toggle.checked && prediction == null; });
    }
    toggle.addEventListener('change', () => {
      prediction = null;
      guesses.forEach(button => button.setAttribute('aria-pressed', 'false'));
      feedback.textContent = '';
      guessBox.hidden = !toggle.checked;
      lockLevers();
    });
    function update(reveal = false) {
      const prior = result?.value;
      result = evaluate(id, v);
      renderChart(result, v);
      phrase.textContent = result.phrase;
      learned.textContent = result.learned;
      math.textContent = result.math;
      if (!reveal || !toggle.checked || prediction == null) return;
      const next = result.value;
      const actual = next === prior || Math.abs(next - prior) < 0.005 ? 0 : next > prior ? 1 : -1;
      feedback.textContent = prior == null || next == null ? 'Con una cantidad bajo el mínimo no hay precio comparable. '
        : (actual === prediction ? '¡Acertaste! ' : 'Esta vez la respuesta fue distinta. ')
          + (actual === 1 ? 'Subió. ' : actual === -1 ? 'Bajó. ' : 'Quedó igual. ');
      feedback.textContent += result.phrase + ' ' + result.learned;
      prediction = null;
      guesses.forEach(button => button.setAttribute('aria-pressed', 'false'));
      lockLevers();
    }
    const sourceLabel = key => v.sources[key] || example;
    const lever = ({ key, label, min, max, step, unit }) => {
      const output = h('strong', {});
      const source = h('small', {}, sourceLabel(key));
      const display = () => unit === '$' ? money(v[key]) : num(v[key]) + (unit ? ' ' + unit : '');
      const range = h('input', { type: 'range', min, max: Math.max(max, v[key]), step, value: v[key], 'aria-label': label });
      range.setAttribute('aria-valuetext', display());
      output.textContent = display();
      const set = value => {
        const next = Math.min(Number(range.max), Math.max(min, Number(value)));
        if (next === v[key]) return;
        v[key] = next;
        v.sources[key] = estimate;
        range.value = next;
        range.setAttribute('aria-valuetext', display());
        output.textContent = display();
        source.textContent = estimate;
        update(true);
      };
      range.addEventListener('input', () => set(range.value));
      const dec = h('button', { type: 'button', 'aria-label': 'Bajar ' + label, onclick: () => set(+(v[key] - step).toFixed(4)) }, '−');
      const inc = h('button', { type: 'button', 'aria-label': 'Subir ' + label, onclick: () => set(+(v[key] + step).toFixed(4)) }, '+');
      sliders.push(range, dec, inc);
      return h('div', { class: 'lb-lever' }, h('div', { class: 'lb-lever-label' }, h('span', {}, label), output),
        h('div', { class: 'lb-range' }, dec, range, inc), source);
    };
    const numbers = template.base.map(key => {
      const source = h('small', {}, sourceLabel(key));
      const input = h('input', { type: 'number', min: 0, max: key === 'usd' ? 100 : undefined, step: 'any', value: v[key],
        oninput: e => {
          const value = e.target.valueAsNumber;
          if (!Number.isFinite(value) || !e.target.validity.valid) return;
          if (key === 'price' && !v.priceEdited) {
            v.referencePrice = tier(v.oferta, v.qty) ?? v.oferta?.escalas?.[0]?.precio;
            v.priceEdited = true;
          }
          if (key === 'trm') v.trmDate = null;
          v[key] = value;
          v.sources[key] = estimate;
          source.textContent = estimate;
          update();
        }, onchange: e => { e.target.value = v[key]; } });
      return h('label', {}, labels[key], input, source);
    });
    const comparison = h('div', {});
    const name = h('input', { type: 'text', maxlength: 100 });
    const save = PP.btn('Guardar escenario', () => {
      const nombre = name.value.trim();
      if (!nombre) {
        name.focus();
        PP.toast('Escribe un nombre para guardar el escenario.', 'bad');
        return;
      }
      (PP.db().scenarios ||= []).push({ id: PP.uid(), v: 2, plantilla: id, nombre,
        valores: JSON.parse(JSON.stringify(v)), fecha: new Date().toISOString(), compartido: true });
      PP.save();
      compare(comparison);
      PP.toast('Escenario guardado.');
    }, 'soft', 'check');
    const decision = PP.btn('Usar en una decisión', () => {
      const user = PP.state.user;
      (PP.db().decisions ||= []).push({ id: PP.uid(), v: 2, tipo: 'escenario', titulo: name.value.trim() || template.title,
        necesidad: { producto: v.oferta?.producto || '', cantidad: v.qty, unidad: v.oferta?.unidad || '',
          destino: PP.co().city || '', para: null },
        opciones: [], elegida: null, razon: result.phrase, costoEstimado: result.cost, costoReal: null, estado: 'propuesta',
        propuso: { id: user?.id, name: user?.name }, aprobo: null, comentarios: [], creada: new Date().toISOString(),
        trm: { valor: v.trm, fecha: v.trmDate }, escenario: { plantilla: id, valores: JSON.parse(JSON.stringify(v)) } });
      PP.save();
      PP.toast('Decisión guardada como propuesta.');
    }, 'primary', 'check');
    const reference = id === 'cafe' && h('a', { href: 'https://federaciondecafeteros.org/wp/estadisticas-cafeteras/',
      target: '_blank', rel: 'noopener noreferrer' }, 'Precio interno de referencia del día');
    const offer = id === 'volumen' && v.oferta?.producto && h('p', {}, v.oferta.producto + ' · ' + sourceLabel('price'));
    root.append(PP.btn('Ver plantillas', back, 'ghost', 'back'), h('h2', {}, template.title), offer,
      h('label', { class: 'lb-switch' }, toggle, 'Adivina primero'), guessBox,
      h('div', { class: 'lb-work' }, h('div', {}, h('div', { class: 'lb-levers' }, ...template.levers.map(lever)), reference),
        h('div', {}, visual, phrase, h('p', {}, h('strong', {}, 'Lo que aprendiste: '), learned), fold('Ver cómo se calculó', math))),
      fold('Mis números', h('div', { class: 'lb-numbers' }, ...numbers)),
      h('div', { class: 'lb-actions' }, h('label', {}, 'Nombre del escenario', name), save, decision),
      fold('Comparar escenarios guardados', comparison));
    update();
    compare(comparison);
  }

  PP.register({
    id: 'escenarios', title: '¿Y si…?', icon: 'compass', group: 'decidir', order: 3,
    desc: 'Prueba cambios antes de decidir',
    render(el) {
      const root = h('div', { class: 'lb-lab' });
      el.append(root);
      const sector = PP.co().sector;
      const preferred = PP.sectorCfg(sector).escenarios.map(key => PP.ESCENARIOS_SECTOR[key]?.[0]);
      const available = Object.entries(templates).sort(([a], [b]) => Number(preferred.includes(b)) - Number(preferred.includes(a))).filter(([, t]) => !t.sectors || t.sectors.includes(sector));
      // Recordar el escenario abierto: si la pantalla se vuelve a dibujar (girar el celular), sigue abierto.
      const open = (id, intent) => {
        labOpen = { company: PP.co().id, id, intent };
        PP.clear(root);
        scenario(root, id, intent, list);
      };
      function list() {
        labOpen = null;
        PP.clear(root);
        const comparison = h('div', {});
        root.append(h('h2', {}, 'Laboratorio de escenarios'), h('p', {}, 'Elige qué quieres probar antes de decidir.'),
          h('div', { class: 'lb-cards' }, ...available.map(([id, t]) => h('button', {
            type: 'button', class: 'lb-card', onclick: () => open(id)
          }, h('span', { class: 'lb-character', 'aria-hidden': 'true', html: PP.ILUSTRACIONES[({ cafe: 'cafe-rama', cacao: 'cacao-mazorca', flete: 'logistica-camion', volumen: PP.sectorCfg(sector).ilustracion })[id]] || window.PPScene?.character(t.char, 'tranquilo') || '' }),
          h('span', {}, t.title)))),
          fold('Comparar escenarios guardados', comparison));
        compare(comparison);
      }
      if (available.some(([id]) => id === PP.intent?.plantilla)) { open(PP.intent.plantilla, PP.intent); PP.intent = null; }
      else if (labOpen && labOpen.company === PP.co().id && available.some(([id]) => id === labOpen.id)) open(labOpen.id, labOpen.intent);
      else list();
    }
  });
  function tier(offer, qty) {
    if (!offer?.escalas?.length) return null;
    if (typeof PP.compra?.precioUnitario === 'function') return PP.compra.precioUnitario(offer, qty)?.precio ?? null;
    if (qty < (offer.minimo ?? offer.escalas[0].desde)) return null;
    return offer.escalas.filter(t => qty >= t.desde).slice(-1)[0]?.precio ?? null;
  }

  function evaluate(id, v) {
    if (id === 'volumen') {
      const parts = Math.min(v.qty, v.parts), small = Math.floor(v.qty / parts), extra = v.qty % parts;
      const unit = qty => {
        if (v.oferta) {
          const price = tier(v.oferta, qty);
          if (price == null) return null;
          if (v.priceEdited) {
            const reference = v.referencePrice;
            return reference > 0 ? price / reference * v.price : v.price;
          }
          return price * (v.oferta.moneda === 'USD' ? v.trm : 1);
        }
        return v.price * (qty >= 100 ? 0.9 : qty >= 50 ? 0.95 : 1);
      };
      const option = sizes => {
        let total = 0, inventory = 0, count = 0;
        for (const [size, repeats] of sizes) {
          const price = unit(size);
          if (price == null) return null;
          count += size * repeats;
          total += size * repeats * price;
          inventory += size * size * repeats * price / 2;
        }
        return { total, unit: total / count, locked: inventory / count, months: v.sales ? sizes[0][0] / v.sales : Infinity };
      };
      const together = option([[v.qty, 1]]);
      const split = option(extra ? [[small + 1, extra], [small, parts - extra]] : [[small, parts]]);
      const metrics = [together, split].map((o, i) => ({ name: i ? 'Por partes' : 'Todo junto',
        value: o?.unit ?? null, display: o ? money(o.unit) + ' por unidad' : 'Por debajo del mínimo',
        note: o ? money(o.locked) + ' inmovilizados en promedio · ' + months(o.months) : 'La oferta no cotiza ese tamaño de pedido.' }));
      const diff = together && split ? split.unit - together.unit : null;
      const risk = split?.months ?? together?.months;
      return { metrics, value: split?.locked ?? null, cost: split?.total ?? together?.total ?? null, risk,
        phrase: diff == null ? 'Alguno de los pedidos queda por debajo del mínimo de la oferta. Ajusta la cantidad o el número de compras.'
          : 'Comprando todo junto ' + (Math.abs(diff) < 0.005 ? 'pagas lo mismo por unidad' : 'pagas ' + money(Math.abs(diff)) + (diff > 0 ? ' menos' : ' más') + ' por unidad')
            + ' y dejas ' + money(together.locked) + ' quietos en promedio durante ' + (v.sales ? months(together.months) : 'un tiempo indefinido')
            + '. Por partes dejas ' + money(split.locked) + '.',
        learned: 'El descuento por volumen y el dinero que necesitas para sostener inventario pueden cambiar en sentidos distintos.',
        math: 'Aplicamos la escala a cada pedido y dividimos el costo total entre las unidades. Suponemos ventas constantes y reposición al agotar cada lote. Cada lote promedia la mitad de su valor y se pondera por el tiempo que dura.'
          + (v.oferta ? '' : ' Escala de ejemplo: 5 % de descuento desde 50 unidades y 10 % desde 100.') };
    }
    if (id === 'dolar') {
      const before = [v.price, v.freight, v.tax, v.profit];
      const factor = 1 + v.fx * v.usd / 10000;
      const after = [v.price * factor, v.freight * factor, v.tax * factor, v.profit];
      const total = parts => parts.slice(0, 3).reduce((a, b) => a + b, 0);
      const change = total(after) - total(before);
      return { bars: [before, after], value: total(after), cost: total(after),
        phrase: Math.abs(change) < 0.005 ? 'El costo por unidad se queda en ' + money(total(after)) + '.'
          : 'Cada unidad te cuesta ' + money(Math.abs(change)) + (change > 0 ? ' más' : ' menos') + ' y queda en ' + money(total(after)) + '.',
        learned: 'El dólar mueve solo la parte de tus costos que depende de esa moneda.',
        math: 'Multiplicamos el cambio del dólar por la proporción en USD y aplicamos esa variación al producto, al flete y a los impuestos. La ganancia objetivo se mantiene fija. Con este cambio, la TRM de referencia pasaría de ' + money(v.trm) + ' a ' + money(v.trm * (1 + v.fx / 100)) + '.' };
    }
    if (id === 'flete') {
      const perKg = v.rate * (1 + v.freightChange / 100);
      const monthly = perKg * v.kg * v.shipments;
      return { value: monthly, cost: monthly, metrics: [
        { name: 'Al mes', display: money(monthly) }, { name: 'Por unidad', display: money(perKg * v.weight) }],
        phrase: 'Con ' + num(v.shipments) + ' envíos de ' + num(v.kg) + ' kg al mes, pagas ' + money(monthly) + ' de flete.',
        learned: 'La tarifa y el peso determinan el costo por unidad. El número de envíos también cambia el gasto mensual.',
        math: 'Con el cambio, la tarifa queda en ' + money(perKg) + ' por kilo. Cada envío cuesta ' + money(perKg * v.kg)
          + ' y lo multiplicamos por ' + num(v.shipments) + ' envíos. Para el costo por unidad, multiplicamos la tarifa por sus ' + num(v.weight) + ' kg.' };
    }
    if (id === 'ventas') {
      const pace = v.sales * (1 + v.salesChange / 100);
      const duration = v.stock === 0 ? 0 : pace ? v.stock / pace : Infinity;
      return { value: duration, cost: v.stock * v.price, timeline: { duration, pace }, risk: duration,
        phrase: v.stock === 0 ? 'No tienes dinero quieto en este inventario.' : 'Tienes ' + money(v.stock * v.price) + ' en inventario. '
          + (pace ? 'Al ritmo previsto tardas ' + months(duration) + ' en venderlo.' : 'A este ritmo, el dinero sigue quieto porque no hay ventas.'),
        learned: 'Con menos ventas mensuales, la plata tarda más en volver a caja.',
        math: 'Ajustamos las ventas mensuales con el porcentaje elegido y dividimos el inventario por ese ritmo. Los pesos de la línea representan el inventario que queda, valorado al costo por unidad.' };
    }
    if (id === 'cafe') {
      const loads = v.loads * (1 + v.yieldChange / 100);
      const price = v.loadPrice * (1 + v.fx * v.usd / 10000);
      const income = loads * price;
      return { value: income, cost: null, metrics: [{ name: 'Ingreso estimado', display: money(income) }, { name: 'Cosecha estimada', display: num(loads) + ' cargas' }],
        phrase: 'Con ' + num(loads) + ' cargas a ' + money(price) + ' cada una, ingresarían ' + money(income) + '.',
        learned: 'Una carga mejor pagada puede compensar parte de la cosecha perdida por lluvias.',
        math: 'Ajustamos las cargas por el cambio de rendimiento. Aplicamos el movimiento del dólar solo a la parte del precio que estimas sensible a la TRM y multiplicamos las cargas resultantes por ese precio estimado.' };
    }
    const dry = v.wet * v.conversion;
    const metrics = [
      { name: 'En baba', value: v.wet * v.wetPrice },
      { name: 'Seco', value: dry * v.dryPrice },
      { name: 'Transformado', value: dry * (v.processedPrice - v.processing) }
    ];
    const best = Math.max(...metrics.map(o => o.value));
    const winners = metrics.filter(o => Math.abs(o.value - best) < 0.005).map(o => o.name.toLowerCase());
    return { value: best, cost: null, metrics: metrics.map(o => ({ ...o, display: money(o.value) })),
      phrase: winners.length === 1 ? 'Te deja más vender ' + winners[0] + ': ' + money(best) + '.'
        : 'Estas opciones quedan empatadas en ' + money(best) + ': ' + winners.join(', ') + '.',
      learned: 'Al secar pierdes peso. Al transformar, también debes recuperar el costo del proceso.',
      math: 'Multiplicamos los kilos en baba por su precio. Para seco y transformado usamos ' + num(dry) + ' kg secos equivalentes. En transformado restamos el costo de procesar cada kilo seco.' };
  }
})();
