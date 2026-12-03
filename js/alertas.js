/* Panorama · alertas accionables: cruzan los datos de la empresa (ofertas, decisiones, tareas)
   con los del mercado (dólar del día, festivos, pronóstico de lluvia). Cada alerta trae su acción.
   Solo se usan datos con fuente: TRM (Superintendencia Financiera), festivos (Ley 51 de 1983), clima (Open-Meteo). */
(function () {
  'use strict';
  const { fmt } = PP;
  const dias = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  const plural = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);

  // TRM vigente en una fecha (el último dato publicado hasta ese día).
  function trmEn(fecha) {
    const p = (PP.live.trm().points || []).filter(x => x.date <= fecha);
    return p.length ? p[p.length - 1].value : null;
  }

  function alertas() {
    const d = PP.db() || {}, c = PP.co() || {}, hoy = PP.today(), out = [];
    const prov = id => (d.suppliers || []).find(s => s.id === id)?.name || 'tu proveedor';
    const ofertas = (d.ofertas || []).filter(o => !o.demo || d.demo);
    const equipo = !['solo'].includes(c.size);

    // 1) Cotizaciones que vencen pronto o ya vencieron
    ofertas.filter(o => o.vigencia).forEach(o => {
      const n = dias(hoy, o.vigencia);
      if (n >= 0 && n <= 3) out.push({ nivel: 'alta', texto: `La cotización de ${prov(o.proveedorId)} para ${o.producto.toLowerCase()} ${n === 0 ? 'vence hoy' : 'vence en ' + plural(n, 'día', 'días')}.`, detalle: 'Si te sirve, decide antes de que cambie el precio.', accion: { label: 'Revisar oferta', go: 'comprar', intent: { producto: o.producto } }, demo: o.demo });
      else if (n < 0 && n >= -15) out.push({ nivel: 'media', texto: `Venció la cotización de ${prov(o.proveedorId)} para ${o.producto.toLowerCase()}.`, detalle: 'Pide un precio actualizado antes de comprar.', accion: { label: 'Pedir nueva cotización', go: 'comprar', intent: { producto: o.producto } }, demo: o.demo });
    });

    // 2) El dólar cambió desde que te cotizaron en USD
    const usd = ofertas.filter(o => o.moneda === 'USD' && o.fecha);
    const hoyTrm = PP.live.trmNow();
    if (usd.length && hoyTrm) {
      const cambios = usd.map(o => ({ o, antes: trmEn(o.fecha) })).filter(x => x.antes).map(x => ({ ...x, pct: (hoyTrm - x.antes) / x.antes * 100 }));
      const fuertes = cambios.filter(x => Math.abs(x.pct) >= 2);
      if (fuertes.length) {
        const prom = fuertes.reduce((s, x) => s + x.pct, 0) / fuertes.length, sube = prom > 0;
        const ej = fuertes[0], precio = ej.o.escalas?.[0]?.precio || 0;
        out.push({ nivel: sube ? 'alta' : 'media', texto: `El dólar ${sube ? 'subió' : 'bajó'} ${fmt.num(Math.abs(prom), 1)} % desde que te cotizaron: ${plural(fuertes.length, 'oferta en dólares cambió', 'ofertas en dólares cambiaron')} de precio en pesos.`,
          detalle: precio ? `Ejemplo: ${ej.o.producto} pasó de ${fmt.cop(precio * ej.antes)} a ${fmt.cop(precio * hoyTrm)} por ${ej.o.unidad || 'unidad'}. Fuente del dólar: Superintendencia Financiera.` : 'Fuente del dólar: Superintendencia Financiera.',
          accion: { label: 'Ver comparación', go: 'comprar', intent: { producto: ej.o.producto } }, demo: ej.o.demo });
      }
    }

    // 3) Decisiones: por aprobar y por cerrar
    const decs = (d.decisions || []).filter(x => x.v === 2);
    const pend = decs.filter(x => x.estado === 'propuesta');
    if (pend.length) out.push({ nivel: 'media', texto: equipo ? `${plural(pend.length, 'decisión espera', 'decisiones esperan')} aprobación.` : `Tienes ${plural(pend.length, 'decisión pendiente', 'decisiones pendientes')} por definir.`, detalle: pend[0].titulo, accion: { label: equipo ? 'Revisar y aprobar' : 'Decidir', go: 'decisiones', intent: { abrir: pend[0].id } }, demo: pend[0].demo });
    decs.filter(x => x.estado === 'ejecutada' && x.costoReal == null).slice(0, 2).forEach(x => out.push({ nivel: 'media', texto: `¿Cómo salió «${x.titulo}»?`, detalle: 'Anota el costo real para saber si acertaste y calificar al proveedor.', accion: { label: 'Anotar costo real', go: 'decisiones', intent: { abrir: x.id } }, demo: x.demo }));

    // 4) Festivo cercano (afecta entregas y envíos)
    const fest = (PP.proximosFestivos ? PP.proximosFestivos(2) : []).find(f => dias(hoy, f.fecha) <= 7);
    if (fest) {
      const envios = decs.filter(x => x.tipo === 'envio' && ['propuesta', 'aprobada'].includes(x.estado));
      const dia = new Date(fest.fecha + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
      out.push({ nivel: envios.length ? 'alta' : 'info', texto: `El festivo del ${dia} (${fest.nombre}) puede retrasar ${envios.length ? 'tu envío' : 'envíos y entregas'}.`, detalle: 'Las transportadoras y muchos proveedores no despachan ese día.', accion: { label: envios.length ? 'Revisar envío' : 'Ver envíos', go: envios.length ? 'decisiones' : 'envios', intent: envios.length ? { abrir: envios[0].id } : null } });
    }

    // 5) Lluvia fuerte en tu ciudad en los próximos 3 días (Open-Meteo)
    const city = PP.geo.byId(c.city);
    if (city) {
      const lluvia = (PP.live.weather(city).points || []).filter(p => p.date >= hoy && dias(hoy, p.date) <= 3 && p.value >= 20)[0];
      if (lluvia) out.push({ nivel: 'info', texto: `Lluvia fuerte el ${new Date(lluvia.date + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'long' })} en ${city.name} (${fmt.num(lluvia.value, 0)} mm).`, detalle: 'Revisa vías y despachos con tiempo. Fuente: Open-Meteo.', accion: { label: 'Ver envíos', go: 'envios' } });
    }

    // 6) Tareas vencidas
    const vencidas = (d.tasks || []).filter(t => !t.hecha && t.para && t.para < hoy);
    if (vencidas.length) out.push({ nivel: 'media', texto: `${plural(vencidas.length, 'tarea está vencida', 'tareas están vencidas')}.`, detalle: vencidas[0].titulo, accion: { label: 'Ver decisiones', go: 'decisiones' } });

    // 7) Sin precios todavía: el primer paso útil
    if (!ofertas.length) out.push({ nivel: 'media', texto: 'Aún no tienes precios de proveedores.', detalle: 'Pega el mensaje de WhatsApp o el correo de una cotización y la app saca los precios por ti.', accion: { label: 'Pegar una cotización', pegar: true } });

    const orden = { alta: 0, media: 1, info: 2 };
    return out.sort((a, b) => orden[a.nivel] - orden[b.nivel]);
  }

  function ejecutar(a) {
    if (!a?.accion) return;
    if (a.accion.pegar) return PP.pegarCotizacion({ onSaved: () => PP.render() });
    a.accion.intent ? PP.goWith(a.accion.go, a.accion.intent) : PP.go(a.accion.go);
  }

  PP.alertas = alertas;
  PP.ejecutarAlerta = ejecutar;
})();
