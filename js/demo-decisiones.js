/* Panorama · datos de EJEMPLO para el copiloto de decisiones.
   Nombres claramente ficticios y siempre marcados con demo: true (la interfaz muestra «Ejemplo»).
   Ningún precio de aquí es real: sirven para que la primera vez no haya pantallas vacías. */
(function () {
  'use strict';

  // [nombre, tipo, qué vende, ciudad, teléfono ficticio (vacío), calificación del equipo]
  // Ofertas: [proveedor (índice), producto, unidad, moneda, [[desde, precio], …], entregaDias, pagoDias, iva, kg por unidad, m³ por unidad]
  const SETS = {
    comercio: {
      compra: ['Camiseta básica de algodón', 'Caja de cartón 40×30×30', 'Bolsa kraft con manija'],
      suppliers: [
        ['Textiles Montebello (ejemplo)', 'producto', 'Prendas básicas al por mayor', 'medellin', 4],
        ['Confecciones La Sabana (ejemplo)', 'producto', 'Confección y estampado', 'bogota', 3],
        ['Importadora Bahía Azul (ejemplo)', 'producto', 'Textiles importados (precios en dólares)', 'buenaventura', 3],
        ['Empaques Guadua (ejemplo)', 'producto', 'Cajas, bolsas y empaques', 'cali', 5]
      ],
      ofertas: [
        [0, 'Camiseta básica de algodón', 'und', 'COP', [[100, 14500], [300, 13200], [800, 12100]], 6, 30, 19, 0.2, 0.0015],
        [1, 'Camiseta básica de algodón', 'und', 'COP', [[50, 15200], [500, 12800]], 3, 0, 19, 0.2, 0.0015],
        [2, 'Camiseta básica de algodón', 'und', 'USD', [[500, 2.6], [1500, 2.3]], 18, 0, 19, 0.2, 0.0015],
        [3, 'Caja de cartón 40×30×30', 'und', 'COP', [[100, 2400], [500, 2050], [2000, 1780]], 4, 15, 19, 0.35, 0.036],
        [1, 'Caja de cartón 40×30×30', 'und', 'COP', [[200, 2300], [1000, 2150]], 2, 0, 19, 0.35, 0.036],
        [3, 'Bolsa kraft con manija', 'paquete x100', 'COP', [[10, 52000], [50, 46500]], 4, 15, 19, 2.5, 0.01]
      ]
    },
    cafe: {
      compra: ['Fertilizante NPK 17-6-18 (bulto 50 kg)', 'Costal de fique 60 kg', 'Malla de secado'],
      suppliers: [
        ['Agroinsumos El Cafetal (ejemplo)', 'producto', 'Fertilizantes y agroquímicos', 'manizales', 4],
        ['Cooperativa Ladera Verde (ejemplo)', 'ambos', 'Insumos para caficultores y transporte', 'pereira', 5],
        ['Fertilizantes del Norte (ejemplo)', 'producto', 'Fertilizantes al por mayor', 'medellin', 3],
        ['Fiques de la Montaña (ejemplo)', 'producto', 'Costales y empaques de fique', 'bucaramanga', 4]
      ],
      ofertas: [
        [0, 'Fertilizante NPK 17-6-18 (bulto 50 kg)', 'bulto', 'COP', [[10, 168000], [50, 159000], [150, 151000]], 3, 30, 5, 50, 0.04],
        [1, 'Fertilizante NPK 17-6-18 (bulto 50 kg)', 'bulto', 'COP', [[1, 172000], [100, 154000]], 2, 60, 5, 50, 0.04],
        [2, 'Fertilizante NPK 17-6-18 (bulto 50 kg)', 'bulto', 'COP', [[40, 162000], [200, 148000]], 5, 0, 5, 50, 0.04],
        [3, 'Costal de fique 60 kg', 'und', 'COP', [[50, 6800], [300, 5900]], 7, 15, 19, 0.6, 0.004],
        [1, 'Costal de fique 60 kg', 'und', 'COP', [[20, 7200], [200, 6400]], 2, 60, 19, 0.6, 0.004],
        [0, 'Malla de secado', 'rollo', 'COP', [[1, 385000], [10, 352000]], 4, 30, 19, 18, 0.12]
      ]
    },
    alimentos: {
      compra: ['Harina de trigo (bulto 50 kg)', 'Aceite vegetal (bidón 18 L)', 'Empaque biodegradable para domicilio'],
      suppliers: [
        ['Molinos Altiplano (ejemplo)', 'producto', 'Harinas y cereales', 'bogota', 4],
        ['Distribuidora Costa Dorada (ejemplo)', 'producto', 'Aceites y abarrotes', 'barranquilla', 3],
        ['Abastos El Mirador (ejemplo)', 'producto', 'Abarrotes al por mayor', 'cali', 4],
        ['EcoEmpaques Nativa (ejemplo)', 'producto', 'Empaques biodegradables', 'medellin', 5]
      ],
      ofertas: [
        [0, 'Harina de trigo (bulto 50 kg)', 'bulto', 'COP', [[5, 142000], [30, 134000], [100, 128000]], 2, 15, 0, 50, 0.04],
        [2, 'Harina de trigo (bulto 50 kg)', 'bulto', 'COP', [[10, 139000], [60, 131000]], 4, 0, 0, 50, 0.04],
        [1, 'Aceite vegetal (bidón 18 L)', 'bidón', 'COP', [[10, 128000], [40, 119000]], 5, 30, 19, 17, 0.022],
        [2, 'Aceite vegetal (bidón 18 L)', 'bidón', 'COP', [[5, 131000], [30, 124000]], 3, 0, 19, 17, 0.022],
        [3, 'Empaque biodegradable para domicilio', 'paquete x50', 'COP', [[10, 38000], [60, 33500]], 4, 15, 19, 1.2, 0.008]
      ]
    },
    construccion: {
      compra: ['Cemento gris (bulto 50 kg)', 'Varilla corrugada 1/2" × 6 m', 'Bloque #5'],
      suppliers: [
        ['Ferretería El Puente (ejemplo)', 'producto', 'Materiales de construcción', 'bogota', 4],
        ['Depósito La Cantera (ejemplo)', 'ambos', 'Materiales y transporte en volqueta', 'tunja', 3],
        ['Aceros del Río (ejemplo)', 'producto', 'Acero y varilla', 'bucaramanga', 5],
        ['Bloquera San Mateo (ejemplo)', 'producto', 'Bloque y ladrillo', 'soacha', 4]
      ],
      ofertas: [
        [0, 'Cemento gris (bulto 50 kg)', 'bulto', 'COP', [[20, 33500], [200, 31200], [600, 29800]], 2, 0, 19, 50, 0.035],
        [1, 'Cemento gris (bulto 50 kg)', 'bulto', 'COP', [[100, 32100], [400, 30100]], 3, 30, 19, 50, 0.035],
        [2, 'Varilla corrugada 1/2" × 6 m', 'und', 'COP', [[50, 31800], [300, 29400]], 4, 30, 19, 6, 0.0012],
        [0, 'Varilla corrugada 1/2" × 6 m', 'und', 'COP', [[10, 33900], [200, 31500]], 1, 0, 19, 6, 0.0012],
        [3, 'Bloque #5', 'und', 'COP', [[500, 1650], [3000, 1480]], 3, 15, 19, 7.5, 0.0075]
      ]
    }
  };
  // Sectores sin set propio usan el más parecido.
  const ALIAS = { cacao: 'cafe', agro: 'cafe', manufactura: 'comercio', logistica: 'comercio', servicios: 'comercio', tecnologia: 'comercio', otro: 'comercio' };
  const setFor = sector => SETS[sector] || SETS[ALIAS[sector]] || SETS.comercio;

  // Transportadoras ficticias con tarifas de EJEMPLO (no son tarifas reales de ninguna empresa).
  const CARRIERS = [
    { name: 'Mensajería Colibrí (ejemplo)', modalidad: 'paqueteria', mode: 'kg', perKg: 2600, min: 14000, factor: 200, seguro: 1, days: 2 },
    { name: 'Transportes Cordillera (ejemplo)', modalidad: 'carga', mode: 'kg', perKg: 460, min: 48000, factor: 400, seguro: 0.5, days: 3 },
    { name: 'Camiones del Valle (ejemplo)', modalidad: 'camion', mode: 'km', perKm: 5200, min: 650000, factor: 0, seguro: 0.3, days: 2 },
    { name: 'Aerocarga Andina (ejemplo)', modalidad: 'aereo', mode: 'kg', perKg: 4300, min: 85000, factor: 167, seguro: 0.8, days: 1 }
  ];

  function load(d, sector, city) {
    const set = setFor(sector), today = PP.today(), vigencia = PP.addDays(today, 30);
    const sup = set.suppliers.map(([name, tipo, category, cityId, calificacion]) => ({ id: PP.uid(), demo: true, source: 'Ejemplo', name, tipo, category, city: cityId, nit: '', phone: '', email: '', web: '', verificado: false, calificacion, notas: '' }));
    d.suppliers = [...(d.suppliers || []).filter(x => !x.demo), ...sup];
    d.ofertas = [...(d.ofertas || []).filter(x => !x.demo), ...set.ofertas.map(([i, producto, unidad, moneda, escalas, entregaDias, pagoDias, iva, pesoUnitKg, volUnitM3]) => ({
      id: PP.uid(), demo: true, proveedorId: sup[i].id, producto, unidad, moneda, escalas: escalas.map(([desde, precio]) => ({ desde, precio })), minimo: escalas[0][0],
      entregaDias, pagoDias, iva, pesoUnitKg, volUnitM3, origen: sup[i].city, vigencia, fuente: 'ejemplo', fecha: today }))];
    d.carrierRates = [...(d.carrierRates || []).filter(x => !x.demo), ...CARRIERS.map(c => ({ id: PP.uid(), demo: true, cities: [], vigencia, fuente: 'ejemplo', fixed: 0, perKm: 0, perKg: 0, ...c }))];
    // Dos decisiones de muestra: una en revisión y una cerrada con su resultado real.
    const of = d.ofertas.filter(o => o.demo), a = of[0], b = of[1];
    const opt = (o, qty, total, dias) => ({ nombre: d.suppliers.find(s => s.id === o.proveedorId).name, proveedorId: o.proveedorId, total, porUnidad: Math.round(total / qty), dias, fuente: 'ejemplo', detalle: { producto: o.producto, cantidad: qty } });
    const me = { id: PP.state.user?.id || 'demo', name: PP.state.user?.name || 'Tú' };
    d.decisions = [...(d.decisions || []).filter(x => !x.demo && x.v === 2),
      { id: PP.uid(), demo: true, v: 2, tipo: 'compra', titulo: 'Comprar ' + a.producto.toLowerCase(), necesidad: { producto: a.producto, cantidad: a.escalas[1].desde, unidad: a.unidad, destino: city, para: PP.addDays(today, 12) },
        opciones: [opt(a, a.escalas[1].desde, Math.round(a.escalas[1].precio * a.escalas[1].desde * 1.08), a.entregaDias + 2), opt(b, a.escalas[1].desde, Math.round(b.escalas[0].precio * a.escalas[1].desde * 1.1), b.entregaDias + 2)],
        elegida: 0, razon: 'Es la más barata puesta en bodega y el equipo la califica bien.', costoEstimado: Math.round(a.escalas[1].precio * a.escalas[1].desde * 1.08), costoReal: null,
        estado: 'propuesta', propuso: me, aprobo: null, comentarios: [], creada: new Date().toISOString(), trm: { valor: Math.round(PP.live.trmNow()), fecha: today } },
      { id: PP.uid(), demo: true, v: 2, tipo: 'envio', titulo: 'Despachar pedido a Medellín por carga consolidada', necesidad: { producto: 'Pedido de clientes', cantidad: 120, unidad: 'kg', destino: 'medellin', para: PP.addDays(today, -20) },
        opciones: [{ nombre: 'Transportes Cordillera (ejemplo)', total: 104000, porUnidad: 867, dias: 3, fuente: 'ejemplo', detalle: {} }, { nombre: 'Mensajería Colibrí (ejemplo)', total: 312000, porUnidad: 2600, dias: 2, fuente: 'ejemplo', detalle: {} }],
        elegida: 0, razon: 'Ahorra $208.000 y un día más no afecta al cliente.', costoEstimado: 104000, costoReal: 98500, estado: 'cerrada', propuso: me, aprobo: me,
        comentarios: [{ autor: me, texto: 'Llegó completo y a tiempo.', fecha: new Date(Date.now() - 15 * 864e5).toISOString() }], creada: new Date(Date.now() - 22 * 864e5).toISOString(), trm: null }];
    d.tasks = [...(d.tasks || []).filter(x => !x.demo), { id: PP.uid(), demo: true, titulo: 'Pedir cotización actualizada a ' + sup[1].name, decisionId: d.decisions[d.decisions.length - 2].id, responsable: 'Compras', para: PP.addDays(today, 3), hecha: false }];
    if (!PP.co().perfil) PP.company.save({ perfil: { compra: set.compra.slice(0, 2), vende: '', dolares: 'aveces', rutas: [{ origen: city, destino: city === 'medellin' ? 'bogota' : 'medellin' }], prioridad: 'equilibrado', volumen: '' } });
  }

  PP.demoDecisiones = { load, setFor, SETS };
})();
