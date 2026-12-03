(function (PP) {
  'use strict';

  function precioUnitario(oferta, qty) {
    const escalas = oferta.escalas ?? [];
    // El primer tramo fija el mínimo cuando la oferta no indica uno explícito.
    if (!Number.isFinite(qty) || qty <= 0 || qty < (oferta.minimo ?? escalas[0]?.desde)) return null;
    const fin = escalas.findIndex(escala => escala.desde > qty);
    // Toda la compra usa el precio del último tramo alcanzado.
    const tramo = escalas[fin < 0 ? escalas.length - 1 : fin - 1];
    if (!tramo || !Number.isFinite(tramo.precio)) return null;
    return { precio: tramo.precio, tramo, siguiente: escalas[fin] ?? null };
  }

  function calcularFlete(origen, destino, tarifas, pesoReal, volumen) {
    if (origen && origen === destino) {
      return { valor: 0, tarifa: null, pesoCobradoKg: 0, texto: 'misma ciudad, sin flete' };
    }
    let mejor = { valor: null, tarifa: null, pesoCobradoKg: null, texto: 'Sin tarifa publicada para esta ruta' };
    if (!origen || !destino) return mejor;
    for (const tarifa of tarifas) {
      const ciudades = tarifa.cities ?? [];
      if (ciudades.length && !(ciudades.includes(origen) && ciudades.includes(destino))) continue;

      // El peso facturable es el mayor entre el peso real y el equivalente del volumen.
      const pesoCobradoKg = Math.max(pesoReal, volumen * (tarifa.factor ?? 0));
      let base;
      let cuenta;
      if (tarifa.mode === 'kg' && tarifa.perKg != null) {
        base = tarifa.perKg * pesoCobradoKg;
        cuenta = `${PP.fmt.num(pesoCobradoKg)} kg × ${PP.fmt.num(tarifa.perKg)} COP/kg`;
      } else if (tarifa.mode === 'km' && tarifa.perKm != null) {
        // El catálogo ubica las dos ciudades antes de calcular la distancia por carretera.
        const ciudadOrigen = PP.geo.byId ? PP.geo.byId(origen) : origen;
        const ciudadDestino = PP.geo.byId ? PP.geo.byId(destino) : destino;
        if (!ciudadOrigen || !ciudadDestino) continue;
        const km = PP.geo.roadKm(ciudadOrigen, ciudadDestino);
        if (!Number.isFinite(km) || km <= 0) continue;
        base = tarifa.perKm * km;
        cuenta = `${PP.fmt.num(km)} km × ${PP.fmt.num(tarifa.perKm)} COP/km`;
      } else if (tarifa.mode === 'fijo' && tarifa.fixed != null) {
        base = tarifa.fixed;
        cuenta = `tarifa fija de ${PP.fmt.num(base)} COP`;
      } else {
        continue;
      }

      // Se aplica el mínimo de la tarifa y se conserva el menor flete de la ruta.
      const minimo = tarifa.min ?? 0;
      const valor = Math.max(minimo, base);
      if (!Number.isFinite(valor) || (mejor.valor !== null && valor >= mejor.valor)) continue;
      const texto = `Flete de ${PP.fmt.num(valor)} COP por ${cuenta}${minimo > base ? ', aplicando el mínimo' : ''}.`;
      mejor = { valor, tarifa, pesoCobradoKg, texto };
    }
    return mejor;
  }

  function costoOferta(oferta, qty, ctx = {}) {
    const escala = precioUnitario(oferta, qty);
    if (!escala) return { ok: false, why: 'Cantidad sin precio disponible o inferior al pedido mínimo', oferta, qty };

    // Para las ofertas en dólares se conserva la tasa usada para convertir el precio.
    const trm = oferta.moneda === 'USD' ? ctx.trm ?? PP.live.trmNow() : null;
    if (oferta.moneda === 'USD' && (!Number.isFinite(trm) || trm <= 0)) {
      return { ok: false, why: 'Sin TRM disponible', oferta, qty };
    }
    const precioUnit = escala.precio;
    const precioUnitCop = precioUnit * (trm ?? 1);
    const producto = precioUnitCop * qty;

    const db = PP.db();
    const proveedor = db.suppliers?.find(item => item.id === oferta.proveedorId);
    const origen = oferta.origen || proveedor?.city;
    // El peso y el volumen de la ruta corresponden a todas las unidades del pedido.
    const pesoReal = (oferta.pesoUnitKg ?? 0) * qty;
    const volumen = (oferta.volUnitM3 ?? 0) * qty;
    const flete = calcularFlete(origen, ctx.destino, ctx.tarifas ?? db.carrierRates ?? [], pesoReal, volumen);

    // Seguro e IVA se calculan por separado sobre el valor de la mercancía.
    const tasaSeguro = flete.tarifa?.seguro ?? 0;
    const seguro = producto * (tasaSeguro / 100);
    const iva = oferta.iva ?? ctx.iva ?? null;
    const ivaNoDefinido = iva === null;
    const impuestos = producto * ((iva ?? 0) / 100);
    // Si falta el flete o el IVA, el total solo suma los valores conocidos.
    const total = producto + (flete.valor ?? 0) + seguro + impuestos;
    const porUnidad = total / qty;
    const dias = (oferta.entregaDias ?? 0) + (flete.tarifa?.days ?? 0);
    const num = PP.fmt.num;
    const explicacion = [
      `${num(qty)} unidades × ${num(precioUnitCop)} COP por unidad = ${num(producto)} COP de mercancía.`,
      flete.texto,
      `Seguro de ${tasaSeguro} % sobre la mercancía = ${num(seguro)} COP.`,
      ivaNoDefinido ? 'IVA sin definir. Se omite del total.' : `IVA de ${iva} % sobre la mercancía = ${num(impuestos)} COP.`,
      `Total de ${num(total)} COP ÷ ${num(qty)} unidades = ${num(porUnidad)} COP por unidad.`,
      `Entrega de la oferta más el tiempo de transporte = ${num(dias)} días.`
    ];
    if (trm !== null) explicacion.unshift(`${num(precioUnit)} USD × ${num(trm)} COP/USD = ${num(precioUnitCop)} COP por unidad.`);

    return {
      ok: true, why: null, oferta, qty, precioUnit, precioUnitCop, trm, producto, flete,
      seguro, impuestos, ivaNoDefinido, total, porUnidad, dias, pagoDias: oferta.pagoDias ?? 0,
      confiabilidad: proveedor?.calificacion ?? 3,
      incompleto: flete.valor === null || ivaNoDefinido, explicacion
    };
  }

  // Cada peso corresponde, en orden, a costo, tiempo, confiabilidad y plazo de pago.
  const pesos = {
    barato: [.6, .15, .15, .1],
    rapido: [.25, .5, .15, .1],
    confiable: [.3, .15, .45, .1],
    equilibrado: [.4, .25, .2, .15]
  };
  const criterios = ['total', 'dias', 'confiabilidad', 'pagoDias'];

  function ranking(ofertas, qty, ctx, prioridad) {
    const aptas = [];
    const descartadas = [];
    for (const oferta of ofertas) {
      const resultado = costoOferta(oferta, qty, ctx);
      (resultado.ok ? aptas : descartadas).push(resultado);
    }

    const ponderacion = Object.hasOwn(pesos, prioridad) ? pesos[prioridad] : pesos.equilibrado;
    for (const resultado of aptas) resultado.puntaje = 0;
    // Puntaje proporcional (no «del peor al mejor»): así una diferencia pequeña no pesa como una grande.
    //  costo: el más barato ÷ este costo (1 = el más barato) · tiempo: 1 ÷ (1 + días de más ÷ 7): una semana de demora lo deja en la mitad
    //  confiabilidad: calificación ÷ 5 · plazo de pago: días de plazo ÷ 60 (tope 1).
    const minCosto = Math.min(...aptas.map(r => r.total));
    const minDias = Math.min(...aptas.map(r => Math.max(1, r.dias)));
    for (const resultado of aptas) {
      const partes = [
        resultado.total > 0 ? minCosto / resultado.total : 1,
        1 / (1 + Math.max(0, resultado.dias - minDias) / 7),
        Math.min(1, (resultado.confiabilidad || 3) / 5),
        Math.min(1, (resultado.pagoDias || 0) / 60)
      ];
      resultado.puntaje = partes.reduce((suma, valor, i) => suma + ponderacion[i] * valor, 0);
    }
    // Regla de sentido común: si una opción es más cara Y más lenta que otra, nunca queda por encima de ella.
    for (const a of aptas) for (const b of aptas) {
      if (a !== b && a.total >= b.total && a.dias >= b.dias && (a.total > b.total || a.dias > b.dias) && a.puntaje >= b.puntaje) a.puntaje = b.puntaje - 0.001;
    }
    aptas.sort((a, b) => b.puntaje - a.puntaje);
    for (const resultado of aptas) resultado.puntaje = Math.min(1, resultado.puntaje);
    for (const resultado of descartadas) resultado.puntaje = 0;
    return aptas.concat(descartadas).map((resultado, indice) => ({ ...resultado, rank: indice + 1 }));
  }

  function nombreOferta(oferta) {
    return PP.db().suppliers?.find(item => item.id === oferta.proveedorId)?.name ?? oferta.nombre ?? oferta.name;
  }

  function puntoCambio(ofertas, ctx, prioridad, desde, hasta, paso) {
    if (![desde, hasta, paso].every(Number.isFinite) || paso <= 0) return null;
    let lider;
    // Se revisa cada cantidad del barrido hasta hallar dos líderes distintos.
    for (let cantidad = desde; cantidad <= hasta;) {
      const actual = ranking(ofertas, cantidad, ctx, prioridad)[0];
      if (actual?.ok) {
        if (lider && lider !== actual.oferta) {
          return { cantidad, de: nombreOferta(lider) ?? lider, a: nombreOferta(actual.oferta) ?? actual.oferta };
        }
        lider = actual.oferta;
      }
      const siguiente = cantidad + paso;
      if (siguiente <= cantidad) break;
      cantidad = siguiente;
    }
    return null;
  }

  function avisoEscala(resultado) {
    if (!resultado?.ok) return null;
    const { precio, siguiente } = precioUnitario(resultado.oferta, resultado.qty) ?? {};
    if (!siguiente) return null;
    // La diferencia de precio se expresa en la moneda original de la oferta.
    return { faltan: siguiente.desde - resultado.qty, ahorroPorUnidad: precio - siguiente.precio, precioNuevo: siguiente.precio };
  }

  function frase(r1, r2) {
    if (!r1?.ok || !r2?.ok) return 'Faltan opciones con precio para comparar.';
    const nombre = nombreOferta(r1.oferta) ?? 'La primera oferta';
    const diferencia = r1.total - r2.total;
    // El porcentaje usa como referencia el total de la segunda oferta.
    const porcentaje = r2.total > 0 ? Math.round(100 * Math.abs(diferencia) / r2.total) : 0;
    const magnitud = porcentaje ? `${PP.fmt.num(porcentaje)} % ` : '';
    const costo = diferencia === 0 ? 'cuesta lo mismo' : `es ${magnitud}más ${diferencia < 0 ? 'barata' : 'cara'} en total`;
    const demora = r1.dias - r2.dias;
    const conector = (diferencia < 0 && demora > 0) || (diferencia > 0 && demora < 0) ? ', pero' : ' y además';
    const dias = `${PP.fmt.num(demora)} ${demora === 1 ? 'día' : 'días'}`;
    const tiempo = demora > 0 ? `tarda ${dias} más` : demora < 0 ? 'llega antes' : 'tarda lo mismo';
    return `${nombre} ${costo}${conector} ${tiempo}`;
  }

  function pascua(año) {
    // El cómputo gregoriano de Meeus/Jones/Butcher ajusta el ciclo lunar por siglo.
    const cicloLunar = año % 19;
    const siglo = Math.floor(año / 100);
    const añoDelSiglo = año % 100;
    const ajusteBisiesto = Math.floor(siglo / 4);
    const ajusteSolar = Math.floor((siglo + 8) / 25);
    const ajusteLunar = Math.floor((siglo - ajusteSolar + 1) / 3);
    const lunaLlena = (19 * cicloLunar + siglo - ajusteBisiesto - ajusteLunar + 15) % 30;
    // Se calcula el domingo siguiente a la luna llena eclesiástica y su mes y día.
    const domingo = (32 + 2 * (siglo % 4) + 2 * Math.floor(añoDelSiglo / 4) - lunaLlena - añoDelSiglo % 4) % 7;
    const correccion = Math.floor((cicloLunar + 11 * lunaLlena + 22 * domingo) / 451);
    const fecha = lunaLlena + domingo - 7 * correccion + 114;
    return new Date(Date.UTC(año, Math.floor(fecha / 31) - 1, fecha % 31 + 1));
  }

  function festivos(año) {
    const resultado = [];
    const agregar = (fecha, nombre) => resultado.push({ fecha: fecha.toISOString().slice(0, 10), nombre });
    // UTC conserva las fechas civiles aunque el equipo tenga otra zona horaria.
    const fija = (mes, dia, nombre, trasladable = false) => {
      const fecha = new Date(Date.UTC(año, mes - 1, dia));
      // Si cae en lunes, el desplazamiento es cero. El resto pasa al lunes siguiente.
      if (trasladable) fecha.setUTCDate(fecha.getUTCDate() + (8 - fecha.getUTCDay()) % 7);
      agregar(fecha, nombre);
    };
    fija(1, 1, 'Año Nuevo');
    fija(1, 6, 'Día de Reyes', true);
    fija(3, 19, 'San José', true);
    fija(5, 1, 'Día del Trabajo');
    fija(6, 29, 'San Pedro y San Pablo', true);
    fija(7, 20, 'Día de la Independencia');
    fija(8, 7, 'Batalla de Boyacá');
    fija(8, 15, 'Asunción de la Virgen', true);
    fija(10, 12, 'Día de la Diversidad Étnica y Cultural', true);
    fija(11, 1, 'Todos los Santos', true);
    fija(11, 11, 'Independencia de Cartagena', true);
    fija(12, 8, 'Inmaculada Concepción');
    fija(12, 25, 'Navidad');

    // Los desplazamientos de Ascensión, Corpus y Sagrado Corazón ya incluyen el traslado al lunes.
    const domingo = pascua(año);
    for (const [dias, nombre] of [
      [-3, 'Jueves Santo'], [-2, 'Viernes Santo'], [43, 'Ascensión del Señor'],
      [64, 'Corpus Christi'], [71, 'Sagrado Corazón de Jesús']
    ]) {
      const fecha = new Date(domingo);
      fecha.setUTCDate(fecha.getUTCDate() + dias);
      agregar(fecha, nombre);
    }
    return resultado.sort((a, b) => a.fecha.localeCompare(b.fecha));
  }

  function proximosFestivos(n = 3, desde = PP.today?.() ?? new Date().toLocaleDateString('sv-SE')) {
    const resultado = [];
    if (!Number.isFinite(n) || n < 1 || !/^\d{4}-\d{2}-\d{2}$/.test(desde)) return resultado;
    // Se incluye la fecha inicial y se continúa en el siguiente año si faltan resultados.
    for (let año = Number(desde.slice(0, 4)); resultado.length < n && año <= 9999; año++) {
      for (const festivo of festivos(año)) {
        if (festivo.fecha >= desde && resultado.length < n) resultado.push(festivo);
      }
    }
    return resultado;
  }

  PP.compra = { precioUnitario, costoOferta, ranking, puntoCambio, avisoEscala, frase };
  PP.festivos = festivos;
  PP.proximosFestivos = proximosFestivos;
})(window.PP);
