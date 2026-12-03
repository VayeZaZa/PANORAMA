/* Panorama Pro · Dólar y divisas: TRM en vivo, costo real de importar y alertas. */
(function () {
  'use strict';
  const { h, icon, fmt } = PP;
  let tab = 'hoy', range = 66;
  let sim = null;

  function today(el) {
    const T = PP.live.trm(), p = T.points;
    if (!p.length) return el.append(PP.card(null, null, PP.empty({ art: PPArt.divisas, title: 'Sin datos de TRM', text: 'Revisa tu conexión a internet y presiona actualizar.' })));
    const last = p[p.length - 1], prev = p[p.length - 2] || last, m = p.slice(-22), y = p.slice(-260);
    const chDay = ((last.value - prev.value) / prev.value) * 100, chM = ((last.value - m[0].value) / m[0].value) * 100;
    const mn = Math.min(...y.map(x => x.value)), mx = Math.max(...y.map(x => x.value));
    const rets = m.slice(1).map((x, i) => Math.log(x.value / m[i].value));
    const vol = Math.sqrt(PP.sum(rets, r => r * r) / Math.max(1, rets.length)) * Math.sqrt(252) * 100;
    el.append(h('div', { class: 'grid g2' },
      PP.kpi({ label: 'Última TRM disponible', value: fmt.cop(last.value), icon: 'dollar', tone: 'blue', delta: { value: chDay, suffix: ' % vs. anterior', invert: true }, sub: fmt.date(last.date) }),
      PP.kpi({ label: 'Cambio en ' + m.length + ' registros', value: (chM > 0 ? '+' : '') + fmt.pct(chM), icon: chM > 0 ? 'up' : 'down', tone: chM > 0 ? 'amber' : '', sub: fmt.date(m[0].date) + ' · ' + fmt.cop(m[0].value) })));
    const chart = h('div');
    const seg = PP.seg([[22, '1 mes'], [66, '3 meses'], [130, '6 meses'], [400, 'Todo']], range, v => { range = v; draw(); });
    const draw = () => PP.chart.line(chart, { series: [{ name: 'TRM', values: p.slice(-range).map(x => ({ x: x.date, y: x.value })) }], yFmt: fmt.cop, xFmt: (v, full) => (full ? fmt.date(v) : fmt.dateShort(v)), height: 280, refLines: [PP.db().prefs.trmAlertHigh && { y: PP.db().prefs.trmAlertHigh, label: 'Tu alerta alta', color: 'var(--bad)' }, PP.db().prefs.trmAlertLow && { y: PP.db().prefs.trmAlertLow, label: 'Tu meta de compra', color: 'var(--good)' }].filter(Boolean) });
    const dep = PP.co().usd || 'aveces';
    const msg = chM > 1.5 ? `El dólar viene subiendo. ${dep === 'mucho' ? 'Como dependes mucho de él, considera cerrar compras grandes pronto o pactar precios en pesos.' : 'Si tienes compras en USD pendientes, revisa si conviene adelantarlas.'}`
      : chM < -1.5 ? `El dólar viene bajando: tus compras en USD salen más baratas. ${dep !== 'poco' ? 'Puede ser un buen momento para anticipar inventario importado.' : ''}`
      : 'El dólar está relativamente estable. Buen momento para planear compras sin presión.';
    el.append(h('div', { class: 'callout mt ' + (chM > 1.5 ? 'warn' : 'good') }, icon('bulb'), h('span', null, h('strong', null, 'Para ti: '), msg, ' Cada US$1.000 equivalen a ' + fmt.cop(last.value * 1000) + '.')));
    el.append(h('div', { class: 'mt' }, PP.card('Cómo se ha movido', T.source, chart, seg)));
    el.append(h('div', { class: 'stack mt' }, PP.fold('Mínimos, máximos y otras monedas', box => box.append(
      h('p', { class: 'small' }, 'En ' + y.length + ' registros el dólar estuvo entre ' + fmt.cop(mn) + ' y ' + fmt.cop(mx) + '. Volatilidad anualizada: ' + fmt.pct(vol) + (vol > 12 ? ' (alta: conviene asegurar tus compras).' : ' (moderada).')), h('div', { class: 'mt-s' }, others())), { icon: 'globe' })));
    requestAnimationFrame(draw);
  }

  function others() {
    const F = PP.live.fx(), r = F.rates;
    if (!r || !r.COP) return PP.card('Otras monedas', 'Requiere conexión', h('p', { class: 'muted small' }, 'Sin datos de mercado por ahora.'));
    const list = [['EUR', 'Euro'], ['GBP', 'Libra'], ['MXN', 'Peso mexicano'], ['BRL', 'Real brasileño'], ['PEN', 'Sol peruano'], ['CNY', 'Yuan chino']];
    return PP.card('Otras monedas', 'Pesos por unidad · referencia de mercado', PP.table([{ label: 'Moneda', render: x => x[1] + ' (' + x[0] + ')' }, { label: 'COP', cls: 'r', render: x => fmt.cop(r.COP / r[x[0]]) }], list.filter(x => Number.isFinite(r[x[0]]) && r[x[0]] > 0)), PP.live.citation(F));
  }

  /* ---------- Simulador de importación ---------- */
  function calc(s, trmV) {
    const trm = trmV ?? s.trm;
    const fob = s.fob || 0, freight = s.freight || 0, ins = fob * (s.insPct || 0) / 100;
    const cifUsd = fob + freight + ins, cif = cifUsd * trm;
    const duty = cif * (s.duty || 0) / 100, vat = (cif + duty) * (s.vat || 0) / 100;
    const local = (s.customs || 0) + (s.inland || 0);
    const total = cif + duty + local + (s.vatRecoverable ? 0 : vat);
    const unit = s.units > 0 ? total / s.units : NaN;
    const margin = s.price > 0 ? ((s.price - unit) / s.price) * 100 : NaN;
    return { trm, fob, freight, ins, cifUsd, cif, duty, vat, local, total, unit, margin, cash: cif + duty + vat + local };
  }
  function breakEven(s, target = 0) {
    // unit(trm) = (a*trm + b)/units  →  resolver para precio*(1-target)
    if (!(s.price > 0) || !(s.units > 0)) return NaN;
    const c1 = calc(s, 1), c0 = calc(s, 0);
    const a = c1.total - c0.total, b = c0.total;
    const goal = s.price * (1 - target / 100) * s.units;
    return a > 0 ? (goal - b) / a : NaN;
  }

  function importer(el) {
    const trmNow = PP.live.trmNow();
    if (!sim) sim = { name: '', units: 1000, fob: 8500, freight: 1200, insPct: 0.5, duty: 10, vat: 19, vatRecoverable: true, customs: 1800000, inland: 650000, price: 65000, localPrice: NaN, trm: Math.round(trmNow) };
    const res = h('div');
    const f = h('form', { class: 'stack', onsubmit: e => e.preventDefault() });
    const num = (label, key, opt = {}) => PP.field({ label, name: key, type: 'number', value: Number.isFinite(sim[key]) ? sim[key] : '', min: 0, oninput: e => { sim[key] = e.target.value === '' ? NaN : Number(e.target.value); upd(); }, ...opt });
    let t; const upd = () => { clearTimeout(t); t = setTimeout(() => out(res), 100); };
    f.append(
      PP.field({ label: 'Nombre de la simulación', name: 'name', value: sim.name, oninput: e => (sim.name = e.target.value) }),
      h('h4', { class: 'small muted', style: { textTransform: 'uppercase', letterSpacing: '1px' } }, 'En el exterior (US$)'),
      h('div', { class: 'form-grid two' }, num('Valor mercancía FOB', 'fob', { prefix: 'US$', hint: 'Lo que pagas al proveedor' }), num('Unidades', 'units', { suffix: 'und' }), num('Flete internacional', 'freight', { prefix: 'US$' }), num('Seguro', 'insPct', { suffix: '% FOB' })),
      h('h4', { class: 'small muted', style: { textTransform: 'uppercase', letterSpacing: '1px' } }, 'En Colombia'),
      h('div', { class: 'form-grid two' }, num('Arancel', 'duty', { suffix: '%', hint: 'Según subpartida arancelaria' }), num('IVA', 'vat', { suffix: '%' }),
        num('Agenciamiento y puerto', 'customs', { prefix: '$', hint: 'Agencia de aduanas, bodegaje, etc.' }), num('Transporte interno', 'inland', { prefix: '$', hint: 'Puerto → tu bodega (ver Envíos)' })),
      h('label', { class: 'row small' }, h('input', { type: 'checkbox', checked: sim.vatRecoverable, onchange: e => { sim.vatRecoverable = e.target.checked; upd(); } }), 'El IVA es descontable (soy responsable de IVA): no lo sumo al costo'),
      h('h4', { class: 'small muted', style: { textTransform: 'uppercase', letterSpacing: '1px' } }, 'Para decidir'),
      h('div', { class: 'form-grid two' }, num('TRM de cálculo', 'trm', { prefix: '$', hint: 'Última disponible: ' + fmt.cop(trmNow) }), num('Precio de venta unitario', 'price', { prefix: '$' }),
        num('Precio proveedor local (opcional)', 'localPrice', { prefix: '$', span: 'span-2', hint: 'Para comparar importar vs. comprar en Colombia' })));
    el.append(h('div', { class: 'grid g-side', style: { alignItems: 'start' } }, PP.card('Datos de la importación', 'Valores de ejemplo: cámbialos por los tuyos', f), res));
    out(res);
  }

  function out(box) {
    PP.clear(box);
    const s = sim, r = calc(s);
    if (!(s.units > 0) || !(s.fob > 0) || !(s.trm > 0)) return box.append(PP.card(null, null, PP.empty({ art: PPArt.divisas, title: 'Completa FOB, unidades y TRM', text: 'Calcularemos el costo real puesto en tu bodega y a qué dólar dejas de ganar.' })));
    const be = breakEven(s, 0), beT = breakEven(s, 20);
    box.append(PP.source({ name: 'Supuestos del simulador de importación', kind: 'estimado' }), h('div', { class: 'grid g3' },
      PP.kpi({ label: 'Costo unitario puesto en bodega', value: fmt.cop(r.unit), icon: 'box', sub: 'vs. FOB ' + fmt.cop((s.fob * s.trm) / s.units) }),
      PP.kpi({ label: 'Margen por unidad', value: Number.isFinite(r.margin) ? fmt.pct(r.margin) : '—', icon: 'chart', tone: r.margin < 0 ? 'red' : r.margin < 15 ? 'amber' : '', sub: s.price ? 'Ganas ' + fmt.cop(s.price - r.unit) + ' por unidad' : 'Escribe el precio de venta' }),
      PP.kpi({ label: 'Caja necesaria', value: fmt.copShort(r.cash), icon: 'wallet', tone: 'blue', sub: s.vatRecoverable ? 'Incluye IVA que luego descuentas' : 'Total desembolso' })));
    const comp = h('div');
    box.append(PP.card('¿De qué está hecho el costo?', 'Composición del costo total: ' + fmt.cop(r.total), comp));
    requestAnimationFrame(() => PP.chart.stack(comp, { items: [{ label: 'Mercancía', value: r.fob * r.trm }, { label: 'Flete int.', value: r.freight * r.trm }, { label: 'Seguro', value: r.ins * r.trm }, { label: 'Arancel', value: r.duty }, { label: 'Aduana y transporte', value: r.local }, ...(s.vatRecoverable ? [] : [{ label: 'IVA', value: r.vat }])], fmt: fmt.cop, height: 26 }));
    // Decisión clave
    const notes = [];
    if (Number.isFinite(be)) notes.push(h('div', { class: 'insight' }, h('span', { class: 'bubble red' }, icon('target')), h('div', null, h('strong', null, `Dejas de ganar si el dólar llega a ${fmt.cop(be)}`), h('p', null, be > s.trm ? `Tienes un colchón de ${fmt.cop(be - s.trm)} (${fmt.pct(((be - s.trm) / s.trm) * 100)}) sobre la TRM de cálculo.` : 'Con esta TRM ya estás perdiendo dinero: sube el precio o negocia el FOB.'))));
    if (Number.isFinite(beT)) notes.push(h('div', { class: 'insight' }, h('span', { class: 'bubble amber' }, icon('flag')), h('div', null, h('strong', null, `Para mantener 20 % de margen, TRM máxima ${fmt.cop(beT)}`), h('p', null, 'Útil para fijar tu alerta de dólar o negociar una cobertura con tu banco.'))));
    if (s.localPrice > 0) {
      const diff = s.localPrice - r.unit;
      const c1 = calc(s, 1), c0 = calc(s, 0), trmLocal = (s.localPrice * s.units - c0.total) / (c1.total - c0.total);
      notes.push(h('div', { class: 'insight' }, h('span', { class: 'bubble ' + (diff > 0 ? '' : 'amber') }, icon('swap')), h('div', null,
        h('strong', null, diff > 0 ? `Importar sale ${fmt.cop(diff)} más barato por unidad` : `Comprar local sale ${fmt.cop(-diff)} más barato por unidad`),
        h('p', null, `En total: ${fmt.cop(Math.abs(diff) * s.units)}. ${Number.isFinite(trmLocal) && trmLocal > 0 ? `El punto donde ambas opciones cuestan igual es un dólar de ${fmt.cop(trmLocal)}.` : ''} Considera también tiempos de entrega y anticipos.`))));
    }
    notes.push(h('div', { class: 'insight' }, h('span', { class: 'bubble blue' }, icon('info')), h('div', null, h('strong', null, 'El arancel se calcula sobre el valor CIF'), h('p', null, `CIF = FOB + flete + seguro = US$${fmt.num(r.cifUsd, 2)} (${fmt.cop(r.cif)}). El IVA se calcula sobre CIF + arancel. Confirma la subpartida con tu agente de aduanas.`))));
    box.append(PP.card('Lo que esto significa para tu decisión', null, h('div', { class: 'insights' }, notes)));
    // Sensibilidad
    const steps = [-15, -10, -5, 0, 5, 10, 15];
    const rows = steps.map(k => { const tv = s.trm * (1 + k / 100), c = calc(s, tv); return { k, trm: tv, unit: c.unit, margin: c.margin, total: c.total }; });
    const ch = h('div');
    box.append(PP.card('¿Y si el dólar cambia?', 'Costo unitario según la TRM (±15 %)', h('div', null, ch, h('div', { class: 'mt' }, PP.table([
      { label: 'Escenario', render: x => (x.k === 0 ? 'TRM de cálculo' : (x.k > 0 ? 'Dólar +' : 'Dólar ') + x.k + ' %') }, { label: 'TRM', cls: 'r', render: x => fmt.cop(x.trm) }, { label: 'Costo unitario', cls: 'r', render: x => fmt.cop(x.unit) },
      { label: 'Margen', cls: 'r', render: x => Number.isFinite(x.margin) ? h('span', { style: { color: x.margin < 0 ? 'var(--bad)' : x.margin < 15 ? 'var(--warn)' : 'var(--good)', fontWeight: 700 } }, fmt.pct(x.margin)) : '—' }
    ], rows, { rowClass: x => (x.k === 0 ? 'win' : '') })))));
    requestAnimationFrame(() => PP.chart.line(ch, { series: [{ name: 'Costo unitario', values: rows.map(x => ({ x: fmt.cop(x.trm), y: x.unit })) }], yFmt: fmt.cop, height: 220, area: false, refLines: [s.price > 0 && { y: s.price, label: 'Precio de venta', color: 'var(--good)' }, s.localPrice > 0 && { y: s.localPrice, label: 'Proveedor local', color: 'var(--c3)' }].filter(Boolean) }));
    box.append(h('div', { class: 'row mt no-print' },
      PP.btn('Guardar simulación', () => { PP.upsert('imports', { ...sim, id: sim.id, date: PP.today(), unit: r.unit, margin: r.margin, total: r.total, breakEven: be }); sim.id = PP.db().imports[0].id; PP.toast('Simulación guardada'); PP.render(); }, 'primary sm', 'check'),
      PP.btn('Excel', () => exportSim(r, rows, be), 'ghost sm', 'sheet'),
      PP.enabled().some(m => m.id === 'decisiones') ? PP.btn('Registrar decisión', () => PP.decide({ title: 'Cómo conseguir ' + (s.name || 'el producto'), context: `FOB US$${fmt.num(s.fob, 2)}, ${s.units} und, TRM ${fmt.cop(s.trm)}. Si el dólar pasa de ${fmt.cop(be)} deja de convenir.`, options: [{ name: 'Importar', value: Math.round(r.unit) }, ...(s.localPrice > 0 ? [{ name: 'Comprar local', value: Math.round(s.localPrice) }] : [])], optUnit: 'COP', chosen: s.localPrice > 0 && s.localPrice <= r.unit ? 'Comprar local' : 'Importar', metric: { label: 'Costo por unidad', unit: 'COP', better: 'lower' }, source: 'Divisas' }), 'ghost sm', 'notebook') : null));
    const saved = PP.db().imports;
    if (saved.length) box.append(PP.card('Simulaciones guardadas', null, PP.table([{ label: 'Nombre', key: 'name' }, { label: 'Fecha', render: x => fmt.date(x.date) }, { label: 'TRM', cls: 'r', render: x => fmt.cop(x.trm) }, { label: 'Costo und.', cls: 'r', render: x => fmt.cop(x.unit) }, { label: 'Margen', cls: 'r', render: x => fmt.pct(x.margin) },
      { label: '', cls: 'acts', render: x => h('span', null, h('button', { class: 'btn sm ghost', type: 'button', onclick: () => { sim = { ...x }; PP.render(); } }, 'Abrir'), h('button', { class: 'btn icon sm ghost', type: 'button', 'aria-label': 'Eliminar', onclick: () => { PP.remove('imports', x.id); if (sim.id === x.id) sim.id = undefined; PP.render(); } }, icon('trash'))) }], saved)));
  }
  function exportSim(r, rows, be) {
    const s = sim;
    PP.exp.xlsx('importacion-' + PP.exp.slug(s.name), [
      { name: 'Resumen', title: s.name, subtitle: PP.co().name + ' · TRM ' + fmt.cop(s.trm), columns: [{ label: 'Concepto', key: 'k', width: 34 }, { label: 'Valor', key: 'v', type: 'money', width: 18 }],
        rows: [{ k: 'Mercancía (FOB × TRM)', v: r.fob * r.trm }, { k: 'Flete internacional', v: r.freight * r.trm }, { k: 'Seguro', v: r.ins * r.trm }, { k: 'Valor CIF', v: r.cif }, { k: 'Arancel', v: r.duty }, { k: 'IVA' + (s.vatRecoverable ? ' (descontable)' : ''), v: r.vat }, { k: 'Agenciamiento y transporte', v: r.local }, { k: 'Costo total', v: r.total }, { k: 'Costo unitario', v: r.unit }, { k: 'Precio de venta', v: s.price }, { k: 'TRM de equilibrio', v: be }] },
      { name: 'Sensibilidad TRM', columns: [{ label: 'Variación %', key: 'k', type: 'number' }, { label: 'TRM', key: 'trm', type: 'money' }, { label: 'Costo unitario', key: 'unit', type: 'money' }, { label: 'Margen', key: 'margin', type: 'pct' }], rows }
    ]);
    PP.toast('Excel generado');
  }

  /* ---------- Conversor y alertas ---------- */
  function tools(el) {
    const trm = PP.live.trmNow(), pr = PP.db().prefs;
    const usdOut = h('strong', { class: 'num', style: { fontSize: '28px' } }), copOut = h('strong', { class: 'num', style: { fontSize: '28px' } });
    const usd = PP.field({ label: 'Dólares', name: 'usd', type: 'number', value: 1000, prefix: 'US$', oninput: e => (usdOut.textContent = fmt.cop(Number(e.target.value) * trm)) });
    const cop = PP.field({ label: 'Pesos', name: 'cop', type: 'number', value: 1000000, prefix: '$', oninput: e => (copOut.textContent = fmt.usd(Number(e.target.value) / trm)) });
    usdOut.textContent = fmt.cop(1000 * trm); copOut.textContent = fmt.usd(1e6 / trm);
    const af = h('form', { class: 'form-grid two' },
      PP.field({ label: 'Avísame si el dólar sube de', name: 'trmAlertHigh', type: 'number', value: pr.trmAlertHigh || '', prefix: '$' }),
      PP.field({ label: 'Avísame si baja de (meta de compra)', name: 'trmAlertLow', type: 'number', value: pr.trmAlertLow || '', prefix: '$' }));
    el.append(h('div', { class: 'grid g2' },
      PP.card('Conversor rápido', 'Con TRM ' + fmt.cop(trm), h('div', { class: 'stack' }, usd, h('div', { class: 'callout' }, icon('swap'), h('span', null, 'Equivale a ', usdOut)), cop, h('div', { class: 'callout' }, icon('swap'), h('span', null, 'Equivale a ', copOut)))),
      PP.card('Alertas del dólar', 'Aparecerán en Inicio y en la gráfica', h('div', { class: 'stack' }, af, h('div', { class: 'row' }, PP.btn('Guardar alertas', () => { const v = PP.read(af); pr.trmAlertHigh = v.trmAlertHigh || null; pr.trmAlertLow = v.trmAlertLow || null; PP.save(); PP.toast('Alertas guardadas'); }, 'primary', 'check')),
        h('p', { class: 'small muted' }, 'Tip: usa como alerta alta la «TRM máxima para mantener margen» que calcula el simulador de importación.')))));
  }

  PP.register({
    id: 'divisas', title: 'Dólar', icon: 'dollar', group: 'dinero', order: 1, desc: 'TRM en vivo, importaciones y alertas', live: ['trm', 'fx'],
    render(el) {
      if (PP.intent === 'import') tab = 'importar';
      el.append(PP.hero({ title: 'Dólar', text: 'La última TRM disponible y cuánto te cuesta de verdad importar.', art: PPArt.divisas,
        actions: [PP.btn('Actualizar TRM', () => { PP.live.refreshAll(); PP.toast('Consultando la TRM oficial…'); }, 'soft', 'refresh')] }));
      const tabs = h('div', { class: 'tabs', role: 'tablist' }), body = h('div');
      [['hoy', 'Dólar hoy', 'chart'], ['importar', 'Costo de importación', 'box'], ['herramientas', 'Conversor y alertas', 'swap']].forEach(([id, l, ic]) => tabs.append(h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === id), onclick: () => { tab = id; PP.render(); } }, icon(ic, 'sm'), l)));
      el.append(tabs, PP.live.citation(PP.live.trm()), body);
      ({ hoy: today, importar: importer, herramientas: tools })[tab](body);
    }
  });
})();
