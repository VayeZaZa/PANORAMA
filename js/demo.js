/* Panorama Pro · sectores y datos de demostración (siempre identificados como ejemplo). */
(function () {
  'use strict';
  PP.SECTORS = [
    ['comercio', 'Comercio y distribución', 'Tiendas, mayoristas, e-commerce', 'box'],
    ['manufactura', 'Manufactura e industria', 'Fabricas, talleres, transformación', 'building'],
    ['agro', 'Agro y café', 'Cultivos, cooperativas, exportación', 'leaf'],
    ['alimentos', 'Alimentos y restaurantes', 'Cocinas, panaderías, catering', 'star'],
    ['servicios', 'Servicios profesionales', 'Consultoría, salud, educación', 'users'],
    ['tecnologia', 'Tecnología', 'Software, hardware, soporte', 'layers'],
    ['construccion', 'Construcción', 'Obras, materiales, ferretería', 'cube'],
    ['logistica', 'Transporte y logística', 'Mensajería, bodegas, flota', 'truck'],
    ['otro', 'Otro sector', 'Cuéntanos y lo adaptamos', 'compass']
  ];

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

  PP.demo = {
    base(sector) { return { ...(T[sector] || T.comercio).base }; },
    load() {
      const c = PP.co(), d = PP.db(), t = T[c.sector] || T.comercio, city = c.city || 'bogota';
      d.demo = true;
      d.products = t.products.map(([sku, name, cat, cost, price, stock, min, w, dims, monthly]) => ({ id: PP.uid(), demo: true, sku, name, category: cat, cost, price, stock, minStock: min, weightKg: w, l: dims[0], w: dims[1], h: dims[2], monthlySales: monthly, unit: 'und' }));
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
      d.decisions = [
        { id: PP.uid(), demo: true, title: 'Pasar despachos a Bogotá de paquetería a carga consolidada', context: 'Los envíos superan 80 kg por semana', chosen: 'Carga consolidada semanal', owner: 'Logística', date: PP.addDays(PP.today(), -40), review: PP.addDays(PP.today(), -5), expected: 'Bajar 25 % el costo de flete', actual: '', status: 'en curso', source: 'Envíos' },
        { id: PP.uid(), demo: true, title: 'Comprar inventario de temporada antes de diciembre', context: 'TRM estable y proveedor ofrece descuento', chosen: 'Compra anticipada del 60 %', owner: 'Gerencia', date: PP.addDays(PP.today(), -20), review: PP.addDays(PP.today(), 25), expected: 'Asegurar margen de 45 %', actual: '', status: 'en curso', source: 'Divisas' }
      ];
      d.carrierRates = [{ id: PP.uid(), demo: true, name: 'Mi transportador de confianza (ejemplo)', mode: 'kg', perKg: 1250, min: 60000, days: 2, factor: 400, seguro: 0.5, cities: [] }];
      d.shipments = []; d.scenarios = []; d.matrices = []; d.imports = [];
      PP.save();
    },
    clear() {
      const d = PP.db();
      ['products', 'suppliers', 'quotes', 'transactions', 'risks', 'decisions', 'carrierRates', 'shipments', 'scenarios', 'matrices', 'imports'].forEach(k => (d[k] = d[k].filter(x => !x.demo)));
      d.demo = false; PP.save();
    }
  };
})();
