/* Panorama Pro · ciudades de Colombia y motor de cotización logística.
   Las tarifas son REFERENCIALES y editables (Ajustes → Tarifas). Cada empresa puede añadir las tarifas reales de sus transportadores. */
(function () {
  'use strict';
  const C = (id, name, dept, lat, lon, air = true, special = '') => ({ id, name, dept, lat, lon, air, special });
  const CITIES = [
    C('bogota', 'Bogotá', 'Cundinamarca', 4.711, -74.0721), C('medellin', 'Medellín', 'Antioquia', 6.2442, -75.5812),
    C('cali', 'Cali', 'Valle del Cauca', 3.4516, -76.532), C('barranquilla', 'Barranquilla', 'Atlántico', 10.9685, -74.7813),
    C('cartagena', 'Cartagena', 'Bolívar', 10.391, -75.4794), C('bucaramanga', 'Bucaramanga', 'Santander', 7.1193, -73.1227),
    C('cucuta', 'Cúcuta', 'Norte de Santander', 7.8939, -72.5078), C('pereira', 'Pereira', 'Risaralda', 4.8133, -75.6961),
    C('manizales', 'Manizales', 'Caldas', 5.0703, -75.5138), C('armenia', 'Armenia', 'Quindío', 4.5339, -75.6811),
    C('ibague', 'Ibagué', 'Tolima', 4.4389, -75.2322), C('neiva', 'Neiva', 'Huila', 2.9273, -75.2819),
    C('villavicencio', 'Villavicencio', 'Meta', 4.142, -73.6266), C('pasto', 'Pasto', 'Nariño', 1.2136, -77.2811),
    C('popayan', 'Popayán', 'Cauca', 2.4448, -76.6147), C('santamarta', 'Santa Marta', 'Magdalena', 11.2408, -74.199),
    C('valledupar', 'Valledupar', 'Cesar', 10.4631, -73.2532), C('monteria', 'Montería', 'Córdoba', 8.7479, -75.8814),
    C('sincelejo', 'Sincelejo', 'Sucre', 9.3047, -75.3978, false), C('tunja', 'Tunja', 'Boyacá', 5.5353, -73.3678, false),
    C('riohacha', 'Riohacha', 'La Guajira', 11.5444, -72.9072), C('quibdo', 'Quibdó', 'Chocó', 5.6947, -76.6611, true, 'remoto'),
    C('florencia', 'Florencia', 'Caquetá', 1.6144, -75.6062), C('yopal', 'Yopal', 'Casanare', 5.3378, -72.3959),
    C('buenaventura', 'Buenaventura', 'Valle del Cauca', 3.8801, -77.0312, false), C('tumaco', 'Tumaco', 'Nariño', 1.8067, -78.7647, true, 'remoto'),
    C('palmira', 'Palmira', 'Valle del Cauca', 3.5394, -76.3036), C('rionegro', 'Rionegro', 'Antioquia', 6.1551, -75.3737),
    C('soacha', 'Soacha', 'Cundinamarca', 4.5794, -74.2168, false), C('duitama', 'Duitama', 'Boyacá', 5.8269, -73.0203, false),
    C('girardot', 'Girardot', 'Cundinamarca', 4.3033, -74.8036, false), C('mocoa', 'Mocoa', 'Putumayo', 1.1474, -76.6473, false, 'remoto'),
    C('arauca', 'Arauca', 'Arauca', 7.0847, -70.7591, true, 'remoto'), C('sanandres', 'San Andrés', 'San Andrés y Providencia', 12.5847, -81.7006, true, 'isla'),
    C('leticia', 'Leticia', 'Amazonas', -4.2153, -69.9406, true, 'isla')
  ];
  const byId = id => CITIES.find(c => c.id === id);

  function haversine(a, b) {
    const R = 6371, t = x => (x * Math.PI) / 180;
    const dLat = t(b.lat - a.lat), dLon = t(b.lon - a.lon);
    const s = Math.sin(dLat / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(s));
  }
  /** Distancia vial estimada: línea recta × factor de montaña (Colombia ≈ 1,4). */
  const roadKm = (a, b) => (a.id === b.id ? 15 : Math.round(haversine(a, b) * 1.42));

  const DEFAULT_RATES = {
    paq: { urbano: { base: 9500, extra: 1500, days: 1 }, regional: { base: 13500, extra: 2600, days: 2 }, nacional: { base: 17500, extra: 3400, days: 3 }, especial: { base: 32000, extra: 7800, days: 5 }, maxKg: 50, factor: 200, seguro: 1, minSeguro: 600 },
    carga: { min: 45000, perKg: 380, perKgKm: 1.6, factor: 400, seguro: 0.5, maxKg: 3500 },
    aereo: { min: 75000, perKg: 3800, perKgKm: 2.2, factor: 167, seguro: 0.8 },
    trucks: [
      { id: 'nhr', name: 'Furgón pequeño', t: 2.5, m3: 14, perKm: 3600, min: 380000 },
      { id: 'turbo', name: 'Camión turbo', t: 4.5, m3: 24, perKm: 4600, min: 480000 },
      { id: 'sencillo', name: 'Camión sencillo', t: 9, m3: 40, perKm: 6000, min: 750000 },
      { id: 'doble', name: 'Doble troque', t: 17, m3: 50, perKm: 7200, min: 1100000 },
      { id: 'mula', name: 'Tractomula', t: 34, m3: 75, perKm: 8500, min: 1600000 }
    ]
  };
  const rates = () => {
    const custom = PP.co()?.rates;
    return custom ? JSON.parse(JSON.stringify(Object.assign({}, DEFAULT_RATES, custom))) : JSON.parse(JSON.stringify(DEFAULT_RATES));
  };

  /** Cotiza todas las modalidades. input: {origin, dest, weightKg, l, w, hgt (cm por pieza), pieces, value, km} */
  function quote(input) {
    const R = rates();
    const o = byId(input.origin), d = byId(input.dest);
    if (!o || !d) return null;
    const pieces = Math.max(1, Math.round(input.pieces || 1));
    const realKg = Math.max(0.1, input.weightKg || 0);
    const volM3 = ((input.l || 0) * (input.w || 0) * (input.hgt || 0) * pieces) / 1e6;
    const km = Number.isFinite(input.km) && input.km > 0 ? input.km : roadKm(o, d);
    const value = input.value || 0;
    const island = o.special === 'isla' || d.special === 'isla';
    const remote = o.special === 'remoto' || d.special === 'remoto';
    const chargeable = f => Math.max(realKg, volM3 * f);
    const opts = [];

    // 1) Paquetería
    {
      const ch = chargeable(R.paq.factor);
      const zone = o.id === d.id ? 'urbano' : island || remote || km > 900 ? 'especial' : km <= 300 ? 'regional' : 'nacional';
      const z = R.paq[zone];
      const perPiece = ch / pieces;
      const freight = pieces * (z.base + Math.max(0, Math.ceil(perPiece) - 1) * z.extra);
      const ins = value ? Math.max(R.paq.minSeguro, (value * R.paq.seguro) / 100) : 0;
      const ok = perPiece <= R.paq.maxKg;
      opts.push({ id: 'paq', name: 'Paquetería / mensajería', icon: 'box', mode: 'Puerta a puerta', chargeKg: ch, freight, insurance: ins, total: freight + ins, days: z.days + (remote ? 1 : 0), zone,
        co2: (ch / 1000) * km * 0.18, ok, why: ok ? '' : `Cada pieza supera ${R.paq.maxKg} kg cobrables`, note: 'Zona ' + zone });
    }
    // 2) Carga consolidada terrestre
    {
      const ch = chargeable(R.carga.factor);
      const freight = Math.max(R.carga.min, ch * (R.carga.perKg + R.carga.perKgKm * km));
      const ins = (value * R.carga.seguro) / 100;
      const ok = !island && d.id !== 'leticia' && ch <= R.carga.maxKg;
      opts.push({ id: 'carga', name: 'Carga consolidada', icon: 'layers', mode: 'Terrestre compartido', chargeKg: ch, freight, insurance: ins, total: freight + ins, days: 1 + Math.ceil(km / 450) + (remote ? 1 : 0),
        co2: (ch / 1000) * km * 0.09, ok, why: island ? 'Sin conexión terrestre' : ch > R.carga.maxKg ? 'Volumen apto para camión completo' : '', note: `${PP.fmt.num(R.carga.perKg + R.carga.perKgKm * km)} $/kg` });
    }
    // 3) Camión dedicado: el vehículo más barato que lo lleve
    {
      const t = realKg / 1000;
      const fits = R.trucks.map(v => {
        const n = Math.max(1, Math.ceil(Math.max(t / v.t, volM3 / v.m3)));
        return { v, n, cost: n * Math.max(v.min, v.perKm * km), util: Math.min(100, (Math.max(t / (v.t * n), volM3 / (v.m3 * n))) * 100) };
      }).sort((a, b) => a.cost - b.cost);
      const best = fits[0];
      const ins = (value * 0.35) / 100;
      const ok = !island && d.id !== 'leticia';
      opts.push({ id: 'camion', name: best.n > 1 ? `${best.n} × ${best.v.name}` : best.v.name + ' dedicado', icon: 'truck', mode: 'Vehículo exclusivo', chargeKg: realKg, freight: best.cost, insurance: ins, total: best.cost + ins,
        days: Math.max(1, Math.ceil(km / 550)), co2: t * km * 0.065 + best.n * km * 0.25 * (1 - best.util / 100), ok, why: ok ? '' : 'Sin conexión terrestre',
        note: 'Ocupación ' + (best.util < 1 ? '<1' : PP.fmt.num(best.util)) + ' %', util: best.util, trucks: fits });
    }
    // 4) Aéreo
    {
      const ch = chargeable(R.aereo.factor);
      const freight = Math.max(R.aereo.min, ch * (R.aereo.perKg + R.aereo.perKgKm * km));
      const ins = (value * R.aereo.seguro) / 100;
      const ok = o.air && d.air && o.id !== d.id;
      opts.push({ id: 'aereo', name: 'Carga aérea', icon: 'plane', mode: 'Aeropuerto a aeropuerto + entrega', chargeKg: ch, freight, insurance: ins, total: freight + ins, days: 1 + (island ? 1 : 0),
        co2: (ch / 1000) * (haversine(o, d) + 50) * 0.6, ok, why: o.id === d.id ? 'Mismo municipio' : ok ? '' : 'Origen o destino sin aeropuerto comercial', note: '' });
    }
    // 5) Tarifas propias de la empresa
    (PP.db()?.carrierRates || []).forEach(cr => {
      const f = cr.factor || 0;
      const ch = f ? chargeable(f) : realKg;
      let freight = 0;
      if (cr.mode === 'km') freight = (cr.perKm || 0) * km;
      else if (cr.mode === 'fijo') freight = cr.fixed || 0;
      else freight = ch * (cr.perKg || 0);
      freight = Math.max(cr.min || 0, freight);
      const ins = (value * (cr.seguro || 0)) / 100;
      const routeOk = !cr.cities || !cr.cities.length || (cr.cities.includes(o.id) && cr.cities.includes(d.id));
      opts.push({ id: 'cr-' + cr.id, name: cr.name, icon: 'handshake', mode: 'Tarifa propia', chargeKg: ch, freight, insurance: ins, total: freight + ins, days: cr.days || 2, co2: (ch / 1000) * km * 0.12, ok: routeOk, why: routeOk ? '' : 'No cubre esta ruta', note: 'Tarifa registrada', custom: true });
    });

    const valid = opts.filter(x => x.ok);
    if (valid.length) {
      const minC = Math.min(...valid.map(x => x.total)), maxC = Math.max(...valid.map(x => x.total));
      const minD = Math.min(...valid.map(x => x.days)), maxD = Math.max(...valid.map(x => x.days));
      valid.forEach(x => {
        x.score = 0.7 * (maxC === minC ? 1 : 1 - (x.total - minC) / (maxC - minC)) + 0.3 * (maxD === minD ? 1 : 1 - (x.days - minD) / (maxD - minD));
        x.perKg = x.total / realKg;
      });
      const cheap = valid.reduce((a, b) => (b.total < a.total ? b : a));
      const fast = valid.reduce((a, b) => (b.days < a.days || (b.days === a.days && b.total < a.total) ? b : a));
      const bal = valid.reduce((a, b) => (b.score > a.score ? b : a));
      cheap.cheapest = true; fast.fastest = true; bal.balanced = true;
    }
    opts.sort((a, b) => (a.ok === b.ok ? a.total - b.total : a.ok ? -1 : 1));
    return { origin: o, dest: d, km, realKg, volM3, pieces, value, options: opts, volKgPaq: volM3 * R.paq.factor, volKgCarga: volM3 * R.carga.factor };
  }

  /** Lecturas automáticas que ayudan a decidir. */
  function insights(q) {
    const out = [], { fmt } = PP;
    const valid = q.options.filter(o => o.ok); if (!valid.length) return out;
    const cheap = valid.find(o => o.cheapest), fast = valid.find(o => o.fastest);
    if (cheap && fast && cheap !== fast) {
      const diff = cheap.total ? ((fast.total - cheap.total) / cheap.total) * 100 : 0;
      out.push({ icon: 'clock', tone: 'blue', title: `Llegar ${cheap.days - fast.days} día(s) antes cuesta ${fmt.cop(fast.total - cheap.total)} más`, text: `${fast.name} es ${fmt.pct(diff, 0)} más caro que ${cheap.name}. Úsalo solo si la urgencia lo justifica (cliente clave, perecederos, multas por retraso).` });
    }
    if (cheap && q.volM3 > 0) {
      const f = cheap.id === 'paq' ? 'volKgPaq' : cheap.id === 'carga' ? 'volKgCarga' : null;
      if (f && q[f] > q.realKg * 1.15) {
        const ratio = q[f] / q.realKg;
        out.push({ icon: 'cube', tone: 'amber', title: `Estás pagando aire: el peso volumétrico es ${fmt.num(ratio, 1)}× el real`, text: `Se cobran ${fmt.kg(q[f])} aunque la carga pesa ${fmt.kg(q.realKg)}. Reducir el tamaño de la caja o consolidar piezas puede bajar la tarifa de forma importante.` });
      }
    }
    const truck = valid.find(o => o.id === 'camion');
    if (truck && truck.util < 40 && !truck.cheapest && q.realKg >= 150) out.push({ icon: 'truck', tone: 'amber', title: `Un camión exclusivo iría al ${fmt.num(Math.max(1, truck.util))} % de su capacidad`, text: 'Para este volumen conviene carga compartida. Si envías con frecuencia a esta ruta, agrupar pedidos semanales puede llenar un vehículo y bajar el costo por kilo.' });
    if (truck && truck.cheapest) out.push({ icon: 'truck', tone: '', title: 'Volumen suficiente para vehículo propio', text: `Con ocupación del ${fmt.num(truck.util)} %, el camión dedicado es la opción de menor costo y reduce manipulación y riesgo de daño.` });
    // Punto de cambio paquetería → carga
    if (q.realKg < 400) {
      for (let kg = Math.ceil(q.realKg) + 1; kg <= 400; kg += 1) {
        const t = quote({ origin: q.origin.id, dest: q.dest.id, weightKg: kg, l: 0, w: 0, hgt: 0, pieces: 1, value: 0, km: q.km });
        const p = t.options.find(o => o.id === 'paq'), c = t.options.find(o => o.id === 'carga');
        if (p && c && c.ok && (!p.ok || c.total < p.total)) { if (kg > q.realKg + 1) out.push({ icon: 'scale', tone: 'blue', title: `Desde ~${fmt.num(kg)} kg conviene carga consolidada`, text: 'Por debajo de ese peso la paquetería suele ser más económica en esta ruta (según las tarifas configuradas).' }); break; }
      }
    }
    const green = valid.reduce((a, b) => (b.co2 < a.co2 ? b : a));
    out.push({ icon: 'leaf', tone: '', title: `Huella estimada más baja: ${green.name}`, text: `≈ ${fmt.num(green.co2, 1)} kg de CO₂e para este envío. Útil si tus clientes valoran la sostenibilidad.` });
    return out;
  }

  /* Proyección simple para el minimapa */
  const project = (c, W, H) => [((c.lon + 82.5) / 16) * W, ((13.2 - c.lat) / 17.8) * H];

  PP.geo = { CITIES, byId, roadKm, haversine, quote, insights, DEFAULT_RATES, rates, project };
})();
