/* Panorama Pro · Inventario: stock, cobertura, márgenes, clasificación ABC y pedidos sugeridos. */
(function () {
  'use strict';
  const { h, icon, fmt } = PP;
  let filter = '', view = 'todos';
  const cover = p => (p.monthlySales > 0 ? (p.stock / p.monthlySales) * 30 : Infinity);
  const marginPct = p => (p.price > 0 ? ((p.price - p.cost) / p.price) * 100 : NaN);

  function edit(p = {}) {
    const f = h('form', { class: 'form-grid two' },
      PP.field({ label: 'Nombre', name: 'name', value: p.name, required: true, span: 'span-2' }),
      PP.field({ label: 'Código / SKU', name: 'sku', value: p.sku }),
      PP.field({ label: 'Categoría', name: 'category', value: p.category }),
      PP.field({ label: 'Costo unitario', name: 'cost', type: 'number', value: p.cost, prefix: '$' }),
      PP.field({ label: 'Precio de venta', name: 'price', type: 'number', value: p.price, prefix: '$', hint: 'Déjalo vacío si es insumo' }),
      PP.field({ label: 'Stock actual', name: 'stock', type: 'number', value: p.stock }),
      PP.field({ label: 'Stock mínimo', name: 'minStock', type: 'number', value: p.minStock, hint: 'Te avisamos al llegar aquí' }),
      PP.field({ label: 'Unidad', name: 'unit', value: p.unit, list: 'pp-unidades', placeholder: (PP.tema?.unidades(PP.co()) || [['und']])[0][0], hint: PP.tema ? 'De tu sector: ' + PP.tema.unidades(PP.co()).map(([n, kg]) => kg && kg !== 1 ? n + ' (' + fmt.num(kg, kg % 1 ? 1 : 0) + ' kg)' : n).join(', ') : null }),
      h('datalist', { id: 'pp-unidades' }, (PP.tema?.unidades(PP.co()) || []).map(([n]) => h('option', { value: n }))),
      PP.field({ label: 'Ventas o consumo al mes', name: 'monthlySales', type: 'number', value: p.monthlySales, hint: 'Para calcular cobertura' }),
      h('div', { class: 'span-all', style: { padding: '14px', background: 'var(--surface-2)', borderRadius: '14px' } },
        h('p', { class: 'small', style: { fontWeight: 600, marginBottom: '10px' } }, 'Para cotizar envíos (por unidad)'),
        h('div', { class: 'form-grid' }, PP.field({ label: 'Peso', name: 'weightKg', type: 'number', value: p.weightKg, suffix: 'kg' }), PP.field({ label: 'Largo', name: 'l', type: 'number', value: p.l, suffix: 'cm' }), PP.field({ label: 'Ancho', name: 'w', type: 'number', value: p.w, suffix: 'cm' }), PP.field({ label: 'Alto', name: 'h', type: 'number', value: p.h, suffix: 'cm' }))));
    PP.modal({ title: p.id ? 'Editar producto' : 'Nuevo producto', body: f, wide: true, actions: [
      ...(p.id ? [{ label: 'Eliminar', kind: 'danger', icon: 'trash', onClick: () => { PP.confirm('¿Eliminar ' + p.name + '?', { danger: true, ok: 'Eliminar' }).then(ok => { if (ok) { PP.db().quotes = PP.db().quotes.filter(q => q.productId !== p.id); PP.remove('products', p.id); PP.render(); } }); } }] : []),
      { label: 'Cancelar', kind: 'ghost' },
      { label: 'Guardar', kind: 'primary', onClick: () => {
        const v = PP.read(f); if (!v.name) { PP.toast('Escribe el nombre', 'bad'); return false; }
        ['cost', 'price', 'stock', 'minStock', 'monthlySales', 'weightKg', 'l', 'w', 'h'].forEach(k => { if (Number.isNaN(v[k])) v[k] = k === 'minStock' ? NaN : 0; });
        // Si la unidad del sector tiene peso conocido (carga = 125 kg, bulto = 50 kg…) y no se escribió el peso, se usa ese.
        const kgUnidad = PP.tema?.kgDe(PP.co(), v.unit);
        if (!(v.weightKg > 0) && kgUnidad) v.weightKg = kgUnidad;
        PP.upsert('products', { ...p, ...v }); PP.toast('Producto guardado'); PP.render(); } }] });
  }
  function adjust(p) {
    const f = h('form', { class: 'stack' }, h('p', { class: 'muted' }, 'Stock actual: ' + fmt.num(p.stock) + ' ' + (p.unit || 'und')),
      PP.field({ label: 'Movimiento', name: 'type', type: 'select', options: [['in', 'Entrada (compra, producción)'], ['out', 'Salida (venta, consumo)'], ['set', 'Conteo físico (fijar valor)']] }),
      PP.field({ label: 'Cantidad', name: 'qty', type: 'number', min: 0 }));
    PP.modal({ title: 'Ajustar stock · ' + p.name, body: f, actions: [{ label: 'Cancelar', kind: 'ghost' }, { label: 'Aplicar', kind: 'primary', onClick: () => {
      const v = PP.read(f); if (!(v.qty >= 0)) { PP.toast('Escribe una cantidad', 'bad'); return false; }
      p.stock = v.type === 'in' ? p.stock + v.qty : v.type === 'out' ? Math.max(0, p.stock - v.qty) : v.qty;
      PP.save(); PP.toast('Stock actualizado: ' + fmt.num(p.stock)); PP.render(); } }] });
  }
  function importCsv() {
    const inp = h('input', { type: 'file', accept: '.csv,text/csv', onchange: async e => {
      const file = e.target.files[0]; if (!file) return;
      const text = await file.text();
      const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim());
      const sep = (lines[0].match(/;/g) || []).length >= (lines[0].match(/,/g) || []).length ? ';' : ',';
      const split = l => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(s => s.trim()); };
      const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      const head = split(lines[0]).map(norm);
      const idx = k => head.findIndex(x => k.some(y => x.includes(y)));
      const map = { name: idx(['nombre', 'producto']), sku: idx(['sku', 'codigo']), category: idx(['categ']), cost: idx(['costo']), price: idx(['precio']), stock: idx(['stock', 'existencia', 'cantidad']), minStock: idx(['minim']), weightKg: idx(['peso']), monthlySales: idx(['venta', 'consumo']) };
      if (map.name < 0) return PP.toast('El archivo necesita una columna «nombre» o «producto».', 'bad');
      let n = 0;
      lines.slice(1, 5001).forEach(l => {
        const c = split(l); const name = c[map.name]; if (!name) return;
        const num = k => (map[k] >= 0 ? PP.n(c[map[k]]) : NaN);
        PP.db().products.push({ id: PP.uid(), name, sku: map.sku >= 0 ? c[map.sku] : '', category: map.category >= 0 ? c[map.category] : '', cost: num('cost') || 0, price: num('price') || 0, stock: num('stock') || 0, minStock: num('minStock'), weightKg: num('weightKg') || 0, monthlySales: num('monthlySales') || 0, unit: 'und', l: 0, w: 0, h: 0 });
        n++;
      });
      PP.save(); PP.toast(n + ' productos importados'); PP.render();
    } });
    PP.modal({ title: 'Importar productos desde CSV', body: h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'Columnas reconocidas (en cualquier orden): nombre, sku, categoría, costo, precio, stock, mínimo, peso, ventas mensuales. Separador coma o punto y coma. Puedes exportarlo desde Excel como «CSV UTF-8».'), inp,
      h('button', { class: 'linkbtn', type: 'button', onclick: () => PP.exp.csv('plantilla-productos', ['nombre', 'sku', 'categoria', 'costo', 'precio', 'stock', 'minimo', 'peso', 'ventas_mes'].map(k => ({ label: k, key: k })), [{ nombre: 'Producto ejemplo', sku: 'P-001', categoria: 'General', costo: 10000, precio: 18000, stock: 50, minimo: 10, peso: 0.5, ventas_mes: 30 }]) }, icon('download', 'sm'), 'Descargar plantilla')) });
  }

  PP.register({
    id: 'inventario', title: 'Inventario', icon: 'box', group: 'operacion', order: 2, desc: 'Stock, cobertura, márgenes y ABC',
    render(el) {
      if (PP.intent === 'new') setTimeout(() => edit(), 50);
      const d = PP.db(), inv = PP.metrics.inventory();
      el.append(PP.hero({ title: 'Inventario', text: 'Qué tienes, qué se está acabando y qué pedir.', art: PPArt.inventario,
        actions: [PP.btn('Nuevo producto', () => edit(), 'primary', 'plus'), PP.btn('Importar CSV', importCsv, 'soft', 'upload')] }));
      el.append(PP.source({ name: d.demo ? 'Inventario registrado, incluidos ejemplos' : 'Precios y existencias registrados', kind: 'tuyo' }));
      if (!d.products.length) return el.append(PP.card(null, null, PP.empty({ art: PPArt.inventario, title: 'Tu inventario está vacío', text: 'Agrega tus productos o insumos uno a uno, o impórtalos desde un CSV de Excel.', action: h('div', { class: 'row' }, PP.btn('Nuevo producto', () => edit(), 'primary', 'plus'), PP.btn('Importar CSV', importCsv, 'ghost', 'upload')) })));
      const covers = d.products.map(cover).filter(Number.isFinite);
      el.append(h('div', { class: 'grid g4' },
        PP.kpi({ label: 'Valor del inventario', value: fmt.copShort(inv.value), icon: 'wallet', sub: 'A costo · ' + inv.count + ' referencias' }),
        PP.kpi({ label: 'Por reabastecer', value: String(inv.low.length), icon: 'alert', tone: inv.low.length ? 'amber' : '', sub: inv.low.length ? 'En o bajo el mínimo' : 'Todo sobre el mínimo' }),
        PP.kpi({ label: 'Margen bruto promedio', value: fmt.pct(inv.margin), icon: 'chart', tone: inv.margin < 20 ? 'amber' : '', sub: 'Sobre precio de venta' }),
        PP.kpi({ label: 'Cobertura mediana', value: covers.length ? fmt.num(covers.sort((a, b) => a - b)[Math.floor(covers.length / 2)]) + ' días' : '—', icon: 'clock', tone: 'blue', sub: 'Con el ritmo actual de ventas' })));
      // Pedido sugerido
      const reorder = d.products.filter(p => p.monthlySales > 0 && cover(p) < 30).map(p => ({ p, qty: Math.ceil(p.monthlySales * 1.5 - p.stock) })).filter(x => x.qty > 0);
      if (reorder.length) el.append(h('div', { class: 'mt' }, PP.card('Pedido sugerido', PP.source({ name: 'Ventas mensuales y existencias · cobertura de 45 días', kind: 'estimado' }), h('div', null, PP.table([
        { label: 'Producto', render: x => x.p.name }, { label: 'Cobertura', cls: 'r', render: x => h('span', { style: { color: cover(x.p) < 10 ? 'var(--bad)' : 'var(--warn)', fontWeight: 700 } }, fmt.num(cover(x.p)) + ' días') },
        { label: 'Pedir', cls: 'r', render: x => h('strong', null, fmt.num(x.qty) + ' ' + (x.p.unit || 'und')) }, { label: 'Inversión', cls: 'r', render: x => fmt.cop(x.qty * x.p.cost) }
      ], reorder), h('div', { class: 'row mt-s' }, h('span', { class: 'small muted' }, 'Inversión total: ' + fmt.cop(PP.sum(reorder, x => x.qty * x.p.cost))),
        PP.enabled().some(m => m.id === 'proveedores') ? PP.btn('Comparar proveedores', () => PP.go('proveedores'), 'soft sm', 'handshake') : null)), null)));
      // Tabla
      const q = filter.toLowerCase();
      const rows = d.products.filter(p => (!q || (p.name + ' ' + (p.sku || '') + ' ' + (p.category || '')).toLowerCase().includes(q)) && (view === 'todos' || (view === 'bajo' && Number.isFinite(p.minStock) && p.stock <= p.minStock) || (view === 'venta' && p.price > 0)));
      const search = h('input', { class: 'input', type: 'search', placeholder: 'Buscar', value: filter, style: { maxWidth: '300px' }, 'aria-label': 'Buscar', oninput: e => { filter = e.target.value; clearTimeout(search.t); search.t = setTimeout(() => { PP.render(); const s = PP.$('input[type=search]', PP.$('#page')); if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); } }, 250); } });
      el.append(h('div', { class: 'section-title' }, h('h2', null, 'Productos'), h('div', { class: 'row' }, search, PP.seg([['todos', 'Todos'], ['bajo', 'Bajo mínimo'], ['venta', 'Para venta']], view, v => { view = v; PP.render(); }))));
      el.append(PP.card(null, null, PP.table([
        { label: 'Producto', render: p => h('div', null, h('strong', null, p.name), h('div', { class: 'tiny muted' }, [p.sku, p.category].filter(Boolean).join(' · '))) },
        { label: 'Stock', render: p => { const low = Number.isFinite(p.minStock) && p.stock <= p.minStock, pct = Number.isFinite(p.minStock) && p.minStock > 0 ? Math.min(100, (p.stock / (p.minStock * 3)) * 100) : 60; return h('div', { style: { minWidth: '120px' } }, h('div', { class: 'row', style: { gap: '6px' } }, h('strong', { class: 'num' }, fmt.num(p.stock)), h('span', { class: 'tiny muted' }, p.unit || 'und'), low ? PP.badge('Bajo', 'warn') : null), h('div', { class: 'bar', style: { height: '5px', marginTop: '4px' } }, h('i', { style: { width: pct + '%', background: low ? 'var(--warn)' : 'var(--brand)' } }))); } },
        { label: 'Cobertura', cls: 'r', render: p => (Number.isFinite(cover(p)) ? fmt.num(cover(p)) + ' d' : '—') },
        { label: 'Costo', cls: 'r', render: p => fmt.cop(p.cost) }, { label: 'Precio', cls: 'r', render: p => (p.price ? fmt.cop(p.price) : '—') },
        { label: 'Margen', cls: 'r', render: p => (Number.isFinite(marginPct(p)) ? h('span', { style: { color: marginPct(p) < 15 ? 'var(--bad)' : marginPct(p) < 30 ? 'var(--warn)' : 'var(--good)', fontWeight: 700 } }, fmt.pct(marginPct(p), 0)) : '—') },
        { label: '', cls: 'acts', render: p => h('span', null, h('button', { class: 'btn sm ghost', type: 'button', onclick: () => adjust(p) }, '±'), h('button', { class: 'btn icon sm ghost', type: 'button', 'aria-label': 'Editar', onclick: () => edit(p) }, icon('edit'))) }
      ], rows), PP.exp.menu(() => ({ file: 'inventario', name: 'Inventario', title: 'Inventario · ' + PP.co().name, subtitle: 'Corte ' + fmt.date(PP.today()), columns: [{ label: 'SKU', key: 'sku' }, { label: 'Producto', key: 'name', width: 30 }, { label: 'Categoría', key: 'category' }, { label: 'Stock', key: 'stock', type: 'number' }, { label: 'Mínimo', key: 'minStock', type: 'number' }, { label: 'Unidad', key: 'unit' }, { label: 'Costo', key: 'cost', type: 'money' }, { label: 'Precio', key: 'price', type: 'money' }, { label: 'Margen', key: p => marginPct(p), type: 'pct' }, { label: 'Valor stock', key: p => p.cost * p.stock, type: 'money' }, { label: 'Ventas/mes', key: 'monthlySales', type: 'number' }, { label: 'Cobertura días', key: p => (Number.isFinite(cover(p)) ? Math.round(cover(p)) : ''), type: 'number' }, { label: 'Peso kg', key: 'weightKg', type: 'number' }], rows: d.products, totals: [] }))));
      // ABC + categorías
      const sales = d.products.filter(p => p.price > 0 && p.monthlySales > 0).map(p => ({ p, v: p.price * p.monthlySales })).sort((a, b) => b.v - a.v);
      const total = PP.sum(sales, x => x.v); let acc = 0;
      sales.forEach(x => { acc += x.v; x.cls = acc / total <= 0.8 ? 'A' : acc / total <= 0.95 ? 'B' : 'C'; });
      if (sales.length) sales[0].cls = 'A';
      const abc = h('div'), cat = h('div');
      const byCat = {}; d.products.forEach(p => (byCat[p.category || 'Sin categoría'] = (byCat[p.category || 'Sin categoría'] || 0) + p.cost * p.stock));
      el.append(h('div', { class: 'stack mt' }, PP.fold('Análisis: qué productos pesan más', box => {
        box.append(h('div', { class: 'grid g-main' }, h('div', null, h('p', { class: 'small muted' }, 'A = el 80 % de tus ventas. Cuídalos primero.'), abc), h('div', null, h('p', { class: 'small muted' }, 'Dinero guardado por categoría'), cat)));
        drawAbc();
      }, { icon: 'chart' })));
      function drawAbc() {
        PP.chart.hbars(abc, { items: sales.slice(0, 10).map(x => ({ label: x.cls + ' · ' + x.p.name, value: x.v, color: x.cls === 'A' ? 'var(--c1)' : x.cls === 'B' ? 'var(--c2)' : 'var(--c3)', sub: 'Ventas mensuales estimadas' })), fmt: fmt.copShort });
        const items = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
        const top = items.slice(0, 5).map(([label, value]) => ({ label, value }));
        if (items.length > 5) top.push({ label: 'Otras', value: PP.sum(items.slice(5), x => x[1]) });
        PP.chart.donut(cat, { items: top, fmt: fmt.copShort, center: { value: fmt.copShort(inv.value), label: 'total' } });
      }
    }
  });
})();
