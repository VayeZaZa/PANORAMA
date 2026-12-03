/* Panorama Pro · sectores y datos de demostración (siempre identificados como ejemplo). */
(function () {
  'use strict';
  PP.SECTORS = [
    ['comercio', 'Comercio y distribución', 'Tiendas, mayoristas, e-commerce', 'box'],
    ['manufactura', 'Manufactura e industria', 'Fábricas, talleres, transformación', 'building'],
    ['cafe', 'Café', 'Caficultores, cooperativas, trilla y exportación', 'leaf'],
    ['cacao', 'Cacao', 'Productores, acopio y chocolatería', 'leaf'],
    ['agro', 'Agro y campo', 'Cultivos, frutas, ganadería y cooperativas', 'leaf'],
    ['alimentos', 'Alimentos y restaurantes', 'Cocinas, panaderías, catering', 'star'],
    ['servicios', 'Servicios profesionales', 'Consultoría, salud, educación', 'users'],
    ['tecnologia', 'Tecnología', 'Software, hardware, soporte', 'layers'],
    ['construccion', 'Construcción', 'Obras, materiales, ferretería', 'cube'],
    ['logistica', 'Transporte y logística', 'Mensajería, bodegas, flota', 'truck'],
    ['otro', 'Otro sector', 'Cuéntanos y lo adaptamos', 'compass']
  ];

  const demoOf = sector => T[sector] || T.comercio;
  const T = {
    comercio: {
      products: [['CAM-001', 'Camiseta algodón', 'Textil', 18000, 39000, 240, 60, 0.25, [30, 25, 3], 180], ['MOR-010', 'Morral urbano', 'Accesorios', 42000, 89000, 35, 20, 0.8, [45, 30, 15], 38], ['GOR-004', 'Gorra bordada', 'Accesorios', 9500, 25000, 12, 40, 0.15, [25, 20, 12], 95], ['TER-002', 'Termo acero 750 ml', 'Hogar', 21000, 48000, 90, 30, 0.45, [28, 9, 9], 70], ['AUD-007', 'Audífonos inalámbricos', 'Tecnología', 58000, 119000, 18, 15, 0.3, [18, 15, 7], 22]],
      suppliers: [['Textiles del Valle', 'Textil', 'cali', 4, 4, 5, 4, 8, '30 días'], ['Confecciones Andinas', 'Textil', 'medellin', 5, 4, 3, 4, 6, 'Contado'], ['Importadora Global (USD)', 'Tecnología', 'cartagena', 5, 3, 3, 3, 25, 'Anticipo 50 %'], ['Hogar Express', 'Hogar', 'bogota', 3, 5, 4, 5, 3, '15 días']],
      cats: [['Ventas', 'ingreso'], ['Arriendo', 'gasto'], ['Nómina', 'gasto'], ['Compras mercancía', 'gasto'], ['Fletes', 'gasto'], ['Publicidad', 'gasto'], ['Servicios', 'gasto']],
      income: 38000000, base: { units: 600, price: 52000, cost: 26000, usdShare: 35, ship: 2800, fixed: 9500000 }
    },
    agro: {
      products: [['CAF-EXC', 'Café pergamino seco', 'Café', 1450000, 1820000, 42, 10, 125, [80, 50, 30], 18], ['CAF-TOS', 'Café tostado 500 g', 'Café procesado', 14000, 32000, 320, 80, 0.55, [20, 12, 8], 260], ['CAC-001', 'Cacao en grano (kg)', 'Cacao', 9800, 13500, 900, 200, 1, [10, 10, 10], 650], ['PAN-001', 'Panela orgánica', 'Panela', 2600, 5200, 500, 150, 0.5, [15, 10, 5], 420]],
      suppliers: [['Cooperativa del Cauca', 'Café', 'popayan', 4, 5, 4, 5, 5, 'Contado'], ['Agroinsumos Huila', 'Insumos', 'neiva', 4, 4, 4, 3, 4, '30 días'], ['Empaques Kraft SAS', 'Empaques', 'cali', 4, 4, 5, 4, 7, '30 días'], ['Fertilizantes Importados (USD)', 'Insumos', 'buenaventura', 5, 3, 3, 3, 30, 'Anticipo']],
      cats: [['Venta café', 'ingreso'], ['Venta cacao', 'ingreso'], ['Jornales', 'gasto'], ['Fertilizantes', 'gasto'], ['Fletes', 'gasto'], ['Empaques', 'gasto'], ['Certificaciones', 'gasto']],
      income: 52000000, base: { units: 2400, price: 21000, cost: 13500, usdShare: 20, ship: 900, fixed: 14000000 }
    },
    // Productos: [sku, nombre, categoría, costo, precio, stock, mínimo, kg por unidad, [largo, ancho, alto] cm, ventas al mes, unidad]
    cafe: {
      products: [['CPS-125', 'Café pergamino seco', 'Café verde', 1890000, 2100000, 36, 10, 125, [90, 55, 35], 14, 'carga'], ['CEX-70', 'Café excelso para exportación', 'Café verde', 1180000, 1420000, 24, 8, 70, [80, 50, 30], 10, 'saco'],
        ['CTO-500', 'Café tostado en grano 500 g', 'Café tostado', 15500, 34000, 260, 80, 0.55, [20, 12, 8], 210, 'und'], ['CMO-250', 'Café molido 250 g', 'Café tostado', 8200, 18500, 410, 120, 0.3, [16, 10, 6], 360, 'und'], ['FER-50', 'Fertilizante para café', 'Insumo', 165000, 0, 18, 12, 50, [70, 45, 15], 9, 'bulto']],
      suppliers: [['Cooperativa de Caficultores del Huila', 'Café', 'neiva', 4, 5, 4, 5, 4, 'Contado'], ['Trilladora del Eje', 'Trilla', 'armenia', 4, 4, 5, 4, 3, '15 días'], ['Agroinsumos Pitalito', 'Fertilizantes', 'neiva', 4, 4, 4, 3, 5, '30 días'], ['Empaques de Fique del Cauca', 'Empaques', 'popayan', 4, 5, 4, 4, 6, '30 días'], ['Tostadora Andina', 'Tostión', 'manizales', 3, 5, 4, 5, 4, '15 días']],
      cats: [['Venta de café pergamino', 'ingreso'], ['Venta de café tostado', 'ingreso'], ['Jornales de recolección', 'gasto'], ['Fertilizantes', 'gasto'], ['Beneficio y secado', 'gasto'], ['Fletes', 'gasto'], ['Empaques', 'gasto'], ['Certificaciones', 'gasto']],
      income: 68000000, base: { units: 140, price: 2100000, cost: 1650000, usdShare: 15, ship: 25000, fixed: 16000000 }
    },
    cacao: {
      products: [['CAC-SEC', 'Cacao en grano seco', 'Cacao', 12500, 16500, 1800, 400, 1, [10, 10, 10], 1300, 'kg'], ['CAC-BAB', 'Cacao en baba', 'Cacao', 4200, 5600, 900, 200, 1, [10, 10, 10], 700, 'kg'],
        ['NIB-250', 'Nibs de cacao 250 g', 'Transformado', 9500, 21000, 160, 50, 0.28, [15, 10, 5], 120, 'und'], ['CHO-70', 'Chocolatina 70 % cacao', 'Transformado', 3800, 9000, 520, 150, 0.1, [16, 8, 1], 430, 'und'], ['COS-60', 'Costal de fique', 'Insumo', 4800, 0, 300, 100, 0.6, [90, 60, 1], 150, 'und']],
      suppliers: [['Asociación de Cacaoteros de Santander', 'Cacao', 'bucaramanga', 4, 5, 4, 5, 4, 'Contado'], ['Centro de Acopio Tumaco', 'Cacao', 'tumaco', 5, 4, 3, 4, 7, 'Contado'], ['Fermentadora del Huila', 'Fermentación', 'neiva', 4, 5, 4, 4, 5, '15 días'], ['Empaques del Caribe', 'Empaques', 'barranquilla', 4, 4, 4, 4, 6, '30 días']],
      cats: [['Venta de cacao seco', 'ingreso'], ['Venta de chocolate', 'ingreso'], ['Jornales', 'gasto'], ['Fermentación y secado', 'gasto'], ['Fertilizantes', 'gasto'], ['Fletes', 'gasto'], ['Empaques', 'gasto'], ['Certificaciones', 'gasto']],
      income: 46000000, base: { units: 1800, price: 16500, cost: 12500, usdShare: 25, ship: 450, fixed: 12000000 }
    },
    manufactura: {
      products: [['PT-SILLA', 'Silla ergonómica', 'Producto terminado', 185000, 349000, 64, 20, 14, [65, 65, 70], 45], ['PT-MESA', 'Escritorio modular', 'Producto terminado', 260000, 520000, 22, 10, 32, [120, 60, 12], 18], ['MP-ACERO', 'Tubo acero (m)', 'Materia prima', 18000, 0, 800, 300, 1.8, [100, 3, 3], 0], ['MP-MALLA', 'Malla respaldo (m²)', 'Materia prima', 24000, 0, 120, 60, 0.4, [100, 20, 20], 0]],
      suppliers: [['Aceros de Antioquia', 'Metales', 'medellin', 4, 5, 4, 4, 6, '45 días'], ['Polímeros Caribe', 'Plásticos', 'barranquilla', 4, 4, 3, 4, 9, '30 días'], ['Textil Técnico Import (USD)', 'Textil', 'cartagena', 5, 4, 3, 3, 35, 'Carta de crédito'], ['Herrajes Bogotá', 'Herrajes', 'bogota', 3, 4, 5, 5, 2, '15 días']],
      cats: [['Ventas', 'ingreso'], ['Materia prima', 'gasto'], ['Nómina planta', 'gasto'], ['Energía', 'gasto'], ['Mantenimiento', 'gasto'], ['Fletes', 'gasto'], ['Arriendo', 'gasto']],
      income: 95000000, base: { units: 260, price: 390000, cost: 215000, usdShare: 30, ship: 18000, fixed: 28000000 }
    },
    alimentos: {
      products: [['PAN-MAS', 'Pan masa madre', 'Panadería', 4200, 11000, 60, 40, 0.6, [25, 12, 10], 900], ['TOR-CHO', 'Torta de chocolate', 'Repostería', 28000, 62000, 8, 6, 1.6, [26, 26, 12], 120], ['CAF-GRA', 'Café en grano 1 kg', 'Insumo', 42000, 0, 14, 10, 1, [25, 14, 8], 0], ['HAR-TRI', 'Harina de trigo (bulto)', 'Insumo', 98000, 0, 6, 4, 50, [80, 50, 15], 0]],
      suppliers: [['Molinos del Centro', 'Harinas', 'bogota', 4, 4, 5, 4, 2, '15 días'], ['Lácteos La Pradera', 'Lácteos', 'tunja', 4, 5, 4, 5, 1, 'Semanal'], ['Cacao Origen', 'Chocolate', 'bucaramanga', 3, 5, 4, 4, 4, '30 días']],
      cats: [['Ventas mostrador', 'ingreso'], ['Domicilios', 'ingreso'], ['Insumos', 'gasto'], ['Nómina', 'gasto'], ['Arriendo', 'gasto'], ['Gas y energía', 'gasto'], ['Domicilios (costo)', 'gasto']],
      income: 31000000, base: { units: 5200, price: 8500, cost: 3900, usdShare: 8, ship: 300, fixed: 11000000 }
    }
  };
  T.servicios = { ...T.comercio, income: 26000000, base: { units: 120, price: 260000, cost: 110000, usdShare: 5, ship: 0, fixed: 12000000 },
    products: [['SRV-H', 'Hora de consultoría', 'Servicio', 70000, 180000, 160, 40, 0, [0, 0, 0], 110], ['SRV-PAQ', 'Paquete mensual soporte', 'Servicio', 450000, 1100000, 20, 5, 0, [0, 0, 0], 14], ['KIT-01', 'Kit de bienvenida cliente', 'Material', 35000, 0, 40, 15, 1.2, [30, 22, 10], 0]],
    cats: [['Honorarios', 'ingreso'], ['Nómina', 'gasto'], ['Software', 'gasto'], ['Arriendo', 'gasto'], ['Mercadeo', 'gasto'], ['Transporte', 'gasto']] };
  ['tecnologia', 'construccion', 'logistica', 'otro'].forEach(k => (T[k] = T.comercio));

  const rnd = (seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646)(42);


  /* Decisiones de ejemplo armadas con los propios datos de ejemplo: una ya revisada, una por revisar y una en curso. */
  function demoDecisions(d, city) {
    const out = [], p = d.products[0];
    const offers = d.quotes.filter(q => q.productId === p.id).map(q => {
      const s = d.suppliers.find(x => x.id === q.supplierId);
      return { name: s.name, value: Math.round(q.currency === 'USD' ? q.price * PP.live.trmNow() : q.price) };
    }).sort((a, b) => a.value - b.value);
    if (offers.length > 1) {
      const pick = offers[0];
      out.push({ id: PP.uid(), demo: true, source: 'Proveedores', title: 'Con quién compro ' + p.name.toLowerCase(), options: offers, optUnit: 'COP', chosen: pick.name,
        context: 'El precio más bajo y buena calificación de calidad.', owner: 'Compras', date: PP.addDays(PP.today(), -45), review: PP.addDays(PP.today(), -15),
        metric: { label: 'Precio por unidad', unit: 'COP', better: 'lower', expected: pick.value, actual: Math.round(pick.value * 1.06) },
        expected: 'Precio por unidad: $' + pick.value.toLocaleString('es-CO') + ' o menos', actual: 'Subió el algodón y el proveedor ajustó el precio un 6 %.',
        lesson: 'Pedir precio fijo por escrito para pedidos de más de 100 unidades.', outcome: 'peor', status: 'cerrada', closedAt: PP.addDays(PP.today(), -14) });
    }
    const pp = d.products.find(x => x.price > 0 && x.monthlySales > 10 && x !== p);
    if (pp) {
      const up = Math.round(pp.price * 1.06 / 1000) * 1000, exp = Math.round(pp.monthlySales * 0.9);
      out.push({ id: PP.uid(), demo: true, source: 'Manual', title: 'Subir el precio de ' + pp.name.toLowerCase(), options: [{ name: 'Subir a $' + up.toLocaleString('es-CO'), value: exp }, { name: 'Mantener $' + pp.price.toLocaleString('es-CO'), value: pp.monthlySales }], optUnit: 'und',
        chosen: 'Subir a $' + up.toLocaleString('es-CO'), context: 'La competencia subió primero; aceptamos vender un poco menos a cambio de más margen.', owner: 'Ventas', date: PP.addDays(PP.today(), -70), review: PP.addDays(PP.today(), -40),
        metric: { label: 'Unidades vendidas al mes', unit: 'und', better: 'higher', expected: exp, actual: pp.monthlySales }, expected: 'Unidades vendidas al mes: ' + exp + ' o más',
        actual: 'Las ventas casi no bajaron.', lesson: 'Revisar precios cada trimestre frente a la competencia.', outcome: 'mejor', status: 'cerrada', closedAt: PP.addDays(PP.today(), -39) });
    }
    const dest = city === 'medellin' ? 'bogota' : 'medellin';
    const q = PP.geo.quote({ origin: city, dest, weightKg: 40, l: 60, w: 40, hgt: 40, pieces: 2, value: 1500000 });
    const opts = q ? q.options.filter(o => o.ok).sort((a, b) => a.total - b.total).slice(0, 4) : [];
    if (opts.length > 1) {
      const pick = opts.find(o => /consolidada/i.test(o.name)) || opts[0];
      out.push({ id: PP.uid(), demo: true, source: 'Envíos', title: `Cómo despachar el pedido a ${PP.geo.byId(dest).name} (40 kg)`, options: opts.map(o => ({ name: o.name, value: Math.round(o.total) })), optUnit: 'COP', chosen: pick.name,
        context: 'El cliente aceptó recibir en ' + pick.days + ' días y era de las más económicas.', owner: 'Logística', date: PP.addDays(PP.today(), -6), review: PP.addDays(PP.today(), -1),
        metric: { label: 'Costo del envío', unit: 'COP', better: 'lower', expected: Math.round(pick.total) }, expected: 'Costo del envío: $' + Math.round(pick.total).toLocaleString('es-CO') + ' o menos', status: 'en curso' });
    }
    out.push({ id: PP.uid(), demo: true, source: 'Manual', title: 'Comprar el inventario de temporada antes de diciembre', options: [{ name: 'Comprar el 60 % ahora', value: 45 }, { name: 'Comprar todo en diciembre', value: 38 }], optUnit: '%', chosen: 'Comprar el 60 % ahora',
      context: 'Dólar estable y el proveedor ofrece 8 % de descuento por pago anticipado.', owner: 'Gerencia', date: PP.addDays(PP.today(), -20), review: PP.addDays(PP.today(), 25),
      metric: { label: 'Margen de la temporada', unit: '%', better: 'higher', expected: 45 }, expected: 'Margen de la temporada: 45 % o más', status: 'en curso' });
    return out;
  }


  /* Envíos de ejemplo: dos entregados (uno tarde y más caro), uno atrasado ligado a la decisión de envío, y precios reales anotados. */
  function demoShipments(d, c, city) {
    const out = [], today = PP.today();
    const mk = (dest, kg, pick, carrier, shipAgo, extra) => {
      const q = PP.geo.quote({ origin: city, dest, weightKg: kg, l: 60, w: 40, hgt: 40, pieces: Math.max(1, Math.round(kg / 20)), value: kg * 40000 });
      const o = q && (q.options.filter(x => x.ok).find(x => pick.test(x.name)) || q.options.filter(x => x.ok)[0]); if (!o) return null;
      const shipDate = PP.addDays(today, -shipAgo);
      const s = { id: PP.uid(), demo: true, date: shipDate, shipDate, eta: PP.addDays(shipDate, o.days), status: 'camino', origin: city, dest, km: q.km, kg, pieces: 1, option: o.name, mode: o.id, carrier, total: Math.round(o.total), days: o.days, saving: 0, ...extra(o, shipDate) };
      out.push(s); return s;
    };
    const far = city === 'barranquilla' ? 'cali' : 'barranquilla', near = city === 'cali' ? 'pereira' : 'cali';
    mk(far, 60, /consolidada/i, 'TCC', 14, (o, sd) => ({ status: 'entregado', realCost: Math.round(o.total * 1.08), deliveredAt: PP.addDays(sd, o.days + 1), notes: 'Cobraron recargo por zona de difícil acceso.' }));
    mk(near, 8, /paquet/i, 'Servientrega', 9, (o, sd) => ({ status: 'entregado', realCost: Math.round(o.total * 0.96), deliveredAt: PP.addDays(sd, o.days) }));
    const dec = d.decisions.find(x => x.source === 'Envíos' && x.status !== 'cerrada');
    if (dec) {
      const dest = city === 'medellin' ? 'bogota' : 'medellin';
      const s = mk(dest, 40, new RegExp(dec.chosen.split(' ')[0], 'i'), 'Coordinadora', 5, () => ({ decisionId: dec.id }));
      if (s) { s.total = dec.metric.expected; s.eta = dec.review; dec.shipmentId = s.id; }
    }
    // Precios reales anotados para la ruta que abre por defecto en «Cotizar».
    const dest = city === 'medellin' ? 'bogota' : 'medellin', kg = { carga: 350, camion: 6000 }[c.shipping] || 8;
    const base = PP.geo.quote({ origin: city, dest, weightKg: kg, l: 40, w: 30, hgt: 30, pieces: 1, value: 500000 });
    const ref = base && base.options.filter(x => x.ok).sort((a, b) => a.total - b.total)[0];
    d.liveQuotes = (d.liveQuotes || []).filter(x => !x.demo);
    if (ref) [['Servientrega', 1.12, 2], ['Interrapidísimo', 0.93, 3]].forEach(([carrier, k, days]) =>
      d.liveQuotes.push({ id: PP.uid(), demo: true, route: city + '>' + dest, carrier, price: Math.round(ref.total * k / 100) * 100, kg, days, date: PP.addDays(today, -3) }));
    return out;
  }

  PP.demo = {
    base(sector) { return { ...demoOf(sector).base }; },
    load() {
      const c = PP.co(), d = PP.db(), t = demoOf(c.sector), city = c.city || 'bogota';
      d.demo = true;
      d.products = t.products.map(([sku, name, cat, cost, price, stock, min, w, dims, monthly, unit]) => ({ id: PP.uid(), demo: true, sku, name, category: cat, cost, price, stock, minStock: min, weightKg: w, l: dims[0], w: dims[1], h: dims[2], monthlySales: monthly, unit: unit || 'und' }));
      d.suppliers = t.suppliers.map(([name, cat, cityId, price, quality, delivery, service, lead, terms]) => ({ id: PP.uid(), demo: true, source: 'Ejemplo', nit: '', name, category: cat, city: cityId, contact: '', phone: '', email: '', leadDays: lead, terms, ratings: { price, quality, delivery, service }, notes: 'Proveedor de ejemplo' }));
      d.quotes = [];
      d.products.slice(0, 3).forEach(p => {
        d.suppliers.slice(0, 3).forEach((s, i) => {
          const usd = /USD/.test(s.name);
          const k = 0.86 + rnd() * 0.28;
          d.quotes.push({ id: PP.uid(), demo: true, productId: p.id, supplierId: s.id, price: usd ? +(p.cost * k / PP.live.trmNow()).toFixed(2) : Math.round(p.cost * k), currency: usd ? 'USD' : 'COP', minQty: [10, 50, 100][i], date: PP.today() });
        });
      });
      d.transactions = [];
      const now = new Date(PP.today() + 'T12:00:00');
      for (let m = 11; m >= 0; m--) {
        const dt = new Date(now.getFullYear(), now.getMonth() - m, 12);
        const ym = dt.toISOString().slice(0, 7);
        const season = 1 + 0.18 * Math.sin((dt.getMonth() / 12) * Math.PI * 2 - 1) + (dt.getMonth() === 11 ? 0.35 : 0);
        const inc = t.income * season * (0.92 + rnd() * 0.16) * (1 + (11 - m) * 0.012);
        const incCats = t.cats.filter(x => x[1] === 'ingreso');
        incCats.forEach((cat, i) => d.transactions.push({ id: PP.uid(), demo: true, date: ym + '-' + String(5 + i * 9).padStart(2, '0'), type: 'ingreso', category: cat[0], amount: Math.round(inc / incCats.length / 1000) * 1000, note: '' }));
        const shares = [0.18, 0.3, 0.22, 0.08, 0.06, 0.05];
        t.cats.filter(x => x[1] === 'gasto').forEach((cat, i) => d.transactions.push({ id: PP.uid(), demo: true, date: ym + '-' + String(3 + i * 4).padStart(2, '0'), type: 'gasto', category: cat[0], amount: Math.round((t.income * (shares[i] || 0.04) * (0.9 + rnd() * 0.2)) / 1000) * 1000, note: '' }));
      }
      d.cash = { balance: Math.round(t.income * 1.6 / 100000) * 100000 };
      d.risks = [
        { id: PP.uid(), demo: true, title: 'Alza fuerte del dólar', category: 'Económico', prob: 3, impact: 4, owner: 'Gerencia', mitigation: 'Cotizar con proveedores locales y fijar precios con cláusula de ajuste', status: 'abierto', review: PP.addDays(PP.today(), 20) },
        { id: PP.uid(), demo: true, title: 'Retraso de proveedor principal', category: 'Operativo', prob: 3, impact: 3, owner: 'Compras', mitigation: 'Tener un segundo proveedor aprobado', status: 'abierto', review: PP.addDays(PP.today(), 10) },
        { id: PP.uid(), demo: true, title: 'Lluvias afectan vías de entrega', category: 'Ambiental', prob: 4, impact: 3, owner: 'Logística', mitigation: 'Revisar pronóstico antes de despachar y avisar al cliente', status: 'abierto', review: PP.addDays(PP.today(), 5) },
        { id: PP.uid(), demo: true, title: 'Cambio en normativa de facturación', category: 'Legal', prob: 2, impact: 3, owner: 'Contabilidad', mitigation: 'Revisión trimestral con contador', status: 'abierto', review: PP.addDays(PP.today(), 45) },
        { id: PP.uid(), demo: true, title: 'Fuga de clientes por precio', category: 'Social', prob: 2, impact: 5, owner: 'Ventas', mitigation: 'Programa de fidelización y análisis de competencia', status: 'abierto', review: PP.addDays(PP.today(), 30) }
      ];
      d.decisions = demoDecisions(d, city);
      d.carrierRates = [{ id: PP.uid(), demo: true, name: 'Mi transportador de confianza (ejemplo)', mode: 'kg', perKg: 1250, min: 60000, days: 2, factor: 400, seguro: 0.5, cities: [] }];
      d.shipments = demoShipments(d, c, city); d.scenarios = []; d.matrices = []; d.imports = [];
      PP.save();
    },
    clear() {
      const d = PP.db();
      ['products', 'suppliers', 'quotes', 'transactions', 'risks', 'decisions', 'carrierRates', 'shipments', 'scenarios', 'matrices', 'imports', 'liveQuotes'].forEach(k => (d[k] = (d[k] || []).filter(x => !x.demo)));
      d.demo = false; PP.save();
    }
  };
})();
