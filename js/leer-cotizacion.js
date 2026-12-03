/* Panorama · lector de cotizaciones pegadas (WhatsApp, correo o texto), SIN inteligencia artificial.
   Reconoce los patrones más comunes en español de Colombia. Lo que el texto no trae queda vacío y en
   «faltan»: nunca se inventa un dato. Siempre se muestra una pantalla de confirmación antes de guardar. */
(function () {
  'use strict';
  const root = typeof window !== 'undefined' ? window : globalThis;
  const PP = root.PP || (root.PP = {});

  const UNIDADES = { und: 'und', unds: 'und', unid: 'und', unidad: 'und', unidades: 'und', u: 'und', pza: 'und', piezas: 'und', pares: 'par', par: 'par',
    kg: 'kg', kilo: 'kg', kilos: 'kg', kilogramos: 'kg', bulto: 'bulto', bultos: 'bulto', caja: 'caja', cajas: 'caja', paquete: 'paquete', paquetes: 'paquete',
    rollo: 'rollo', rollos: 'rollo', saco: 'saco', sacos: 'saco', carga: 'carga', cargas: 'carga', arroba: 'arroba', arrobas: 'arroba', litro: 'litro', litros: 'litro', galon: 'galón', 'galón': 'galón', galones: 'galón', metro: 'm', metros: 'm', ton: 'tonelada', tonelada: 'tonelada', toneladas: 'tonelada' };
  const UNI = Object.keys(UNIDADES).sort((a, b) => b.length - a.length).join('|');
  const sinTildes = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

  /* "12.500" → 12500 · "12,5" → 12.5 · "2.6" (USD) → 2.6 · "1.250.000" → 1250000 */
  function numero(txt, usd) {
    let s = String(txt).replace(/\s/g, '');
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
    else if (/^\d+,\d+$/.test(s)) s = s.replace(',', '.');
    else if (/^\d+\.\d{3}$/.test(s) && !usd) s = s.replace('.', '');
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }
  const PRECIO = '(?:(us\\$|usd|u\\$s|\\$|cop)\\s*)?(\\d{1,3}(?:[.,]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)\\s*(usd|d[oó]lares|pesos|cop)?';
  const monedaDe = (pre, post) => /us|d[oó]lar/i.test((pre || '') + (post || '')) ? 'USD' : 'COP';

  function leer(texto, contexto = {}) {
    const original = String(texto || '');
    const t = original.replace(/\r/g, '');
    const plano = sinTildes(t.toLowerCase());
    const out = { proveedor: '', producto: '', unidad: '', moneda: 'COP', escalas: [], minimo: null, entregaDias: null, pagoDias: null, vigencia: '', iva: null, condiciones: [], faltan: [] };
    const lineas = t.split('\n').map(l => l.trim()).filter(Boolean);

    // 1) Escalas de precio por cantidad. Patrones: «de 100 a 299 und $13.200», «desde 300 und: $12.100», «500 unidades a $11.000», «x100 und 14.500 c/u»
    const reEscala = new RegExp('(?:de|desde|x|por|a partir de|mas de|m[aá]s de)?\\s*(\\d{1,3}(?:[.,]\\d{3})*|\\d+)\\s*(?:a|-|hasta)?\\s*(?:\\d{1,3}(?:[.,]\\d{3})*|\\d+)?\\s*(' + UNI + ')\\b[^\\n$\\d]{0,24}?' + PRECIO, 'gi');
    for (const l of lineas) {
      reEscala.lastIndex = 0;
      let m;
      while ((m = reEscala.exec(l))) {
        const desde = numero(m[1]), usd = /us|d[oó]lar/i.test((m[3] || '') + (m[5] || ''));
        const precio = numero(m[4], usd);
        if (!desde || !precio || precio === desde) continue;
        if (!/[$]|cop|usd|pesos|d[oó]lar|c\/u|cada|unidad|und|precio|valor/i.test(l)) continue; // debe hablar de precio
        out.escalas.push({ desde, precio });
        out.moneda = monedaDe(m[3], m[5]);
        if (!out.unidad) out.unidad = UNIDADES[sinTildes(m[2].toLowerCase())] || m[2].toLowerCase();
      }
    }
    // Precio único sin cantidad («precio $12.500 c/u», «valor unitario: 12.500»)
    if (!out.escalas.length) {
      const m = new RegExp('(?:precio|valor|vale|cuesta|a)\\s*(?:unitario|por unidad|c\\/u)?\\s*:?\\s*' + PRECIO + '\\s*(?:c\\/u|cada uno|por unidad|la unidad|el kilo|\\/\\s*(' + UNI + '))?', 'i').exec(t);
      if (m && /[$]|cop|usd|pesos|d[oó]lar|c\/u|unitario|cada/i.test(m[0])) {
        const usd = /us|d[oó]lar/i.test((m[1] || '') + (m[3] || ''));
        const precio = numero(m[2], usd);
        if (precio) { out.escalas.push({ desde: 1, precio }); out.moneda = monedaDe(m[1], m[3]); if (m[4]) out.unidad = UNIDADES[sinTildes(m[4].toLowerCase())] || m[4]; }
      }
    }
    // Respaldo: un solo valor con $ en todo el texto («el bulto le queda en $168.000») = precio por unidad.
    if (!out.escalas.length) {
      const montos = [...t.matchAll(/(us\$|usd|\$)\s*(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)/gi)];
      const distintos = [...new Set(montos.map(m => m[2]))];
      if (distintos.length === 1) {
        const usd = /us/i.test(montos[0][1]);
        const precio = numero(distintos[0], usd);
        if (precio) {
          out.escalas.push({ desde: 1, precio }); out.moneda = usd ? 'USD' : 'COP';
          const u = new RegExp('\\b(?:el|la|los|las|cada|por)\\s+(' + UNI + ')\\b', 'i').exec(t);
          if (u && !out.unidad) out.unidad = UNIDADES[sinTildes(u[1].toLowerCase())] || u[1].toLowerCase();
        }
      }
    }
    out.escalas.sort((a, b) => a.desde - b.desde);
    out.escalas = out.escalas.filter((e, i, a) => !i || e.desde !== a[i - 1].desde);

    // 2) Pedido mínimo
    const mMin = new RegExp('(?:pedido|compra)?\\s*m[ií]nim[oa]\\s*(?:de|:)?\\s*(\\d{1,3}(?:[.,]\\d{3})*|\\d+)\\s*(' + UNI + ')?', 'i').exec(t);
    if (mMin) { out.minimo = numero(mMin[1]); if (!out.unidad && mMin[2]) out.unidad = UNIDADES[sinTildes(mMin[2].toLowerCase())] || mMin[2]; }
    if (out.minimo == null && out.escalas.length && out.escalas[0].desde > 1) out.minimo = out.escalas[0].desde;

    // 3) Entrega, pago, vigencia, IVA
    const mEnt = /(?:entrega|despacho|tiempo de entrega|llega|entregamos|despachamos)[^\d\n]{0,25}(\d{1,3})\s*(?:a\s*(\d{1,3})\s*)?d[ií]as?/i.exec(t)
      || /(\d{1,3})\s*d[ií]as?\s*(?:h[aá]biles\s*)?(?:de|para)\s*(?:entrega|despacho)/i.exec(t);
    if (mEnt) out.entregaDias = Number(mEnt[2] || mEnt[1]);
    if (/de contado|pago contado|contra ?entrega|anticipado|100\s*%\s*anticipo/i.test(t)) out.pagoDias = 0;
    const mPago = /(?:pago|cr[eé]dito|plazo)[^\d\n]{0,15}(\d{1,3})\s*d[ií]as/i.exec(t);
    if (mPago) out.pagoDias = Number(mPago[1]);
    const mVigF = /(?:v[aá]lid[ao]s?|vigencia|vigente)[^\d\n]{0,20}(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/i.exec(t);
    const mVigD = /(?:v[aá]lid[ao]s?|vigencia|vigente|precios? (?:sostenidos?|v[aá]lidos?))[^\d\n]{0,20}(\d{1,3})\s*d[ií]as/i.exec(t);
    const hoy = contexto.hoy || (PP.today ? PP.today() : new Date().toISOString().slice(0, 10));
    if (mVigF) { const y = mVigF[3].length === 2 ? '20' + mVigF[3] : mVigF[3]; out.vigencia = `${y}-${mVigF[2].padStart(2, '0')}-${mVigF[1].padStart(2, '0')}`; }
    else if (mVigD) { const d = new Date(hoy + 'T12:00:00'); d.setDate(d.getDate() + Number(mVigD[1])); out.vigencia = d.toISOString().slice(0, 10); }
    if (/iva\s*incluido|incluye\s*iva|con\s*iva/i.test(t)) { out.iva = 0; out.condiciones.push('Precios con IVA incluido'); }
    else { const mIva = /iva\s*(?:del?\s*)?(\d{1,2})\s*%|(\d{1,2})\s*%\s*(?:de\s*)?iva/i.exec(t); if (mIva) out.iva = Number(mIva[1] || mIva[2]); else if (/\+\s*iva|m[aá]s\s*iva|no incluye iva|antes de iva/i.test(t)) out.condiciones.push('Precios + IVA (tarifa no indicada)'); }
    if (/flete\s*(?:incluido|gratis)|env[ií]o\s*gratis|incluye\s*(?:el\s*)?(?:flete|transporte|env[ií]o)/i.test(t)) out.condiciones.push('Flete incluido');
    else if (/flete\s*(?:no incluido|por cuenta|aparte)|no incluye\s*(?:flete|transporte)/i.test(t)) out.condiciones.push('Flete no incluido');

    // 4) Proveedor: línea con forma de empresa, o firma («Atentamente, …»)
    const firma = /(?:atentamente|cordialmente|saludos)[,.\s]*\n?\s*([^\n]{3,60})/i.exec(t);
    const empresa = lineas.find(l => /\b(s\.?a\.?s\.?|ltda\.?|s\.?a\.?|e\.?u\.?|distribuidora|comercializadora|ferreter[ií]a|importadora|industrias?|empaques|textiles|agro\w*|dep[oó]sito)\b/i.test(l) && l.length < 70 && !/\$|\d{3,}/.test(l));
    out.proveedor = (empresa || (firma && firma[1]) || '').replace(/^(atentamente|cordialmente|saludos)[,.:\s]*/i, '').replace(/^(de|desde|por)\s*:?\s*/i, '').replace(/[*_]/g, '').trim();

    // 5) Producto: «Producto: …», «cotización de …», o lo que la persona venía buscando
    const mProd = /(?:producto|referencia|art[ií]culo|item)\s*:\s*([^\n]{3,80})/i.exec(t) || /cotizaci[oó]n\s*(?:de|para|del)\s+([^\n.:]{3,60})/i.exec(t);
    out.producto = (mProd ? mProd[1] : '').replace(/[*_]/g, '').trim() || contexto.producto || '';

    // 6) Qué falta (no se inventa)
    const etiquetas = { proveedor: 'Proveedor', producto: 'Producto', precio: 'Precio', unidad: 'Unidad', entregaDias: 'Tiempo de entrega', pagoDias: 'Forma de pago', vigencia: 'Vigencia' };
    if (!out.proveedor) out.faltan.push(etiquetas.proveedor);
    if (!out.producto) out.faltan.push(etiquetas.producto);
    if (!out.escalas.length) out.faltan.push(etiquetas.precio);
    if (!out.unidad) out.faltan.push(etiquetas.unidad);
    if (out.entregaDias == null) out.faltan.push(etiquetas.entregaDias);
    if (out.pagoDias == null) out.faltan.push(etiquetas.pagoDias);
    if (!out.vigencia) out.faltan.push(etiquetas.vigencia);
    void plano;
    return out;
  }

  PP.leerCotizacion = leer;
  if (typeof module !== 'undefined') module.exports = { leer, numero };
})();
