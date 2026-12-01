/* Panorama · simulación mensual del negocio. */
(function () {
  'use strict';
  const DRIVERS = [
    { key: 'sales', label: 'Clientes / ventas', char: 'cliente' },
    { key: 'price', label: 'Precio de venta', char: 'precio' },
    { key: 'usd', label: 'Dólar', char: 'dolar' },
    { key: 'freight', label: 'Transporte', char: 'camion' },
    { key: 'fixed', label: 'Gastos fijos', char: 'arriendo' },
    { key: 'cost', label: 'Costo de proveedores', char: 'proveedor' }
  ];
  const EVENTS = [
    { id: 'dolar', title: 'Sube el dólar', line: 'Tu próximo pedido importado cuesta más pesos.', char: 'dolar', deltas: { usd: 12 } },
    { id: 'competencia', title: 'Competencia al lado', line: 'Abren otro negocio en tu cuadra.', char: 'competidor', deltas: { sales: -12 } },
    { id: 'paro', title: 'Paro de transporte', line: 'Llegan menos pedidos y el flete sube.', char: 'camion', deltas: { freight: 30, sales: -8 } },
    { id: 'diciembre', title: 'Llegó diciembre', line: 'Más familias vienen por sus regalos.', char: 'cliente', deltas: { sales: 25 } },
    { id: 'arriendo', title: 'Renuevas el arriendo', line: 'El dueño del local sube el canon.', char: 'arriendo', deltas: { fixed: 5 } },
    { id: 'insumos', title: 'Insumos más caros', line: 'Tu proveedor nacional ajusta la lista de precios.', char: 'proveedor', deltas: { cost: 8 } },
    { id: 'precios', title: 'Ajustas tus precios', line: 'Cobras más y algunos clientes compran menos.', char: 'precio', deltas: { price: 8, sales: -5 } },
    { id: 'lluvias', title: 'Aguacero en carretera', line: 'Un derrumbe obliga al camión a dar la vuelta.', char: 'clima', deltas: { freight: 15, sales: -3 } },
    { id: 'redes', title: 'Campaña en redes', line: 'Tu video trae pedidos de otros barrios.', char: 'cliente', deltas: { sales: 10 } },
    { id: 'contrato', title: 'Pierdes un contrato', line: 'Un cliente grande deja de hacer pedidos.', char: 'cliente', deltas: { sales: -22 } }
  ];

  function baseFromData() {
    // Empresa de demostración: base coherente del sector (los productos y movimientos de ejemplo no cuadran entre sí).
    if (PP.db().demo) return { ...PP.demo.base(PP.co().sector), empty: false, trm: Math.round(PP.live.trmNow()) };
    const base = { units: 0, price: 0, cost: 0, usdShare: 0, ship: 0, fixed: 0 };
    const products = PP.db().products.filter(p => p.price > 0 && p.monthlySales > 0);
    if (products.length) {
      const units = PP.sum(products, p => p.monthlySales);
      base.units = Math.round(units);
      base.price = Math.round(PP.sum(products, p => p.price * p.monthlySales) / units);
      base.cost = Math.round(PP.sum(products, p => (p.cost || 0) * p.monthlySales) / units);
    }
    const { avgExpense } = PP.metrics.finance();
    const purchases = base.units * base.cost;
    if (Number.isFinite(avgExpense) && avgExpense > purchases) {
      base.fixed = Math.round(avgExpense - purchases);
    }
    return { ...base, empty: !base.units && !base.price, trm: Math.round(PP.live.trmNow()) };
  }

  function combine(eventIds = [], manual = {}) {
    const active = EVENTS.filter(event => eventIds.includes(event.id));
    const deltas = {};
    for (const { key } of DRIVERS) {
      const total = active.reduce((sum, event) => sum + (event.deltas[key] || 0), Number(manual[key]) || 0);
      deltas[key] = PP.clamp(total, -80, 200);
    }
    return deltas;
  }

  const factor = (deltas, key) => 1 + (deltas[key] || 0) / 100;
  function evaluate(base, deltas = {}) {
    const units = base.units * factor(deltas, 'sales');
    const price = base.price * factor(deltas, 'price');
    const imported = base.cost * (base.usdShare / 100);
    const unitCost = (base.cost - imported) * factor(deltas, 'cost') + imported * factor(deltas, 'usd');
    const revenue = units * price, cogs = units * unitCost;
    const freight = units * base.ship * factor(deltas, 'freight');
    const fixed = base.fixed * factor(deltas, 'fixed');
    const profit = revenue - cogs - freight - fixed;
    return { units, price, unitCost, revenue, cogs, freight, fixed, profit, margin: revenue ? profit / revenue * 100 : NaN };
  }

  const actions = {
    sales: 'Contacta a quienes dejaron de comprar y pregúntales qué necesitan.',
    price: 'Revisa qué descuentos puedes reducir sin perder pedidos.',
    usd: 'Pide una cotización en pesos para los insumos importados.',
    freight: 'Agrupa pedidos por zona y cotiza un solo despacho.',
    fixed: 'Revisa los contratos mensuales y renegocia el gasto más alto.',
    cost: 'Cotiza los mismos insumos con otro proveedor nacional.'
  };
  const headlines = {
    feliz: 'Tu negocio gana más este mes.',
    tranquilo: 'Tu ganancia se mantiene cerca de la de hoy.',
    preocupado: 'Tu negocio tiene poco espacio para asumir más gastos.',
    apuros: 'Este mes los ingresos no alcanzan para cubrir los gastos.'
  };
  function scene(base, deltas = {}) {
    const result = evaluate(base, deltas), baseResult = evaluate(base);
    const profit = result.profit, diff = profit - baseResult.profit;
    const diffPct = baseResult.profit ? diff / Math.abs(baseResult.profit) * 100 : NaN;
    let mood = 'tranquilo';
    if (profit < 0) mood = 'apuros';
    else if (diffPct < -10 || result.margin < 5) mood = 'preocupado';
    else if (diffPct >= 8) mood = 'feliz';

    // Cuánto recuperaría el negocio al revertir solo ese cambio.
    const tips = DRIVERS.filter(({ key }) => deltas[key])
      .map(driver => ({ driver, recovery: evaluate(base, { ...deltas, [driver.key]: 0 }).profit - profit }))
      .filter(row => row.recovery > 0)
      .sort((a, b) => b.recovery - a.recovery)
      .slice(0, 2)
      .map(({ driver }) => ({
        char: driver.char,
        text: driver.key === 'sales' && deltas.sales > 0
          ? 'Revisa el costo por unidad antes de aceptar más pedidos.'
          : actions[driver.key]
      }));
    const contribution = result.price - result.unitCost - base.ship * factor(deltas, 'freight');
    const variation = (key, scale = 100) => PP.clamp((deltas[key] || 0) / scale, -1, 1);
    return {
      result, baseResult, profit, diff, diffPct, mood,
      customers: base.units > 0 ? PP.clamp(Math.round(4 * result.units / base.units), 0, 8) : 0,
      truck: variation('freight'), dollar: variation('usd', 50), tag: variation('price'),
      rent: variation('fixed'), supplier: variation('cost'),
      piggy: PP.clamp(profit / (2 * Math.max(baseResult.profit, 1)), 0, 1),
      breakEvenUnits: contribution > 0 ? Math.ceil(result.fixed / contribution) : Infinity,
      headline: headlines[mood], tips
    };
  }

  function tornado(base) {
    const profit = evaluate(base).profit;
    const impact = row => Math.max(Math.abs(row.up), Math.abs(row.down));
    return DRIVERS.map(driver => ({
      ...driver,
      up: evaluate(base, { [driver.key]: 10 }).profit - profit,
      down: evaluate(base, { [driver.key]: -10 }).profit - profit
    })).sort((a, b) => impact(b) - impact(a));
  }

  function list() {
    const data = PP.db();
    if (data.scenarios.some(row => Array.isArray(row.model?.scen))) {
      data.scenarios = data.scenarios.flatMap(row => {
        if (!Array.isArray(row.model?.scen)) return [row];
        return row.model.scen.map((old, index) => ({
          id: index === 0 ? row.id : PP.uid(), name: old.name, date: row.date,
          events: [], manual: Object.fromEntries(DRIVERS.map(({ key }) => [key, old[key] || 0])),
          base: { ...row.model.base }
        }));
      });
      PP.save();
    }
    return data.scenarios.map(({ id, name, date, events = [], manual = {}, values = {}, base }) => ({
      id, name, date, events: [...events], manual: { ...manual }, values: { ...values }, base: { ...base }
    }));
  }
  const store = {
    list,
    save({ id, name, events = [], manual = {}, values = {}, base }) {
      return PP.upsert('scenarios', {
        id, name, date: PP.today(), events: [...events], manual: { ...manual }, values: { ...values }, base: { ...base }
      }).id;
    },
    remove(id) { PP.remove('scenarios', id); }
  };

  /* ---------- Situaciones (simulador sencillo) ----------
     Cada situación pregunta UNA cifra en %. Solo se sugiere un valor cuando sale de un dato verificable
     (TRM oficial, inflación del Banco Mundial o los movimientos de la propia empresa); si no, el campo queda vacío. */
  const round1 = v => Math.round(v * 10) / 10;
  function suggestUsd() {
    const data = PP.live.trm(), p = data.points.slice(-260);
    if (p.length < 30) return null;
    let best = 0, from = null, to = null;
    for (let i = 22; i < p.length; i++) {
      const ch = (p[i].value - p[i - 22].value) / p[i - 22].value * 100;
      if (ch > best) { best = ch; from = p[i - 22]; to = p[i]; }
    }
    if (best < 0.5) return null;
    return { value: round1(best), text: `La mayor subida del dólar en un mes durante el último año fue de ${round1(best).toLocaleString('es-CO')} % (del ${PP.fmt.dateShort(from.date)} al ${PP.fmt.dateShort(to.date)}).`, data };
  }
  function suggestInflation() {
    const data = PP.live.wb('inflacion'), last = data.points.at(-1);
    if (!last || !Number.isFinite(last.value)) return null;
    return { value: round1(last.value), text: `La inflación de Colombia en ${last.date} fue de ${round1(last.value).toLocaleString('es-CO')} %.`, data };
  }
  function suggestSeason() {
    const f = PP.metrics.finance(12), rows = f.rows.filter(r => r.income > 0);
    if (rows.length < 6) return null;
    const avg = PP.sum(rows, r => r.income) / rows.length, top = rows.reduce((a, b) => (b.income > a.income ? b : a));
    const pct = (top.income / avg - 1) * 100;
    if (pct < 3) return null;
    return { value: Math.round(pct), text: `En tu mejor mes (${PP.fmt.month(top.month)}) vendiste ${Math.round(pct)} % más que tu promedio.`, own: true, demo: !!PP.db().demo };
  }
  const SECTOR_TEXT = {
    agro: { temporada: ['Buena cosecha', 'Sale más producto para vender.'], menos: ['Mala cosecha o mal clima', 'Sale menos producto para vender.'], precio: ['Mejor precio de venta', 'Te pagan más por tu producto.'], proveedor: ['Suben los insumos', 'Abonos, semillas o empaques cuestan más.'] },
    manufactura: { proveedor: ['Sube la materia prima', 'Lo que usas para fabricar cuesta más.'], menos: ['Bajan los pedidos', 'Tus clientes piden menos.'] },
    alimentos: { temporada: ['Temporada alta', 'Fin de año, primas o fechas especiales.'], proveedor: ['Suben los ingredientes', 'Tus insumos cuestan más.'] },
    servicios: { menos: ['Pierdes un cliente', 'Un cliente deja de contratarte.'], temporada: ['Llegan más clientes', 'Consigues contratos nuevos.'], proveedor: ['Suben tus costos por servicio', 'Lo que pagas por cada servicio sube.'] },
    tecnologia: { menos: ['Pierdes un cliente', 'Un cliente cancela o no renueva.'], proveedor: ['Sube el costo de equipos o licencias', 'Lo que compras para vender cuesta más.'] },
    construccion: { proveedor: ['Suben los materiales', 'Cemento, acero o ferretería cuestan más.'], menos: ['Se frenan las obras', 'Bajan los contratos o se aplazan.'] },
    logistica: { flete: ['Sube el combustible y peajes', 'Mover cada envío te cuesta más.'], menos: ['Bajan los envíos', 'Tus clientes despachan menos.'] }
  };
  function situations(sector, base = {}) {
    const t = SECTOR_TEXT[sector] || {};
    const pick = (id, title, line) => (t[id] ? { title: t[id][0], line: t[id][1] } : { title, line });
    const list = [
      { id: 'dolar', char: 'dolar', good: false, ...pick('dolar', 'Sube el dólar', 'Lo que compras en dólares cuesta más pesos.'), question: '¿Cuánto sube el dólar?', apply: v => ({ usd: v }), suggest: suggestUsd, needs: base.usdShare > 0 ? '' : 'Solo te afecta si parte de tu costo es en dólares (en «Tu negocio hoy» está en 0 %).' },
      { id: 'inflacion', char: 'arriendo', good: false, ...pick('inflacion', 'Todo sube con la inflación', 'Arriendo, servicios e insumos nacionales suben.'), question: '¿Cuánto suben tus costos?', apply: v => ({ fixed: v, cost: v }), suggest: suggestInflation },
      { id: 'proveedor', char: 'proveedor', good: false, ...pick('proveedor', 'Tu proveedor sube precios', 'Cada producto te cuesta más.'), question: '¿Cuánto sube tu costo?', apply: v => ({ cost: v }) },
      { id: 'flete', char: 'camion', good: false, ...pick('flete', 'Sube el transporte', 'Enviar cada pedido cuesta más.'), question: '¿Cuánto sube el flete?', apply: v => ({ freight: v }), needs: base.ship > 0 ? '' : 'Solo te afecta si pagas flete por unidad (en «Tu negocio hoy» está en $0).' },
      { id: 'menos', char: 'competidor', good: false, ...pick('menos', 'Vendes menos', 'Llega competencia o pierdes clientes.'), question: '¿Cuánto bajan tus ventas?', apply: v => ({ sales: -v }) },
      { id: 'temporada', char: 'cliente', good: true, ...pick('temporada', 'Vendes más', 'Temporada alta, una campaña o clientes nuevos.'), question: '¿Cuánto suben tus ventas?', apply: v => ({ sales: v }), suggest: suggestSeason },
      { id: 'precio', char: 'precio', good: true, ...pick('precio', 'Subes tus precios', 'Cobras más por cada venta.'), question: '¿Cuánto subes el precio?', apply: v => ({ price: v }) },
      { id: 'descuento', char: 'duenio', good: false, ...pick('descuento', 'Bajas tus precios', 'Haces descuentos para vender más.'), question: '¿Cuánto bajas el precio?', apply: v => ({ price: -v }) }
    ];
    return list.map(s => ({ ...s, suggestion: s.suggest ? s.suggest() : null }));
  }
  /** values: {situationId: %}. Devuelve los deltas sumados y el efecto de cada situación por separado. */
  function fromValues(base, values = {}, sector) {
    const all = situations(sector, base), deltas = {}, parts = [], baseProfit = evaluate(base).profit;
    for (const s of all) {
      const v = Number(values[s.id]);
      if (!Number.isFinite(v) || v === 0) continue;
      const d = s.apply(v);
      for (const [k, x] of Object.entries(d)) deltas[k] = PP.clamp((deltas[k] || 0) + x, -80, 200);
      parts.push({ id: s.id, char: s.char, title: s.title, value: v, effect: evaluate(base, d).profit - baseProfit });
    }
    return { deltas, parts };
  }
  /** De dónde sale cada número de la base. */
  function origins(base) {
    const d = PP.db();
    if (d.demo) return Object.fromEntries(Object.keys(base).map(k => [k, 'ejemplo']));
    const sell = d.products.filter(p => p.price > 0 && p.monthlySales > 0);
    const f = PP.metrics.finance();
    return { units: sell.length ? 'inventario' : '', price: sell.length ? 'inventario' : '', cost: sell.length ? 'inventario' : '', fixed: Number.isFinite(f.avgExpense) ? 'movimientos' : '', usdShare: '', ship: '' };
  }

  PP.scen = { DRIVERS, EVENTS, baseFromData, combine, evaluate, scene, tornado, store, situations, fromValues, origins };
})();
