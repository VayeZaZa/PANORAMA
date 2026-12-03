/* Panorama · «Pegar una cotización»: pegar → la app lee → la persona confirma → se guarda.
   NUNCA se guarda sin confirmación. Lo que el texto no trae aparece vacío con la marca «Falta». */
(function () {
  'use strict';
  const { h, fmt } = PP;
  const UNIDADES = ['und', 'kg', 'bulto', 'caja', 'paquete', 'rollo', 'saco', 'carga', 'arroba', 'litro', 'galón', 'm', 'tonelada', 'par'];

  function abrir({ producto = '', onSaved } = {}) {
    let leido = null, texto = '';
    PP.modal({ title: 'Pegar una cotización', wide: true, body(close) {
      const box = h('div', { class: 'pc' });
      const pegar = () => {
        PP.clear(box);
        const area = h('textarea', { class: 'pc-area', rows: 9, 'aria-label': 'Texto de la cotización', placeholder: 'Ej.: «100 a 299 und: $14.500 c/u · desde 300 und $13.200 · entrega 6 días · pago a 30 días»' }, texto);
        box.append(
          h('p', { class: 'pc-help' }, 'Pega aquí lo que te mandó el proveedor por WhatsApp, correo o texto. La app saca los precios, el mínimo, la entrega y la vigencia, y tú confirmas antes de guardar.'),
          area,
          h('div', { class: 'pc-actions' }, PP.btn('Leer cotización', () => {
            texto = area.value.trim();
            if (texto.length < 8) return PP.toast('Pega el mensaje del proveedor para poder leerlo.', 'bad');
            leido = PP.leerCotizacion(texto, { producto });
            confirmar();
          }, 'primary')));
        setTimeout(() => area.focus(), 50);
      };
      const confirmar = () => {
        PP.clear(box);
        const d = PP.db(), r = leido, falta = c => (!c ? h('span', { class: 'pc-falta' }, 'Falta') : null);
        const existentes = (d.suppliers || []);
        const match = existentes.find(s => r.proveedor && PP.web?.norm?.(s.name) === PP.web?.norm?.(r.proveedor));
        const v = { proveedorId: match?.id || '', proveedor: r.proveedor, producto: r.producto, unidad: r.unidad || 'und', moneda: r.moneda, escalas: r.escalas.map(e => ({ ...e })),
          minimo: r.minimo ?? '', entregaDias: r.entregaDias ?? '', pagoDias: r.pagoDias ?? '', vigencia: r.vigencia, iva: r.iva ?? '', condiciones: r.condiciones.join('. ') };
        const campo = (label, key, attrs = {}, faltante) => h('label', { class: 'pc-field' }, h('span', null, label, ' ', faltante ? falta(false) : null),
          h('input', { class: 'input', value: v[key] ?? '', oninput: e => { v[key] = e.target.value; }, ...attrs }));
        const filas = h('div', { class: 'pc-escalas' });
        const drawFilas = () => {
          PP.clear(filas).append(h('div', { class: 'pc-esc-head' }, h('span', null, 'Desde (cantidad)'), h('span', null, 'Precio por unidad'), h('span')),
            ...v.escalas.map((e, i) => h('div', { class: 'pc-esc-row' },
              h('input', { class: 'input', type: 'number', min: 1, value: e.desde, 'aria-label': 'Desde cantidad', oninput: ev => { e.desde = Number(ev.target.value); } }),
              h('input', { class: 'input', type: 'number', min: 0, step: 'any', value: e.precio, 'aria-label': 'Precio por unidad', oninput: ev => { e.precio = Number(ev.target.value); } }),
              h('button', { type: 'button', class: 'btn sm ghost', 'aria-label': 'Quitar tramo', onclick: () => { v.escalas.splice(i, 1); drawFilas(); } }, 'Quitar'))),
            h('button', { type: 'button', class: 'linkbtn', onclick: () => { v.escalas.push({ desde: (v.escalas.at(-1)?.desde || 0) + 100, precio: '' }); drawFilas(); } }, 'Agregar un tramo de precio'));
        };
        drawFilas();
        const sel = h('select', { class: 'input', 'aria-label': 'Proveedor', onchange: e => { v.proveedorId = e.target.value; nuevo.hidden = !!v.proveedorId; } },
          h('option', { value: '' }, 'Proveedor nuevo'), ...existentes.map(s => h('option', { value: s.id, selected: s.id === v.proveedorId }, s.name)));
        const nuevo = campo('Nombre del proveedor', 'proveedor', {}, !r.proveedor);
        nuevo.hidden = !!v.proveedorId;
        box.append(
          h('p', { class: 'pc-ok' }, r.faltan.length ? `Leímos la cotización. Revisa los datos; ${r.faltan.length === 1 ? 'falta 1 dato' : 'faltan ' + r.faltan.length + ' datos'}: ${r.faltan.join(', ').toLowerCase()}.` : 'Leímos todos los datos. Revísalos y guarda.'),
          h('div', { class: 'pc-grid' },
            h('label', { class: 'pc-field' }, h('span', null, 'Proveedor'), sel), nuevo,
            campo('Producto', 'producto', {}, !r.producto),
            h('label', { class: 'pc-field' }, h('span', null, 'Unidad ', !r.unidad ? falta(false) : null), h('select', { class: 'input', onchange: e => { v.unidad = e.target.value; } }, [...new Set([v.unidad, ...UNIDADES])].map(u => h('option', { value: u, selected: u === v.unidad }, u)))),
            h('label', { class: 'pc-field' }, h('span', null, 'Moneda'), h('select', { class: 'input', onchange: e => { v.moneda = e.target.value; } }, ['COP', 'USD'].map(m => h('option', { value: m, selected: m === v.moneda }, m === 'COP' ? 'Pesos (COP)' : 'Dólares (USD)'))))),
          h('h4', null, 'Precios por cantidad ', !r.escalas.length ? falta(false) : null), filas,
          h('div', { class: 'pc-grid' },
            campo('Pedido mínimo', 'minimo', { type: 'number', min: 0 }, r.minimo == null),
            campo('Entrega (días)', 'entregaDias', { type: 'number', min: 0 }, r.entregaDias == null),
            campo('Plazo de pago (días, 0 = contado)', 'pagoDias', { type: 'number', min: 0 }, r.pagoDias == null),
            campo('Válida hasta', 'vigencia', { type: 'date' }, !r.vigencia),
            campo('IVA (%) · vacío si no lo dice', 'iva', { type: 'number', min: 0, max: 30 }, false),
            campo('Condiciones', 'condiciones', {}, false)),
          h('details', { class: 'pc-orig' }, h('summary', null, 'Ver el texto original'), h('pre', null, texto)),
          h('div', { class: 'pc-actions' },
            h('button', { type: 'button', class: 'linkbtn', onclick: pegar }, 'Volver a pegar'),
            PP.btn('Guardar cotización', () => {
              const escalas = v.escalas.filter(e => Number(e.desde) > 0 && Number(e.precio) > 0).map(e => ({ desde: Number(e.desde), precio: Number(e.precio) })).sort((a, b) => a.desde - b.desde);
              if (!v.producto.trim()) return PP.toast('Escribe qué producto es.', 'bad');
              if (!escalas.length) return PP.toast('Falta al menos un precio. Escríbelo en «Precios por cantidad».', 'bad');
              if (!v.proveedorId && !v.proveedor.trim()) return PP.toast('Escribe el nombre del proveedor.', 'bad');
              let provId = v.proveedorId;
              if (!provId) provId = PP.upsert('suppliers', { name: v.proveedor.trim(), tipo: 'producto', category: v.producto.trim(), city: PP.co().city, verificado: false, source: 'Cotización pegada', notas: '' }).id;
              const prov = PP.db().suppliers.find(s => s.id === provId);
              const num = x => (x === '' || x == null ? null : Number(x));
              const oferta = PP.upsert('ofertas', { proveedorId: provId, producto: v.producto.trim(), unidad: v.unidad, moneda: v.moneda, escalas, minimo: num(v.minimo) ?? escalas[0].desde,
                entregaDias: num(v.entregaDias), pagoDias: num(v.pagoDias), iva: num(v.iva), vigencia: v.vigencia || '', condiciones: v.condiciones, origen: prov?.city || PP.co().city,
                fuente: 'cotizado', fecha: PP.today(), textoOriginal: texto.slice(0, 4000) });
              PP.toast('Cotización guardada');
              close();
              onSaved?.(oferta);
            }, 'primary')));
      };
      pegar();
      return box;
    } });
  }

  PP.pegarCotizacion = abrir;
})();
