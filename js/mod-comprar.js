/* Pregunta que responde: «¿A quién le compro y cuánto me cuesta de verdad?»
   Acción principal: pegar una cotización (sin ofertas) o guardar la mejor como decisión (con ofertas). */
(function () {
  'use strict';
  const PP = window.PP;
  const { h, fmt } = PP;
  const priorities = {
    barato: 'Barato', rapido: 'Rápido', confiable: 'Confiable', equilibrado: 'Equilibrado'
  };
  let flow;

  const productKey = value => String(value ?? '').trim().toLocaleLowerCase('es-CO');
  const offersFor = product => (PP.db().ofertas || []).filter(o => productKey(o.producto) === productKey(product));
  const suppliers = () => PP.db().suppliers || [];
  const supplierFor = offer => suppliers().find(s => s.id === offer.proveedorId);
  const supplierName = offer => supplierFor(offer)?.name || 'Proveedor sin nombre';
  const minimum = offer => offer.minimo ?? offer.escalas?.[0]?.desde;
  const days = value => value == null ? 'No definida' : value === 1 ? '1 día' : fmt.num(value) + ' días';
  const muted = text => h('div', { class: 'cp-muted' }, text);
  const actions = (...children) => h('div', { class: 'cp-actions' }, children);
  const unitCost = value => '$' + fmt.num(value, 2);

  function quote(root, request) {
    PP.modal({
      title: request ? 'Pedir cotización' : 'Registrar una cotización',
      body(close) {
        const db = PP.db();
        const form = h('form', { class: 'cp-flow cp-form' });
        if (request) {
          const city = PP.geo.byId(flow.destination)?.name || flow.destination;
          const message = `Hola, somos ${PP.co().name}. Necesitamos ${fmt.num(flow.quantity, 3)} ${flow.unit} de ${flow.product} en ${city} para el ${fmt.date(flow.date)}. ¿Nos envías precio por volumen, flete y tiempo de entrega?`;
          const messageField = h('textarea', { rows: 4, readonly: true, 'aria-label': 'Mensaje de cotización' }, message);
          const contacts = [...new Set(offersFor(flow.product).map(o => o.proveedorId))]
            .map(id => suppliers().find(s => s.id === id)).filter(s => s?.phone);
          form.append(messageField, actions(
            PP.btn('Copiar', async () => {
              try {
                await navigator.clipboard.writeText(message);
                PP.toast('Mensaje copiado');
              } catch {
                messageField.select();
                PP.toast('El mensaje quedó seleccionado para copiarlo.');
              }
            }, 'soft'),
            contacts.map(s => {
              const url = PP.web.links.whatsapp(s.phone);
              return url
                ? h('a', { class: 'btn soft', href: url + '?text=' + encodeURIComponent(message),
                  target: '_blank', rel: 'noopener noreferrer' }, 'WhatsApp · ' + s.name)
                : muted(s.name + ' · ' + s.phone);
            })
          ), h('h3', null, 'Registrar la respuesta'));
        }

        const field = (label, name, options = {}) => PP.field({ label, name, ...options });
        const newName = field('Nombre del proveedor', 'newName', { required: true });
        const supplierField = field('Proveedor', 'supplier', {
          type: 'select', options: [['', 'Nuevo proveedor'], ...suppliers().map(s => [s.id, s.name])],
          onchange: e => {
            newName.hidden = Boolean(e.target.value);
            newName.querySelector('input').disabled = newName.hidden;
          }
        });
        form.append(supplierField, newName, h('div', { class: 'cp-fields' },
          field('Precio por unidad (COP)', 'price', { type: 'number', min: 0.01, required: true }),
          request ? null : field('Unidad', 'unit', { value: flow.unit || 'und', required: true }),
          field('Pedido mínimo', 'minimum', { type: 'number', min: 0.001, value: 1, required: true }),
          field('Entrega (días)', 'delivery', { type: 'number', min: 0, step: 1, required: true }),
          field('IVA (%)', 'iva', { type: 'number', min: 0, max: 100, hint: 'Déjalo vacío si no te lo informaron.' })
        ), h('button', { class: 'btn primary', type: 'submit' }, 'Registrar cotización'));

        form.addEventListener('submit', e => {
          e.preventDefault();
          const data = new FormData(form);
          const name = String(data.get('newName') || '').trim();
          const unit = request ? flow.unit : String(data.get('unit')).trim();
          const existing = suppliers().find(s => s.id === data.get('supplier'));
          if (!unit || (!existing && !name)) {
            PP.toast('Completa el nombre del proveedor y la unidad.', 'bad');
            return;
          }
          const supplier = existing || { id: PP.uid(), name, tipo: 'producto', verificado: false, source: 'cotizado' };
          const min = Number(data.get('minimum'));
          const offer = {
            id: PP.uid(), proveedorId: supplier.id, producto: flow.product.trim(), unidad: unit,
            moneda: 'COP', escalas: [{ desde: min, precio: Number(data.get('price')) }],
            minimo: min, entregaDias: Number(data.get('delivery')),
            iva: data.get('iva') === '' ? null : Number(data.get('iva')),
            origen: supplier.city, fuente: 'cotizado', fecha: PP.today()
          };
          if (!existing) (db.suppliers ||= []).unshift(supplier);
          (db.ofertas ||= []).unshift(offer);
          PP.save();
          flow.unit = unit;
          close();
          draw(root);
          PP.toast('Cotización registrada');
        });
        return form;
      }
    });
  }

  function drawNeed(root, body) {
    const products = new Map();
    // Sugerencias: lo que compra la empresa (perfil), lo que ya tiene cotizado y el catálogo de su sector.
    const catalogo = (PP.sectorCfg?.(PP.co().sector)?.preguntas || []).filter(q => q.id === 'compras').flatMap(q => q.opciones || []);
    for (const product of [...(PP.co().perfil?.compra || []), ...(PP.db().ofertas || []).map(o => o.producto), ...catalogo]) {
      if (productKey(product)) products.set(productKey(product), product.trim());
    }
    const listId = 'cp-products';
    const unitBox = h('div');
    const shortcuts = actions();
    const quantity = PP.field({
      label: '¿Cuánto compras?', type: 'number', min: 0.001, value: flow.quantity,
      oninput: e => { flow.quantity = e.target.valueAsNumber; }
    });
    const number = quantity.querySelector('input');
    number.classList.add('cp-quantity');
    function updateUnits() {
      const offers = offersFor(flow.product);
      const units = [...new Set(offers.map(o => o.unidad || 'und'))];
      flow.unit = units.includes(flow.unit) ? flow.unit : units[0] || '';
      PP.clear(unitBox).append(PP.field({
        label: 'Unidad de la oferta', type: 'select', value: flow.unit,
        options: units.length ? units : [['', 'Por cotizar']],
        onchange: e => { flow.unit = e.target.value; updateUnits(); unitBox.querySelector('select').focus(); }
      }));
      const scales = offers.filter(o => (o.unidad || 'und') === flow.unit)
        .flatMap(o => (o.escalas || []).map(t => Number(t.desde)));
      const presets = [100, 500, 1000];
      const typical = presets.filter(n => scales.includes(n));
      PP.clear(shortcuts).append(...(typical.length ? typical : presets).map(n => PP.btn('×' + n, () => {
        number.value = flow.quantity = n;
      }, 'soft')));
    }
    const form = h('form', { class: 'cp-form', onsubmit: e => {
      e.preventDefault();
      if (!productKey(flow.product)) return PP.toast('Escribe el producto que necesitas.', 'bad');
      flow.product = products.get(productKey(flow.product)) || flow.product.trim();
      flow.startQuantity = flow.quantity;
      flow.selected = null;
      flow.step = 2;
      draw(root);
    } },
    PP.field({ label: '¿Qué compras?', type: 'search', value: flow.product, list: listId,
      required: true, autocomplete: 'off', oninput: e => { flow.product = e.target.value; updateUnits(); } }),
    h('datalist', { id: listId }, [...products.values()].map(value => h('option', { value }))),
    h('div', { class: 'cp-fields' }, quantity, unitBox),
    shortcuts, actions(h('button', { class: 'btn primary', type: 'submit' }, 'Continuar')));
    number.required = true;
    updateUnits();
    body.append(form);
  }

  function drawDelivery(root, body) {
    const cities = PP.geo.CITIES.map(city => [city.id, city.name + (city.dept ? ' · ' + city.dept : '')]);
    const notice = h('p', { class: 'cp-notice', role: 'status' });
    function updateNotice() {
      const holiday = flow.date && PP.proximosFestivos?.(1, PP.today())?.find(item => item.fecha < flow.date);
      notice.hidden = !holiday;
      notice.textContent = holiday ? `Festivo antes de la entrega: ${holiday.nombre}, ${fmt.date(holiday.fecha)}.` : '';
    }
    body.append(h('form', { class: 'cp-form', onsubmit: e => {
      e.preventDefault();
      flow.step = 3;
      draw(root);
    } },
    h('div', { class: 'cp-fields' },
      PP.field({ label: '¿Dónde lo recibes?', type: 'select', value: flow.destination, required: true,
        options: [['', 'Selecciona una ciudad'], ...cities], onchange: e => { flow.destination = e.target.value; } }),
      PP.field({ label: '¿Para cuándo?', type: 'date', value: flow.date, min: PP.today(), required: true,
        oninput: e => { flow.date = e.target.value; updateNotice(); } })
    ), notice, actions(
      h('button', { class: 'btn primary', type: 'submit' }, 'Comparar ofertas'),
      PP.btn('Volver', () => { flow.step = 1; draw(root); }, 'ghost')
    )));
    updateNotice();
  }

  function saveDecision(results, chosen, reason, trm) {
    const top = results.slice(0, 5);
    if (!top.includes(chosen)) top[top.length - 1] = chosen;
    const options = top.map(r => ({
      nombre: supplierName(r.oferta), proveedorId: r.oferta.proveedorId, total: r.total,
      porUnidad: r.porUnidad, dias: r.dias, fuente: r.oferta.fuente,
      detalle: {
        ofertaId: r.oferta.id, moneda: r.oferta.moneda, precioUnit: r.precioUnit,
        precioUnitCop: r.precioUnitCop, producto: r.producto, flete: r.flete?.valor ?? null,
        tarifa: r.flete?.tarifa?.name ?? null, seguro: r.seguro, impuestos: r.impuestos,
        iva: r.oferta.iva ?? null, ivaNoDefinido: r.ivaNoDefinido, incompleto: r.incompleto,
        minimo: minimum(r.oferta), pagoDias: r.pagoDias, fecha: r.oferta.fecha,
        vigencia: r.oferta.vigencia, demo: Boolean(r.oferta.demo), explicacion: [...(r.explicacion || [])]
      }
    }));
    const user = PP.state.user;
    (PP.db().decisions ||= []);
    PP.upsert('decisions', {
      id: PP.uid(), v: 2, tipo: 'compra', titulo: 'Comprar ' + flow.product,
      necesidad: { producto: flow.product, cantidad: flow.quantity, unidad: flow.unit,
        destino: flow.destination, para: flow.date },
      opciones: options, elegida: top.indexOf(chosen), razon: reason, costoEstimado: chosen.total,
      costoReal: null, estado: 'propuesta', propuso: { id: user.id, name: user.name },
      aprobo: null, comentarios: [], creada: new Date().toISOString(),
      trm: { valor: Number.isFinite(trm) ? trm : null, fecha: PP.today() }
    });
    PP.toast('Decisión guardada');
    PP.go('decisiones');
  }

  function comparison(rows, chosen, trm, trmDate) {
    const columns = [
      ['Proveedor', r => {
        const supplier = supplierFor(r.oferta);
        return h('div', null, h('strong', null, supplierName(r.oferta)),
          muted(supplier?.verificado ? 'Verificado' : 'Sin verificar'),
          muted(supplier?.calificacion == null ? 'Equipo: sin calificación' : 'Equipo: ' + fmt.num(supplier.calificacion, 1) + '/5'));
      }],
      ['Precio unitario', r => {
        const price = r.precioUnit ?? PP.compra.precioUnitario(r.oferta, flow.quantity)?.precio;
        if (!Number.isFinite(price)) return flow.quantity < minimum(r.oferta)
          ? 'Cantidad inferior al mínimo' : 'Sin precio publicado · pedir cotización';
        if (r.oferta.moneda !== 'USD') return unitCost(price) + ' COP';
        return h('div', null, 'USD ' + fmt.num(price, 2),
          Number.isFinite(trm) && r.precioUnitCop != null
            ? muted(`${unitCost(r.precioUnitCop)} COP · TRM ${unitCost(trm)}${trmDate ? ' del ' + fmt.date(trmDate) : ''}`)
            : muted('TRM no disponible'));
      }],
      ['Flete', r => r.flete?.valor == null ? 'Sin tarifa publicada' : h('div', null,
        fmt.cop(r.flete.valor), r.flete.valor && r.flete.pesoCobradoKg ? muted(fmt.num(r.flete.pesoCobradoKg) + ' kg cobrados') : (r.flete.valor === 0 ? muted('Misma ciudad') : null))],
      ['IVA', r => r.oferta.iva == null ? 'No definido' : r.ok ? fmt.cop(r.impuestos) : '—'],
      ['Total puesto', r => r.ok ? h('strong', null, fmt.cop(r.total), r.incompleto && muted('Parcial')) : '—'],
      ['Por unidad', r => r.ok ? fmt.cop(r.porUnidad) : '—'],
      ['Entrega', r => days(r.dias ?? r.oferta.entregaDias)],
      ['Mínimo', r => minimum(r.oferta) == null ? 'No definido' : fmt.num(minimum(r.oferta), 3) + ' ' + flow.unit],
      ['Pago', r => {
        const value = r.oferta.pagoDias;
        return value == null ? 'No definido' : Number(value) === 0 ? 'Contado' : days(value);
      }],
      ['Fuente y vigencia', r => {
        const { oferta } = r;
        const example = oferta.demo || oferta.fuente === 'ejemplo';
        const source = { publicado: 'Publicado', cotizado: 'Cotizado' }[oferta.fuente];
        return h('div', null,
          example ? h('span', { class: 'cp-badge' }, 'Ejemplo') : source || 'Fuente no indicada',
          muted(oferta.vigencia ? 'Vence ' + fmt.dateShort(oferta.vigencia) : 'Sin vigencia'),
          oferta.vigencia && oferta.vigencia < PP.today() && h('span', { class: 'cp-badge cp-expired' }, 'Precio vencido'));
      }],
      ['Elección y cálculo', r => h('div', null,
        r.ok && h('label', { class: 'cp-radio' }, h('input', {
          type: 'radio', name: 'cp-choice', checked: r === chosen,
          onchange: () => { flow.selected = r.oferta.id; }
        }), 'Elegir esta'),
        h('details', null, h('summary', null, 'Ver cómo se calculó'),
          h('ul', null, (r.explicacion?.length ? r.explicacion : [r.why || 'No se pudo calcular el costo.'])
            .map(line => h('li', null, line))))
      )]
    ];
    return PP.table(columns.map(([label, render]) => ({ label, render })), rows);
  }

  function drawResult(root, body) {
    const allOffers = offersFor(flow.product);
    const units = [...new Set(allOffers.map(o => o.unidad || 'und'))];
    if (!allOffers.length) {
      // Nunca un callejón sin salida: tres caminos concretos.
      const ejemplo = () => { if (!PP.db().demo) PP.demo.load(); const o = (PP.db().ofertas || []).find(x => x.demo); if (o) { flow.product = o.producto; flow.unit = o.unidad; flow.quantity = Math.max(...offersFor(o.producto).map(minimum).filter(Number.isFinite)); } draw(root); };
      body.append(h('h2', null, 'Aún no tienes precios de ' + flow.product),
        h('p', null, 'Para saber cuánto te cuesta de verdad necesitamos al menos una cotización. Elige cómo empezar:'),
        h('div', { class: 'cp-paths' },
          h('button', { type: 'button', class: 'cp-path main', onclick: () => PP.pegarCotizacion({ producto: flow.product, onSaved: () => draw(root) }) }, h('strong', null, 'Pegar una cotización'), h('span', null, 'Copia el mensaje de WhatsApp o el correo del proveedor y la app saca los precios. Tú confirmas.')),
          h('button', { type: 'button', class: 'cp-path', onclick: () => quote(root, true) }, h('strong', null, 'Pedir cotización a proveedores'), h('span', null, 'Te armamos el mensaje para mandarlo por WhatsApp a quienes venden esto.')),
          h('button', { type: 'button', class: 'cp-path', onclick: ejemplo }, h('strong', null, 'Ver cómo funciona con un ejemplo'), h('span', null, 'Cargamos precios de ejemplo (marcados) para que veas la comparación.'))),
        actions(PP.btn('Volver', () => { flow.step = 2; draw(root); }, 'ghost')));
      return;
    }
    if (!units.includes(flow.unit)) flow.unit = units[0];
    const offers = allOffers.filter(o => (o.unidad || 'und') === flow.unit);
    const minima = offers.map(o => Number(minimum(o))).filter(n => n > 0 && Number.isFinite(n));
    const low = minima.length ? Math.min(...minima) : Math.min(1, flow.startQuantity);
    const high = Math.max(low, 3 * flow.startQuantity);
    const points = PP.live.trm().points;
    const trmDate = points[points.length - 1]?.date;
    const ctx = { trm: PP.live.trmNow(), destino: flow.destination, tarifas: PP.db().carrierRates || [] };
    const recommendation = h('div');
    const table = h('div', { class: 'cp-table' });
    const status = h('div', { class: 'cp-status', 'aria-live': 'polite' });
    const controls = actions();
    const chips = h('div', { class: 'cp-actions', role: 'group', 'aria-label': 'Prioridad de compra' });
    const discrete = ['und', 'caja', 'bulto'].includes(flow.unit) && [low, high, flow.startQuantity].every(Number.isInteger);
    const range = h('input', { type: 'range', min: low, max: high, step: discrete ? 1 : 'any', value: flow.quantity,
      'aria-label': 'Cantidad para comparar', oninput: e => {
        flow.quantity = Number(Number(e.target.value).toFixed(3));
        updateResults();
        clearTimeout(range.changeTimer); range.changeTimer = setTimeout(updateChange, 150);
      } });
    const rangeLabel = h('strong');
    const changeLine = h('p', { class: 'cp-muted' });
    const nameAtChange = value => typeof value === 'string' ? value
      : value?.nombre || value?.name || (value ? supplierName(value.oferta || value) : '');
    // Punto de cambio mirando HACIA ARRIBA desde la cantidad actual: «si subes a N, X pasa a ser la mejor».
    function updateChange() {
      const from = Math.max(low, Math.round(flow.quantity));
      const step = Math.max(1, Math.ceil((high - from) / 2000));
      const sampled = offers.length > 1 && from < high && PP.compra.puntoCambio(offers, ctx, flow.priority, from, high, step);
      const change = sampled && step > 1
        ? PP.compra.puntoCambio(offers, ctx, flow.priority, Math.max(from, sampled.cantidad - step), sampled.cantidad, 1)
        : sampled;
      changeLine.hidden = !change;
      changeLine.textContent = change
        ? `Si subes a ${fmt.num(change.cantidad, 3)} ${flow.unit}, ${nameAtChange(change.a)} pasa a ser la mejor opción en lugar de ${nameAtChange(change.de)}.`
        : '';
    }
    for (const [key, label] of Object.entries(priorities)) {
      const chip = PP.btn(label, () => {
        flow.priority = key;
        flow.selected = null;
        for (const b of chips.children) b.setAttribute('aria-pressed', String(b === chip));
        updateChange();
        updateResults();
      }, 'soft cp-chip');
      chip.setAttribute('aria-pressed', String(flow.priority === key));
      chips.append(chip);
    }
    function updateResults() {
      rangeLabel.textContent = fmt.num(flow.quantity, 3) + ' ' + flow.unit;
      range.setAttribute('aria-valuetext', rangeLabel.textContent);
      const rows = PP.compra.ranking(offers, flow.quantity, ctx, flow.priority);
      const valid = rows.filter(r => r.ok);
      const [best, second] = valid;
      const chosen = valid.find(r => r.oferta.id === flow.selected) || best;
      PP.clear(recommendation);
      PP.clear(status);
      PP.clear(table).append(comparison(rows, chosen, ctx.trm, trmDate));
      PP.clear(controls);
      if (best) {
        const reason = PP.compra.frase(best, second);
        const scale = PP.compra.avisoEscala(best);
        const delivery = best.dias == null ? null : PP.addDays(PP.today(), best.dias);
        recommendation.append(h('section', { class: 'cp-recommended' },
          h('strong', { class: 'cp-badge' }, 'Recomendada'),
          h('h2', null, supplierName(best.oferta)),
          h('div', { class: 'cp-metrics' },
            h('div', null, muted('Total puesto'), h('strong', null, fmt.cop(best.total))),
            h('div', null, muted('Por unidad'), h('strong', null, fmt.cop(best.porUnidad))),
            h('div', null, muted('Entrega'), h('strong', null, days(best.dias)))
          ), reason && h('p', null, reason),
          (() => { const cheap = valid.reduce((x, y) => (y.total < x.total ? y : x)); return cheap !== best ? h('p', { class: 'cp-muted' }, `La más barata en total es ${supplierName(cheap.oferta)} (${fmt.cop(cheap.total)}), pero tarda ${days(cheap.dias)}. Si el tiempo no importa, elige «Barato».`) : null; })(),
          best.incompleto && h('p', { class: 'cp-notice' }, 'Costo parcial: falta confirmar el flete o el IVA.'),
          delivery && delivery > flow.date && h('p', { class: 'cp-notice' }, 'La entrega estimada supera la fecha que necesitas.')
        ));
        if (scale) status.append(h('p', null,
          `Con ${fmt.num(scale.faltan, 3)} ${flow.unit} más bajas al siguiente precio y ahorras ${best.oferta.moneda === 'USD' ? 'USD ' + fmt.num(scale.ahorroPorUnidad, 2) : unitCost(scale.ahorroPorUnidad)} por unidad.`));
        const currentChoice = () => valid.find(r => r.oferta.id === flow.selected) || best;
        controls.append(
          PP.btn('Guardar como decisión', () => {
            const selection = currentChoice();
            saveDecision(valid, selection, reason, ctx.trm);
          }, 'primary'),
          PP.btn('Simular', () => PP.goWith('escenarios', {
            plantilla: 'volumen', oferta: currentChoice().oferta.id, cantidad: flow.quantity
          }), 'soft')
        );
      } else {
        recommendation.append(h('h2', null, 'No hay un costo calculable para esta cantidad'),
          h('p', null, 'Revisa el pedido mínimo de las ofertas o pide una cotización.'));
      }
      controls.append(PP.btn('Pegar otra cotización', () => PP.pegarCotizacion({ producto: flow.product, onSaved: () => draw(root) }), 'soft'),
        PP.btn('Pedir cotización', () => quote(root, true), best ? 'soft' : 'primary'),
        PP.btn('Volver', () => { flow.step = 2; draw(root); }, 'ghost'));
    }
    updateChange();
    updateResults();
    PP.append(body, [recommendation, chips,
      units.length > 1 && PP.field({ label: 'Unidad de la oferta', type: 'select', options: units,
        value: flow.unit, onchange: e => { flow.unit = e.target.value; flow.selected = null; draw(root); } }),
      h('div', { class: 'cp-range' }, muted('Cantidad para comparar'), rangeLabel, range,
        flow.quantity < low && muted('La cantidad inicial puede quedar por debajo del pedido mínimo.')),
      changeLine, status, table, controls]);
  }

  function draw(root) {
    const body = h('div', { class: 'cp-body' });
    PP.clear(root).append(h('ol', { class: 'cp-steps', 'aria-label': 'Pasos de compra' },
      ['Qué y cuánto', 'Dónde y cuándo', 'Resultado'].map((label, i) => h('li',
        { 'aria-current': flow.step === i + 1 ? 'step' : undefined },
        h('span', null, i + 1), label))), body);
    if (flow.step === 1) drawNeed(root, body);
    else if (flow.step === 2) drawDelivery(root, body);
    else drawResult(root, body);
  }

  PP.register({
    id: 'comprar', title: 'Comprar en volumen', icon: 'box', group: 'decidir', order: 1,
    desc: 'Compara por costo total puesto en tu bodega',
    render(el) {
      const company = PP.co();
      if (!flow || flow.company !== company.id) {
        const priority = company.perfil?.prioridad;
        // Cantidad inicial útil: la mayor de las compras mínimas, para que todas las ofertas entren en la comparación.
        const product = company.perfil?.compra?.[0] || '';
        const mins = offersFor(product).map(minimum).filter(Number.isFinite);
        flow = {
          company: company.id, step: 1, product,
          quantity: mins.length ? Math.max(...mins) : 100, unit: '', destination: company.city || '', date: PP.addDays(PP.today(), 15),
          priority: Object.hasOwn(priorities, priority) ? priority : 'equilibrado'
        };
      }
      // Desde una alerta («Revisar oferta»): abrir directo el resultado de ese producto.
      if (PP.intent?.producto) {
        const mins = offersFor(PP.intent.producto).map(minimum).filter(Number.isFinite);
        Object.assign(flow, { product: PP.intent.producto, step: 3, quantity: mins.length ? Math.max(...mins) : flow.quantity, selected: null });
        PP.intent = null;
      }
      const root = h('section', { class: 'cp-flow', 'aria-label': 'Comprar en volumen' });
      el.append(root);
      draw(root);
    }
  });
})();
