/* Panorama Pro · Ajustes: marca, módulos, tarifas de referencia, datos y empresas. */
(function () {
  'use strict';
  const { h, icon, fmt } = PP;
  let tab = 'marca';

  function brand(el) {
    const c = PP.co();
    const draft = { name: c.name, slogan: c.slogan || '', nit: c.nit || '', city: c.city, tone: c.tone || 'cercano', brand: c.brand, accent: c.accent, logo: c.logo || null, sector: c.sector || 'otro', paisaje: c.paisaje || '' };
    const logoBox = h('div', { class: 'row' });
    const fileIn = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async e => { try { draft.logo = await PP.readImage(e.target.files[0]); drawLogo(); } catch (ex) { PP.toast(ex.message, 'bad'); } } });
    const drawLogo = () => { PP.clear(logoBox); logoBox.append(PP.logoEl({ ...c, logo: draft.logo, name: draft.name }, 'logo'), PP.btn(draft.logo ? 'Cambiar logo' : 'Subir logo', () => fileIn.click(), 'soft sm', 'upload'), draft.logo ? PP.btn('Quitar', () => { draft.logo = null; drawLogo(); }, 'ghost sm') : null, fileIn); };
    drawLogo();
    const sw = h('div', { class: 'swatches' });
    const b1 = h('input', { type: 'color', value: PP.theme.colors(draft).brand, 'aria-label': 'Color principal', oninput: e => { draft.brand = e.target.value; PP.theme.apply(draft); } });
    const b2 = h('input', { type: 'color', value: PP.theme.colors(draft).accent, 'aria-label': 'Color de acento', oninput: e => { draft.accent = e.target.value; PP.theme.apply(draft); } });
    PP.theme.presets.forEach(p => sw.append(h('button', { type: 'button', class: 'swatch', title: p.name, 'aria-label': 'Tema ' + p.name, 'aria-pressed': String(p.brand === draft.brand), style: { background: `linear-gradient(135deg, ${p.brand} 62%, ${p.accent} 62%)` }, onclick: e => { draft.brand = p.brand; draft.accent = p.accent; b1.value = p.brand; b2.value = p.accent; PP.$$('.swatch', sw).forEach(x => x.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); PP.theme.apply(draft); } })));
    const f = h('form', { class: 'form-grid two' },
      PP.field({ label: 'Nombre de la empresa', name: 'name', value: draft.name, oninput: e => (draft.name = e.target.value) }),
      PP.field({ label: 'NIT', name: 'nit', value: draft.nit, oninput: e => (draft.nit = e.target.value) }),
      PP.field({ label: 'Eslogan', name: 'slogan', value: draft.slogan, span: 'span-2', oninput: e => (draft.slogan = e.target.value) }),
      PP.field({ label: 'Ciudad principal', name: 'city', type: 'select', value: draft.city, options: PP.geo.CITIES.map(x => [x.id, x.name]), onchange: e => (draft.city = e.target.value) }));
    el.append(h('div', { class: 'grid g2', style: { alignItems: 'start' } },
      PP.card('Identidad', 'Aparece en la barra lateral, reportes y documentos', h('div', { class: 'stack' }, logoBox, f)),
      PP.card('Colores', 'Se aplican al instante como vista previa', h('div', { class: 'stack' }, sw, h('div', { class: 'row' }, h('label', { class: 'row small' }, b1, 'Principal'), h('label', { class: 'row small' }, b2, 'Acento')),
        h('div', { class: 'row' }, h('span', { class: 'btn primary sm' }, 'Botón principal'), h('span', { class: 'btn soft sm' }, 'Secundario'), PP.badge('Etiqueta', 'brand'))))));
    // Tema de tu sector: actividad, paisaje del Inicio y paleta del sector. Se guarda con la empresa (y en la nube).
    const sectorColors = () => { draft.brand = ''; draft.accent = ''; const k = PP.theme.colors(draft); b1.value = k.brand; b2.value = k.accent; PP.$$('.swatch', sw).forEach(x => x.setAttribute('aria-pressed', 'false')); PP.theme.apply(draft); drawPv(); };
    const pv = h('div', { class: 'sx-pv' }), palName = h('small', { class: 'muted' });
    const drawPv = () => { palName.textContent = 'Paleta «' + PP.tema.temaSector(draft.sector).nombre + '»'; PP.clear(pv); const dd = { ...c, ...draft, paisaje: draft.paisaje || undefined }; pv.append(PP.tema.portada(dd, 'sx-portada sx-portada-sm'), h('div', { class: 'sx-strip', style: { backgroundImage: PP.tema.fondo(PP.tema.of(dd).paisaje) } })); };
    let paisajes = PP.tema.picker(PP.tema.of(draft).paisaje, id => { draft.paisaje = id; drawPv(); });
    const sectorSel = PP.field({ label: 'Sector de la empresa', name: 'sector', type: 'select', value: draft.sector, options: PP.SECTORS.map(x => [x[0], x[1]]), onchange: e => {
      draft.sector = e.target.value; draft.paisaje = ''; const nuevo = PP.tema.picker(PP.tema.of(draft).paisaje, id => { draft.paisaje = id; drawPv(); }); paisajes.replaceWith(nuevo); paisajes = nuevo;
      if (!PP.theme.colors(draft).custom) sectorColors(); else drawPv(); } });
    drawPv();
    el.append(h('div', { class: 'mt' }, PP.card('Tema de tu sector', 'Colores, paisaje y dibujo propios de tu actividad. El Inicio, los reportes y los indicadores se adaptan al sector.',
      h('div', { class: 'grid g2', style: { alignItems: 'start' } },
        h('div', { class: 'stack' }, sectorSel, h('div', { class: 'stack-sm' }, h('strong', { class: 'small' }, 'Paisaje de la tarjeta «Tu sector»'), paisajes),
          h('div', { class: 'sx-theme-row' }, PP.btn('Usar los colores de mi sector', sectorColors, 'soft sm', 'refresh'), palName)),
        pv))));
    el.append(h('div', { class: 'row mt' }, PP.btn('Guardar cambios', () => { if (!draft.name.trim()) return PP.toast('El nombre no puede quedar vacío', 'bad'); PP.company.save(draft); PP.toast('Marca actualizada'); PP.boot(); }, 'primary', 'check'),
      PP.btn('Descartar', () => { PP.theme.apply(PP.co()); PP.render(); }, 'ghost')));
  }

  function modules(el) {
    const c = PP.co();
    el.append(h('p', { class: 'muted' }, 'Enciende solo lo que necesitas. Los datos de un módulo apagado se conservan.'));
    el.append(h('div', { class: 'choices mt' }, PP.modules.filter(m => !m.always).map(m => h('button', { type: 'button', class: 'choice', 'aria-pressed': String(c.modules.includes(m.id)), onclick: () => { const on = c.modules.includes(m.id); PP.company.save({ modules: on ? c.modules.filter(x => x !== m.id) : [...c.modules, m.id] }); PP.render(); } },
      h('span', { class: 'ch-art' }, icon(m.icon, 'lg')), h('strong', null, m.title), h('small', null, m.desc)))));
    el.append(h('div', { class: 'row mt' }, PP.btn('Rehacer el cuestionario', () => PP.onboarding.wizard(PP.co()), 'soft', 'refresh')));
  }

  function rates(el) {
    const R = PP.geo.rates();
    const f = h('form', { class: 'stack' });
    const n = (label, path, opt = {}) => { const v = path.reduce((o, k) => o[k], R); return PP.field({ label, name: path.join('.'), type: 'number', value: v, ...opt }); };
    f.append(
      PP.card('Paquetería', 'Base = primer kg · Adicional = cada kg extra', h('div', { class: 'stack' },
        ...['urbano', 'regional', 'nacional', 'especial'].map(z => h('div', { class: 'form-grid three' }, n(z[0].toUpperCase() + z.slice(1) + ' · base', ['paq', z, 'base'], { prefix: '$' }), n('Kg adicional', ['paq', z, 'extra'], { prefix: '$' }), n('Días', ['paq', z, 'days']))),
        h('div', { class: 'form-grid three' }, n('Peso máx. por pieza', ['paq', 'maxKg'], { suffix: 'kg' }), n('Factor volumétrico', ['paq', 'factor'], { suffix: 'kg/m³' }), n('Seguro', ['paq', 'seguro'], { suffix: '%' })))),
      PP.card('Carga consolidada', 'Costo por kg = fijo + variable × km', h('div', { class: 'form-grid' }, n('Cobro mínimo', ['carga', 'min'], { prefix: '$' }), n('Fijo por kg', ['carga', 'perKg'], { prefix: '$' }), n('Por kg por km', ['carga', 'perKgKm'], { prefix: '$' }), n('Factor volumétrico', ['carga', 'factor'], { suffix: 'kg/m³' }), n('Seguro', ['carga', 'seguro'], { suffix: '%' }), n('Máximo', ['carga', 'maxKg'], { suffix: 'kg' }))),
      PP.card('Carga aérea', null, h('div', { class: 'form-grid' }, n('Cobro mínimo', ['aereo', 'min'], { prefix: '$' }), n('Fijo por kg', ['aereo', 'perKg'], { prefix: '$' }), n('Por kg por km', ['aereo', 'perKgKm'], { prefix: '$' }), n('Factor volumétrico', ['aereo', 'factor'], { suffix: 'kg/m³' }), n('Seguro', ['aereo', 'seguro'], { suffix: '%' }))),
      PP.card('Camiones dedicados', 'Valor por km recorrido y mínimo por viaje', h('div', { class: 'stack' }, R.trucks.map((t, i) => h('div', { class: 'form-grid' }, h('div', { class: 'field' }, h('span', null, 'Vehículo'), h('strong', { style: { paddingTop: '10px' } }, t.name)), n('Capacidad', ['trucks', i, 't'], { suffix: 't' }), n('Volumen', ['trucks', i, 'm3'], { suffix: 'm³' }), n('Por km', ['trucks', i, 'perKm'], { prefix: '$' }), n('Mínimo', ['trucks', i, 'min'], { prefix: '$' }))))));
    el.append(PP.source({ name: PP.co().rates ? 'Parámetros guardados por la empresa' : 'Tarifas de referencia de Panorama', kind: 'estimado' }));
    el.append(h('div', { class: 'callout' }, icon('info'), h('span', null, 'Estas son tarifas de referencia para comparar modalidades. Ajústalas a tu realidad (por ejemplo con cotizaciones recientes o el sistema SICE-TAC del Ministerio de Transporte). Las tarifas de transportadores específicos se registran en Envíos → Mis tarifas.')));
    el.append(h('div', { class: 'mt' }, f));
    el.append(h('div', { class: 'row mt' },
      PP.btn('Guardar tarifas', () => {
        const out = JSON.parse(JSON.stringify(R));
        PP.$$('input', f).forEach(i => { const v = Number(i.value); if (!Number.isFinite(v) || i.value === '') return; const path = i.name.split('.'); let o = out; path.slice(0, -1).forEach(k => (o = o[k])); o[path[path.length - 1]] = v; });
        PP.company.save({ rates: out }); PP.toast('Tarifas guardadas');
      }, 'primary', 'check'),
      PP.btn('Restaurar valores de referencia', async () => { if (await PP.confirm('¿Volver a las tarifas de referencia originales?')) { PP.company.save({ rates: null }); PP.render(); } }, 'ghost', 'refresh')));
  }

  function data(el) {
    const d = PP.db(), c = PP.co();
    el.append(h('div', { class: 'grid g2' },
      PP.card('Datos de ejemplo', d.demo ? 'Hay datos de ejemplo cargados' : 'Para explorar sin escribir nada', h('div', { class: 'stack' },
        h('p', { class: 'small muted' }, 'Los datos de ejemplo se adaptan a tu sector y quedan marcados. Al borrarlos se conservan los que tú registraste.'),
        h('div', { class: 'row' }, d.demo ? PP.btn('Borrar datos de ejemplo', async () => { if (await PP.confirm('¿Borrar todos los datos de ejemplo?', { danger: true, ok: 'Borrar' })) { PP.demo.clear(); PP.toast('Datos de ejemplo eliminados'); PP.boot(); } }, 'danger', 'trash')
          : PP.btn('Cargar datos de ejemplo', async () => { if (await PP.confirm('Se agregarán productos, proveedores, movimientos, riesgos y decisiones de ejemplo. Se reemplazan los datos de ejemplo previos; los tuyos se mantienen.')) { const keep = {}; ['products', 'suppliers', 'quotes', 'transactions', 'risks', 'decisions', 'carrierRates', 'shipments', 'scenarios', 'matrices', 'imports'].forEach(k => (keep[k] = d[k].filter(x => !x.demo))); PP.demo.load(); Object.keys(keep).forEach(k => (d[k] = [...keep[k], ...d[k]])); PP.save(); PP.toast('Datos de ejemplo cargados'); PP.boot(); } }, 'primary', 'download')))),
      PP.card('Empresas', 'Puedes gestionar varias empresas con la misma cuenta', h('div', { class: 'stack' },
        PP.table([{ label: 'Empresa', render: x => h('div', { class: 'row' }, PP.logoEl(x, 'logo'), h('strong', null, x.name)) }, { label: '', cls: 'acts', render: x => x.id === c.id ? PP.badge('Actual', 'brand') : PP.btn('Abrir', () => { PP.company.open(x.id); location.hash = '#/dashboard'; PP.boot(); }, 'ghost sm') }], PP.company.list()),
        h('div', { class: 'row' }, PP.btn('Crear otra empresa', () => { PP.state.company = null; PP.state.data = null; PP.onboarding.wizard(); }, 'soft', 'plus'))))));
    el.append(h('div', { class: 'card mt', style: { borderColor: 'var(--bad-bg)' } }, h('div', { class: 'card-head' }, h('div', null, h('h3', null, 'Zona delicada'), h('p', null, 'Estas acciones no se pueden deshacer. Descarga un respaldo antes.'))),
      h('div', { class: 'row' }, PP.btn('Descargar respaldo', () => PP.reports.backup(), 'ghost', 'download'),
        PP.btn('Eliminar ' + c.name, async () => { if (await PP.confirm(`Se eliminará ${c.name} y todos sus datos de este navegador.`, { danger: true, ok: 'Eliminar empresa' })) { PP.company.remove(c.id); PP.state.company = null; PP.state.data = null; PP.toast('Empresa eliminada'); location.hash = ''; PP.boot(); } }, 'danger', 'trash'))));
  }

  PP.register({
    id: 'ajustes', title: 'Ajustes', icon: 'settings', group: 'empresa', order: 2, always: true, desc: 'Marca, módulos y datos',
    render(el) {
      if (PP.intent === 'brand') tab = 'marca';
      el.append(PP.hero({ title: 'Ajustes', text: 'Tu marca, tus módulos y tus datos.', art: PPArt.ajustes }));
      const tabs = h('div', { class: 'tabs', role: 'tablist' }), body = h('div');
      [['marca', 'Marca', 'palette'], ['modulos', 'Módulos', 'layers'], ['tarifas', 'Tarifas logísticas', 'truck'], ['datos', 'Datos y empresas', 'building']].forEach(([id, l, ic]) => tabs.append(h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === id), onclick: () => { tab = id; PP.render(); } }, icon(ic, 'sm'), l)));
      el.append(tabs, body);
      ({ marca: brand, modulos: modules, tarifas: rates, datos: data })[tab](body);
    }
  });
})();
