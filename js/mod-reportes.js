/* Panorama Pro · Reportes: libro de Excel completo, informe ejecutivo en Word, PDF y copias de seguridad. */
(function () {
  'use strict';
  const { h, icon, fmt } = PP;
  const lvl = s => (s >= 15 ? 'Crítico' : s >= 10 ? 'Alto' : s >= 5 ? 'Medio' : 'Bajo');
  const isUuid = id => /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id || '');
  // Equipo y tareas viven en Supabase: se traen antes de armar el Excel (si hay sesión y la empresa está en la nube).
  let team = null;
  async function prefetch() {
    const c = PP.co();
    if (!c || !isUuid(c.id) || !PP.cloud?.enabled() || !PP.state.user?.cloud || !PP.net) return team = null;
    try { const [members, tasks] = await Promise.all([PP.net.members(), PP.net.tasks()]); team = { companyId: c.id, members, tasks }; }
    catch { team = null; }
    return team;
  }
  async function excelFull() { await prefetch(); excelAll(); }
  const ROLES = { owner: 'Dueño', admin: 'Administrador', editor: 'Editor', lector: 'Lector' };
  const ESTADOS = { pendiente: 'Pendiente', en_curso: 'En curso', hecha: 'Hecha' };

  function excelAll() {
    const c = PP.co(), d = PP.db(), f = PP.metrics.finance(12), inv = PP.metrics.inventory(), hl = PP.metrics.health();
    const sup = id => d.suppliers.find(s => s.id === id)?.name || '';
    const prod = id => d.products.find(p => p.id === id)?.name || '';
    const city = id => PP.geo.byId(id)?.name || '';
    const sheets = [{
      name: 'Resumen', title: c.name + ' · Panorama general', subtitle: 'Generado el ' + fmt.date(PP.today()) + (d.demo ? ' · incluye datos de ejemplo' : ''),
      columns: [{ label: 'Indicador', key: 'k', width: 38 }, { label: 'Valor', key: 'v', width: 22 }, { label: 'Detalle', key: 'n', width: 50 }],
      rows: [
        { k: 'Índice de salud (0-100)', v: Number.isFinite(hl.score) ? Math.round(hl.score) : '', n: hl.parts.map(p => p.label + ' ' + Math.round(p.value)).join(' · ') },
        { k: 'Última TRM disponible', v: PP.live.trm().points.at(-1)?.value ?? '', n: [PP.live.trm().points.at(-1)?.date, PP.live.citation(PP.live.trm()).textContent, PP.live.trm().endpoint].filter(Boolean).join(' · ') },
        { k: 'Margen neto (3 meses)', v: Number.isFinite(f.margin) ? +f.margin.toFixed(1) + ' %' : '', n: '' },
        { k: 'Valor del inventario', v: Math.round(inv.value), n: inv.low.length + ' productos bajo mínimo' },
        { k: 'Caja disponible', v: d.cash.balance ?? '', n: '' },
        { k: 'Riesgos abiertos', v: d.risks.filter(r => r.status !== 'cerrado').length, n: d.risks.filter(r => r.status !== 'cerrado' && r.prob * r.impact >= 15).length + ' críticos' },
        { k: 'Decisiones en curso', v: d.decisions.filter(x => x.status !== 'cerrada').length, n: '' },
        { k: 'Fletes pagados (real)', v: PP.sum(d.shipments, x => x.realCost || 0), n: d.shipments.filter(x => x.realCost > 0).length + ' de ' + d.shipments.length + ' envíos con costo real' }
      ]
    }];
    if (f.has) sheets.push({ name: 'Flujo mensual', title: 'Ingresos y gastos por mes', columns: [{ label: 'Mes', key: 'month' }, { label: 'Ingresos', key: 'income', type: 'money' }, { label: 'Gastos', key: 'expense', type: 'money' }, { label: 'Utilidad', key: 'net', type: 'money' }, { label: 'Margen', key: r => (r.income ? (r.net / r.income) * 100 : ''), type: 'pct' }], rows: f.rows, totals: ['income', 'expense', 'net'] });
    if (d.transactions.length) sheets.push({ name: 'Movimientos', columns: [{ label: 'Fecha', key: 'date' }, { label: 'Tipo', key: 'type' }, { label: 'Categoría', key: 'category', width: 22 }, { label: 'Valor', key: 'amount', type: 'money' }, { label: 'Nota', key: 'note', width: 30 }], rows: d.transactions.slice().sort((a, b) => (a.date < b.date ? -1 : 1)) });
    if (d.products.length) sheets.push({ name: 'Inventario', columns: [{ label: 'SKU', key: 'sku' }, { label: 'Producto', key: 'name', width: 30 }, { label: 'Categoría', key: 'category' }, { label: 'Stock', key: 'stock', type: 'number' }, { label: 'Mínimo', key: 'minStock', type: 'number' }, { label: 'Costo', key: 'cost', type: 'money' }, { label: 'Precio', key: 'price', type: 'money' }, { label: 'Valor stock', key: p => p.cost * p.stock, type: 'money' }, { label: 'Ventas/mes', key: 'monthlySales', type: 'number' }, { label: 'Peso kg', key: 'weightKg', type: 'number' }], rows: d.products, totals: [] });
    if (d.suppliers.length) sheets.push({ name: 'Proveedores', columns: [{ label: 'Proveedor', key: 'name', width: 30 }, { label: 'Categoría', key: 'category' }, { label: 'Ciudad', key: s => city(s.city) || s.cityName }, { label: 'Puntaje', key: s => (Number.isFinite(PP.supplierScore(s)) ? +PP.supplierScore(s).toFixed(2) : ''), type: 'number' }, { label: 'Entrega días', key: 'leadDays', type: 'number' }, { label: 'Pago', key: 'terms' }, { label: 'Contacto', key: 'contact' }, { label: 'Teléfono', key: s => PP.web.links.phone(s.rawPhone ?? s.phone, s.dept || PP.web.deptOf(s.city)) }, { label: 'Correo', key: s => PP.web.links.mail(s.email), width: 26 }, { label: 'Fuente', key: s => s.demo ? 'Ejemplo' : s.source || 'Agregado por mí' }, { label: 'Registro', key: 'sourceUrl' }, { label: 'Consultado', key: 'checkedAt' }], rows: d.suppliers });
    if (d.quotes.length) sheets.push({ name: 'Cotizaciones', columns: [{ label: 'Producto', key: q => prod(q.productId), width: 28 }, { label: 'Proveedor', key: q => sup(q.supplierId), width: 28 }, { label: 'Precio', key: 'price', type: 'number' }, { label: 'Moneda', key: 'currency' }, { label: 'Mínimo', key: 'minQty', type: 'number' }, { label: 'Fecha', key: 'date' }], rows: d.quotes });
    if (d.shipments.length) sheets.push({ name: 'Envíos', title: 'Envíos · estimado vs. real', columns: [{ label: 'Fecha', key: x => x.shipDate || x.date }, { label: 'Origen', key: x => city(x.origin) }, { label: 'Destino', key: x => city(x.dest) }, { label: 'Kg', key: 'kg', type: 'number' }, { label: 'Opción', key: 'option', width: 28 }, { label: 'Transportadora', key: 'carrier', width: 20 }, { label: 'Estado', key: x => x.status || 'programado' }, { label: 'Estimado', key: 'total', type: 'money' }, { label: 'Real', key: 'realCost', type: 'money' }], rows: d.shipments, totals: ['total', 'realCost'] });
    if (d.imports.length) sheets.push({ name: 'Importaciones', columns: [{ label: 'Nombre', key: 'name', width: 30 }, { label: 'Fecha', key: 'date' }, { label: 'FOB USD', key: 'fob', type: 'number' }, { label: 'Unidades', key: 'units', type: 'number' }, { label: 'TRM', key: 'trm', type: 'money' }, { label: 'Costo unitario', key: 'unit', type: 'money' }, { label: 'Margen', key: 'margin', type: 'pct' }, { label: 'TRM equilibrio', key: 'breakEven', type: 'money' }], rows: d.imports });
    if (d.risks.length) sheets.push({ name: 'Riesgos', columns: [{ label: 'Riesgo', key: 'title', width: 36 }, { label: 'Categoría', key: 'category' }, { label: 'Prob.', key: 'prob', type: 'number' }, { label: 'Impacto', key: 'impact', type: 'number' }, { label: 'Prioridad', key: r => r.prob * r.impact, type: 'number' }, { label: 'Nivel', key: r => lvl(r.prob * r.impact) }, { label: 'Mitigación', key: 'mitigation', width: 40 }, { label: 'Responsable', key: 'owner' }, { label: 'Revisión', key: 'review' }, { label: 'Estado', key: 'status' }], rows: d.risks });
    if (d.decisions.length) sheets.push({ name: 'Decisiones', columns: [{ label: 'Fecha', key: 'date' }, { label: 'Decisión', key: 'title', width: 36 }, { label: 'Elegida', key: 'chosen', width: 22 }, { label: 'Esperado', key: 'expected', width: 30 }, { label: 'Responsable', key: 'owner' }, { label: 'Revisión', key: 'review' }, { label: 'Estado', key: 'status' }, { label: 'Resultado real', key: 'actual', width: 30 }, { label: 'Comparación', key: 'outcome' }], rows: d.decisions });
    if (PP.tema) sheets.push(...PP.tema.hojas(c));
    if (team && team.companyId === c.id) {
      const who = id => team.members.find(m => m.user_id === id)?.profile?.name || '';
      if (team.tasks.length) sheets.push({ name: 'Tareas', title: 'Tareas del equipo', columns: [{ label: 'Tarea', key: 'title', width: 36 }, { label: 'Detalle', key: x => x.detail || '', width: 40 }, { label: 'Responsable', key: x => who(x.assignee), width: 24 }, { label: 'Estado', key: x => ESTADOS[x.status] || x.status }, { label: 'Fecha límite', key: x => x.due || '' }, { label: 'Creada', key: x => (x.created_at || '').slice(0, 10) }], rows: team.tasks });
      if (team.members.length) sheets.push({ name: 'Equipo', title: 'Personas de ' + c.name, columns: [{ label: 'Nombre', key: x => x.profile?.name || '', width: 28 }, { label: 'Rol', key: x => ROLES[x.role] || x.role }, { label: 'Cargo', key: x => x.cargo || x.profile?.cargo || '', width: 22 }, { label: 'Desde', key: x => (x.joined_at || '').slice(0, 10) }], rows: team.members });
    }
    PP.exp.xlsx('panorama-' + PP.exp.slug(c.name) + '-' + PP.today(), sheets);
    PP.toast('Libro de Excel con ' + sheets.length + ' hojas generado');
  }

  function wordReport() {
    const c = PP.co(), d = PP.db(), f = PP.metrics.finance(6), inv = PP.metrics.inventory(), hl = PP.metrics.health(), alerts = PP.metrics.alerts();
    const e = PP.esc, on = new Set(c.modules);
    let html = `<table class="kpi"><tr>
      <td>Salud<br><b>${Number.isFinite(hl.score) ? Math.round(hl.score) + '/100' : '—'}</b></td>
      <td>TRM<br><b>${fmt.cop(PP.live.trmNow())}</b><br>${PP.live.citation(PP.live.trm()).outerHTML}</td>
      ${on.has('finanzas') ? `<td>Margen 3 meses<br><b>${fmt.pct(f.margin)}</b></td>` : ''}
      ${on.has('inventario') ? `<td>Inventario<br><b>${fmt.copShort(inv.value)}</b></td>` : ''}</tr></table>`;
    if (hl.parts.length) html += `<h2>Salud de la empresa</h2><table><tr><th>Dimensión</th><th class="r">Puntaje</th><th>Lectura</th></tr>${hl.parts.map(p => `<tr><td>${e(p.label)}</td><td class="r">${Math.round(p.value)}</td><td>${e(p.text)}</td></tr>`).join('')}</table>`;
    if (alerts.length) html += `<h2>Asuntos que requieren atención</h2><ul>${alerts.map(a => `<li><b>${e(a.title)}.</b> ${e(a.text)}</li>`).join('')}</ul>`;
    if (on.has('finanzas') && f.has) html += `<h2>Finanzas · últimos 6 meses</h2><table><tr><th>Mes</th><th class="r">Ingresos</th><th class="r">Gastos</th><th class="r">Utilidad</th></tr>${f.rows.map(r => `<tr><td>${fmt.month(r.month)}</td><td class="r">${fmt.cop(r.income)}</td><td class="r">${fmt.cop(r.expense)}</td><td class="r"><b>${fmt.cop(r.net)}</b></td></tr>`).join('')}</table>`;
    if (on.has('inventario') && inv.low.length) html += `<h2>Productos por reabastecer</h2><table><tr><th>Producto</th><th class="r">Stock</th><th class="r">Mínimo</th></tr>${inv.low.map(p => `<tr><td>${e(p.name)}</td><td class="r">${fmt.num(p.stock)}</td><td class="r">${fmt.num(p.minStock)}</td></tr>`).join('')}</table>`;
    if (on.has('proveedores') && d.suppliers.length) html += `<h2>Ranking de proveedores</h2><table><tr><th>Proveedor</th><th>Ciudad</th><th class="r">Puntaje</th></tr>${d.suppliers.slice().sort((a, b) => (PP.supplierScore(b) || 0) - (PP.supplierScore(a) || 0)).map(s => `<tr><td>${e(s.name)}</td><td>${e(PP.geo.byId(s.city)?.name || s.cityName || '')}</td><td class="r">${fmt.num(PP.supplierScore(s), 2)}</td></tr>`).join('')}</table>`;
    const openR = d.risks.filter(r => r.status !== 'cerrado').sort((a, b) => b.prob * b.impact - a.prob * a.impact);
    if (on.has('riesgos') && openR.length) html += `<h2>Principales riesgos</h2><table><tr><th>Riesgo</th><th class="r">Prioridad</th><th>Mitigación</th><th>Responsable</th></tr>${openR.slice(0, 8).map(r => `<tr><td>${e(r.title)}</td><td class="r">${r.prob * r.impact} · ${lvl(r.prob * r.impact)}</td><td>${e(r.mitigation || '')}</td><td>${e(r.owner || '')}</td></tr>`).join('')}</table>`;
    if (on.has('decisiones') && d.decisions.length) html += `<h2>Decisiones</h2><table><tr><th>Decisión</th><th>Esperado</th><th>Estado</th><th>Resultado</th></tr>${d.decisions.slice(0, 12).map(x => `<tr><td>${e(x.title)}</td><td>${e(x.expected || '')}</td><td>${e(x.status)}</td><td>${e(x.actual || '')}</td></tr>`).join('')}</table>`;
    if (d.demo) html += `<p class="note">Este informe incluye datos de ejemplo.</p>`;
    PP.exp.doc('informe-ejecutivo-' + PP.exp.slug(c.name), 'Informe ejecutivo', html);
    PP.toast('Informe de Word generado');
  }

  function backup() {
    const c = PP.co();
    PP.exp.json('respaldo-' + PP.exp.slug(c.name) + '-' + PP.today() + '.json', { app: 'Panorama', version: 2, exportedAt: new Date().toISOString(), company: c, data: PP.db() });
    PP.toast('Copia de seguridad descargada');
  }
  function restore() {
    const inp = h('input', { type: 'file', accept: '.json,application/json', onchange: async e => {
      try {
        const obj = JSON.parse(await e.target.files[0].text());
        if (obj.app !== 'Panorama' || !obj.data) throw new Error('El archivo no es una copia de Panorama.');
        if (!(await PP.confirm('Se reemplazarán los datos actuales de ' + PP.co().name + ' por los del archivo. ¿Continuar?', { danger: true, ok: 'Restaurar' }))) return;
        Object.assign(PP.state.data, PP.blankData(), obj.data); PP.save();
        if (obj.company) { const keep = { id: PP.co().id, owner: PP.co().owner }; PP.company.save({ ...obj.company, ...keep }); }
        PP.toast('Datos restaurados'); PP.boot();
      } catch (ex) { PP.toast(ex.message, 'bad'); }
    } });
    inp.click();
  }

  PP.reports = { excelAll, excelFull, prefetch, wordReport, backup };

  PP.register({
    id: 'reportes', title: 'Reportes', icon: 'file', group: 'empresa', order: 1, always: true, desc: 'Excel, Word, PDF y copias',
    render(el) {
      prefetch();
      el.append(PP.hero({ title: 'Reportes', text: 'Descarga tu información en Excel, Word o PDF.', art: PPArt.reportes }));
      const tile = (ic, title, text, btns) => h('div', { class: 'card stack', style: { alignContent: 'start' } }, h('span', { class: 'bubble', style: { width: '48px', height: '48px', borderRadius: '16px' } }, icon(ic, 'lg')), h('h3', null, title), h('p', { class: 'muted small' }, text), h('div', { class: 'row' }, btns));
      el.append(h('div', { class: 'grid g3' },
        tile('sheet', 'Libro de Excel completo', 'Una hoja por tema: resumen, flujo mensual, inventario, proveedores, cotizaciones, envíos, importaciones, riesgos, decisiones, indicadores y obligaciones de tu sector y, si usas la nube, tareas y equipo. Con filtros, totales y tu color de marca.', [PP.btn('Descargar .xlsx', excelFull, 'primary', 'download')]),
        tile('file', 'Informe ejecutivo (Word)', 'Salud de la empresa, alertas, finanzas, inventario, proveedores, riesgos y decisiones. Con tu logo, listo para la junta o el banco.', [PP.btn('Descargar .doc', wordReport, 'primary', 'download')]),
        tile('eye', 'Imprimir o guardar PDF', 'Abre la vista de impresión del navegador para cualquier pantalla. Elige «Guardar como PDF» como impresora.', [PP.btn('Imprimir Inicio', () => { PP.go('dashboard'); setTimeout(() => window.print(), 600); }, 'soft', 'file'), PP.btn('Esta página', () => window.print(), 'ghost')])));
      el.append(h('div', { class: 'section-title' }, h('h2', null, 'Copias de seguridad')));
      el.append(h('div', { class: 'grid g2' },
        PP.card('Descargar copia', 'Todos los datos de ' + PP.co().name + ' en un archivo', h('div', { class: 'stack' }, h('p', { class: 'small muted' }, 'Si entras con tu cuenta, tus datos ya se guardan en la nube. Sin cuenta, viven solo en este equipo: descarga una copia con frecuencia para no perderlos o pasarlos a otro computador.'), h('div', { class: 'row' }, PP.btn('Descargar respaldo', backup, 'primary', 'download')))),
        PP.card('Restaurar copia', 'Desde un archivo .json de Panorama', h('div', { class: 'stack' }, h('p', { class: 'small muted' }, 'Reemplaza los datos de la empresa actual por los del archivo.'), h('div', { class: 'row' }, PP.btn('Elegir archivo', restore, 'ghost', 'upload'))))));
    }
  });
})();
