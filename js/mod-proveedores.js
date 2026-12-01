/* Panorama · Proveedores: buscar empresas en internet, guardar las propias, calificarlas y comparar precios con flete. */
(function () {
  'use strict';
  const { h, icon, fmt } = PP;
  const CRIT = [['price', 'Precio'], ['quality', 'Calidad'], ['delivery', 'Cumplimiento'], ['service', 'Servicio']];
  const weights = () => Object.assign({ price: 35, quality: 30, delivery: 20, service: 15 }, PP.db().prefs.supWeights || {});
  const rated = s => !!s.ratings && CRIT.some(c => s.ratings[c[0]] > 0);
  PP.supplierScore = s => { if (!rated(s)) return NaN; const w = weights(), tot = PP.sum(CRIT, c => w[c[0]]) || 1; return PP.sum(CRIT, c => (s.ratings[c[0]] || 0) * w[c[0]]) / tot; };
  let tab = 'search', selProduct = null, qtyFor = {};

  const CHIPS = {
    comercio: ['empaques', 'textiles', 'papelería', 'electrónicos', 'bolsas'], agro: ['empaques', 'fertilizantes', 'insumos agrícolas', 'maquinaria agrícola', 'café'],
    manufactura: ['acero', 'plásticos', 'ferretería', 'empaques', 'maquinaria'], alimentos: ['alimentos', 'lácteos', 'empaques', 'harina', 'aseo'],
    servicios: ['papelería', 'software', 'muebles oficina', 'publicidad', 'aseo'], tecnologia: ['computadores', 'software', 'redes', 'telecomunicaciones', 'papelería'],
    construccion: ['cemento', 'ferretería', 'concretos', 'pinturas', 'eléctricos'], logistica: ['transportes', 'llantas', 'combustibles', 'empaques', 'montacargas']
  };
  const chipsFor = () => CHIPS[PP.co().sector] || CHIPS.comercio;
  const COLORS = ['#285c49', '#4f7a5c', '#7d9a72', '#b08a55', '#8f6a45', '#5f7f7a', '#33503f'];
  const colorOf = s => COLORS[[...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const avatar = name => h('span', { class: 'co-av', style: { background: colorOf(name) }, 'aria-hidden': 'true' }, PP.initials(String(name).replace(/[^\p{L}\p{N} ]/gu, ' ')));
  const cityId = name => { const n = PP.web.norm(name); const c = n && PP.geo.CITIES.find(x => n.startsWith(PP.web.norm(x.name))); return c ? c.id : ''; };
  const cityName = s => PP.geo.byId(s.city)?.name || s.cityName || '';
  const ext = (href, ic, label, cls = 'btn sm ghost') => h('a', { class: cls, href, target: '_blank', rel: 'noopener noreferrer' }, icon(ic, 'sm'), label);

  /** Filas de contacto: teléfono, correo, web y dirección (solo enlaces validados). */
  function contactRows(r) {
    const L = PP.web.links, rows = [];
    const mail = L.mail(r.email), web = L.web(r.web);
    for (const p of PP.verify.phones(r.rawPhone ?? r.phone, r.dept || PP.web.deptOf(r.city)).filter(p => p.ok)) {
      rows.push(h('div', null, h('a', { href: 'tel:' + p.e164 }, icon('phone', 'sm'), p.pretty),
        p.converted ? h('small', null, ' · actualizado al formato 60X') : null,
        p.warn ? h('small', { class: 'verify-warn' }, ' · ' + p.warn) : null));
    }
    if (mail) rows.push(h('a', { href: 'mailto:' + mail }, icon('mail', 'sm'), mail));
    if (web) rows.push(h('a', { href: web, target: '_blank', rel: 'noopener noreferrer' }, icon('link', 'sm'), web.replace(/^https?:\/\//i, '').replace(/\/$/, '')));
    if (r.address) rows.push(h('a', { href: L.maps({ name: r.name, address: r.address, city: r.city && r.cityName === undefined ? r.city : cityName(r) }), target: '_blank', rel: 'noopener noreferrer' }, icon('pin', 'sm'), r.address));
    if (!rows.length) rows.push(h('span', { class: 'none' }, icon('info', 'sm'), r.cityName === undefined && r.dept !== undefined ? 'Sin datos de contacto publicados' : 'Sin datos de contacto todavía'));
    return h('div', { class: 'co-info' }, rows);
  }

  /* ---------- Buscador en internet ---------- */
  const isSaved = r => PP.db().suppliers.some(s => s.sourceId ? s.sourceId === r.sourceId :
    PP.web.norm(s.name) === PP.web.norm(r.name) || (s.nit && PP.verify.nit(s.nit).base && PP.verify.nit(s.nit).base === PP.verify.nit(r.nit).base));
  function keep(r, category) {
    if (isSaved(r)) return;
    const n = PP.verify.nit(r.nit);
    PP.upsert('suppliers', { ...r, id: undefined, rawNit: r.nit, nit: n.ok ? n.pretty : r.nit,
      category, city: cityId(r.city), cityName: r.city, notes: r.activity, source: 'SECOP II' });
  }
  const nitLabel = r => {
    const n = PP.verify.nit(r.rawNit ?? r.nit);
    return !r.nit ? 'Sin publicar' : n.pretty + (n.ok ? n.supplied ? ' ✓' : ' · DV calculado' : ' · ' + n.note);
  };
  function completeness(r) {
    const level = PP.verify.record(r).completeness;
    return PP.badge('Datos completos: ' + level, { alta: 'good', media: 'warn', baja: '' }[level]);
  }
  function provenance(r) {
    return PP.source({ name: r.sourceId ? 'SECOP II · registro N.º ' + r.sourceId : r.demo ? 'Demostración' : r.source || 'Agregado por mí',
      url: r.sourceId ? r.sourceUrl : '', date: r.checkedAt ? 'consultado ' + PP.stamp(r.checkedAt) : '',
      kind: r.demo ? 'ejemplo' : r.source === 'SECOP II' || r.sourceId ? 'oficial' : 'tuyo' });
  }
  function detail(r, category, after) {
    const n = PP.verify.nit(r.rawNit ?? r.nit);
    const rows = [['NIT', nitLabel(r)], ['Ciudad', [r.cityName || r.city, r.dept].filter(Boolean).join(', ')],
      ['Dirección', r.address], ['Actividad', r.activity], ['Tipo de empresa', r.type], ['Tamaño', r.size],
      ['Código de ubicación', r.location], ['Registrada desde', r.since], ['Es pyme', r.pyme]];
    const meta = h('a', { class: 'small muted', href: 'https://www.datos.gov.co/api/views/qmzu-gj57.json', target: '_blank', rel: 'noopener noreferrer' }, 'Consultando fecha de actualización…');
    PP.web.secopMeta().then(t => { meta.textContent = t ? 'Base actualizada por SECOP el ' + PP.stamp(t * 1000) : 'Fecha de actualización de la base sin confirmar'; });
    PP.modal({ title: r.name, wide: true, body: h('div', { class: 'stack' },
      provenance(r), h('dl', { class: 'dl' }, rows.map(([k, v]) => [h('dt', null, k), h('dd', null, v || 'No publicado')])), contactRows(r),
      h('ul', { class: 'verify-checks' }, PP.verify.record(r).checks.map(c => h('li', null, h('b', { class: c.ok === null ? 'muted' : c.ok ? 'verify-ok' : 'verify-warn' },
        (c.ok === null ? '— ' : c.ok ? '✓ ' : '⚠ ') + c.label), h('small', null, c.detail)))),
      h('h4', null, 'Verifícalo tú'), h('div', { class: 'row' },
        n.ok ? PP.btn('Copiar NIT', async () => {
          try { await navigator.clipboard.writeText(n.base + '-' + n.dv); PP.toast('NIT copiado'); }
          catch { PP.toast('Copia el NIT de la ficha: ' + n.pretty, 'bad'); }
        }, 'sm ghost') : null, ext('https://www.rues.org.co/', 'shield', 'Abrir RUES'),
        ext(r.sourceUrl, 'link', 'Abrir registro SECOP'), ext(r.datasetUrl, 'link', 'Abrir dataset')),
      meta, r.editedAt ? h('small', null, 'Copia local editada por mí · ' + PP.stamp(r.editedAt)) : null, h('p', { class: 'small muted' }, 'Datos declarados por la empresa en SECOP II. Revisamos el formato; la existencia y vigencia confírmalas en RUES antes de pagar anticipos.')),
      actions: [{ label: 'Cerrar', kind: 'ghost' }, ...(isSaved(r) ? [] : [{ label: 'Guardar en mis proveedores', kind: 'primary', icon: 'plus', onClick: () => { keep(r, category); PP.toast('Proveedor guardado'); after(); } }])] });
  }
  function resultCard(r, category, redraw) {
    const wa = PP.web.links.whatsapp(r.phone), saved = isSaved(r);
    return h('article', { class: 'co' },
      h('div', { class: 'co-head' }, avatar(r.name), h('div', null, h('h4', null, r.name), h('small', null, icon('pin', 'sm'), [...new Set([r.city, r.dept.replace('Distrito Capital de ', '')].filter(Boolean))].join(', ') || 'Ciudad no publicada'))),
      r.local || r.activity ? h('div', { class: 'row', style: { gap: '6px' } }, r.local ? PP.badge('En tu ciudad', 'good') : null, r.activity ? PP.badge(r.activity.length > 40 ? r.activity.slice(0, 39) + '…' : r.activity, 'info') : null) : null,
      completeness(r), h('span', null, 'NIT · ', nitLabel(r)), contactRows(r),
      h('div', { class: 'co-foot' },
        h('button', { class: 'btn sm ' + (saved ? 'soft' : 'primary'), type: 'button', disabled: saved, onclick: () => { keep(r, category); PP.toast('Guardado en tus proveedores'); redraw(); } }, icon(saved ? 'check' : 'plus', 'sm'), saved ? 'Guardado' : 'Guardar'),
        wa ? ext(wa, 'chat', 'WhatsApp') : null,
        h('button', { class: 'btn sm ghost', type: 'button', onclick: () => detail(r, category, redraw) }, 'Ver todo')), provenance(r));
  }

  const searches = {};
  PP.companySearch = (el, { key, term, chips, category }) => {
    if (!PP.verify) return el.append('Validación no disponible. Vuelve a cargar la aplicación.');
    const id = key + ':' + PP.co().id;
    const s = searches[id] || (searches[id] = { term, dept: PP.web.deptOf(PP.co().city), filters: new Set(), view: 'cards', sort: 'name', order: 1, shown: 12, res: null, loading: false, error: '', token: 0, done: false });
    const results = h('div', { class: 'mt', 'aria-live': 'polite' });
    const input = h('input', { class: 'input', type: 'search', value: s.term, placeholder: 'Buscar', 'aria-label': 'Qué buscas' });
    const dept = h('select', { class: 'input', 'aria-label': 'Departamento', onchange: e => { s.dept = e.target.value; run(); } }, h('option', { value: '' }, 'Toda Colombia'), PP.web.DEPTS.map(d => h('option', { value: d, selected: d === s.dept }, d.replace('Distrito Capital de ', ''))));
    const chipBox = h('div', { class: 'chips mt-s' }, chips.map(c => h('button', { type: 'button', class: 'chip', 'data-term': c, onclick: () => { input.value = c; run(); } }, c)));
    const form = h('form', { class: 'searchbar', role: 'search', onsubmit: e => { e.preventDefault(); input.blur(); run(); } }, input, dept, h('button', { class: 'btn primary', type: 'submit' }, icon('search'), 'Buscar'));
    el.append(h('section', { class: 'card' }, form, chipBox), results);

    async function run() {
      s.term = input.value.trim(); s.shown = 12; s.error = ''; s.res = null; s.loading = true; s.done = true;
      const token = ++s.token, city = PP.geo.byId(PP.co().city);
      draw();
      try {
        const res = await PP.web.suppliers({ term: s.term, dept: s.dept, cityName: city?.name });
        if (token !== s.token) return;
        s.res = res;
      } catch (e) { if (token !== s.token) return; s.error = navigator.onLine === false ? 'No hay conexión a internet.' : 'El servicio de datos.gov.co no respondió. Intenta de nuevo.'; }
      s.loading = false; draw();
    }
    function draw() {
      // La vista puede haberse redibujado mientras llegaba la respuesta.
      if (!results.isConnected && s.done) { if (!s.loading && PP.$('#page .searchbar')) PP.render(); return; }
      PP.$$('.chip', chipBox).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.term === s.term)));
      PP.clear(results);
      if (s.loading) return results.append(h('p', { class: 'muted', style: { marginBottom: '12px' } }, 'Buscando en el registro público de proveedores…'), h('div', { class: 'cos' }, [1, 2, 3].map(() => h('div', { class: 'skeleton' }))));
      if (s.error) return results.append(h('div', { class: 'callout warn' }, icon('alert'), h('span', null, s.error, ' ', h('button', { class: 'linkbtn', type: 'button', onclick: run }, 'Reintentar'))));
      if (!s.res) return;
      const all = s.res.rows;
      const home = PP.web.deptOf(PP.co().city);
      const filters = [
        ['phone', 'Con teléfono válido', r => !!r.phone],
        ['dept', 'En mi departamento', r => !!home && r.dept === home],
        ['web', 'Con sitio web', r => !!r.web],
        ['email', 'Correo de empresa', r => PP.verify.email(r.email, r.web).matchesWeb && !PP.verify.email(r.email).personal]
      ];
      const list = all.filter(r => filters.every(([id, , test]) => !s.filters.has(id) || test(r)));
      if (!all.length) return results.append(h('strong', null, '0 de 0 empresas'), PP.card(null, null, PP.empty({ art: PPArt.proveedores, title: 'No encontramos empresas', text: s.res.note || 'Prueba con una sola palabra, por ejemplo «empaques», o elige «Toda Colombia».' })));
      results.append(h('div', { class: 'row between', style: { marginBottom: '14px' } },
        h('div', null, h('strong', null, `${list.length} de ${all.length} empresas para «${s.res.term}»`), s.res.widened ? h('div', { class: 'small muted' }, 'Había pocas en tu departamento: incluimos otras regiones al final.') : null),
        PP.seg([['cards', 'Tarjetas'], ['list', 'Lista']], s.view, v => { s.view = v; draw(); })));
      results.append(h('div', { class: 'chips verify-filters' }, filters.map(([id, label]) => h('button', {
        type: 'button', class: 'chip', title: id === 'email' ? 'Dominio no personal que coincide con el sitio publicado' : label, 'aria-pressed': String(s.filters.has(id)), onclick: () => {
          if (s.filters.has(id)) s.filters.delete(id); else s.filters.add(id);
          s.shown = 12; draw();
        }
      }, label))));
      if (!list.length) results.append(h('p', { class: 'muted' }, 'Ninguna empresa cumple estos filtros.'));
      else if (s.view === 'cards') results.append(h('div', { class: 'cos' }, list.slice(0, s.shown).map(r => resultCard(r, category || s.res.term, draw))));
      else {
        const columns = [
          ['name', 'Empresa', r => PP.btn(r.name, () => detail(r, category || s.res.term, draw), 'sm ghost')],
          ['nit', 'NIT', nitLabel], ['city', 'Ciudad'], ['phone', 'Teléfono', r => PP.verify.phones(r.rawPhone, r.dept).filter(p => p.ok).map(p => [p.pretty, p.warn, p.converted && 'actualizado al formato 60X'].filter(Boolean).join(' · ')).join(' / ') || '—'],
          ['email', 'Correo'], ['web', 'Web', r => r.web ? ext(r.web, 'link', r.web) : '—'], ['completeness', 'Datos completos', completeness]
        ];
        const value = r => s.sort === 'completeness' ? ({ alta: '3', media: '2', baja: '1' }[PP.verify.record(r).completeness]) : String(r[s.sort] || '');
        list.sort((a, b) => s.order * value(a).localeCompare(value(b), 'es', { numeric: true }));
        const table = PP.table(columns.map(([key, label, render]) => ({ label, render: render || (r => r[key] || '—') })), list.slice(0, s.shown));
        table.classList.add('verify-table');
        table.querySelectorAll('th').forEach((th, i) => {
          const [key, label] = columns[i];
          if (key === s.sort) th.setAttribute('aria-sort', s.order === 1 ? 'ascending' : 'descending');
          th.replaceChildren(PP.btn(label + (s.sort === key ? s.order === 1 ? ' ↑' : ' ↓' : ''), () => {
            s.order = s.sort === key ? -s.order : 1; s.sort = key; draw();
          }, 'sm ghost'));
        });
        const sortSelect = h('select', { class: 'input', 'aria-label': 'Ordenar empresas por', onchange: e => {
          s.sort = e.target.value; s.order = 1; draw();
        } }, columns.map(([key, label]) => h('option', { value: key, selected: key === s.sort }, label)));
        results.append(h('label', { class: 'verify-sort' }, 'Ordenar por', sortSelect,
          PP.btn(s.order === 1 ? 'Ascendente' : 'Descendente', () => { s.order *= -1; draw(); }, 'sm ghost')), table);
      }
      if (list.length > s.shown) results.append(h('div', { class: 'row mt', style: { justifyContent: 'center' } }, PP.btn('Ver más empresas', () => { s.shown += 12; draw(); }, 'ghost')));
      results.append(h('div', { class: 'row between mt' }, h('p', { class: 'small muted' }, 'Fuente: SECOP II · datos.gov.co. Son empresas registradas para vender al Estado; verifica antes de comprar.'),
        PP.exp.menu(() => ({ file: 'proveedores-' + PP.exp.slug(s.res.term), name: 'Búsqueda', title: 'Proveedores encontrados · ' + s.res.term, subtitle: 'SECOP II (datos.gov.co) · ' + fmt.date(PP.today()), columns: [{ label: 'Empresa', key: 'name', width: 36 }, { label: 'NIT', key: nitLabel }, { label: 'Ciudad', key: 'city' }, { label: 'Departamento', key: 'dept', width: 22 }, { label: 'Dirección', key: 'address', width: 30 }, { label: 'Teléfono', key: r => PP.verify.phones(r.rawPhone, r.dept).filter(p => p.ok).map(p => [p.pretty, p.warn, p.converted && 'actualizado al formato 60X'].filter(Boolean).join(' · ')).join(' / '), width: 16 }, { label: 'Correo', key: 'email', width: 28 }, { label: 'Web', key: 'web', width: 28 }, { label: 'Actividad', key: 'activity', width: 28 }, { label: 'Registro original', key: 'sourceUrl' }, { label: 'Consultado', key: 'checkedAt' }], rows: list }))));
    }
    if (!s.done) run(); else { input.value = s.term; requestAnimationFrame(draw); }
  };

  /* ---------- Mis proveedores ---------- */
  function edit(s = {}) {
    const r = s.id ? s.ratings || {} : {};
    const stars = {};
    const starRow = (key, label) => {
      const box = h('div', { class: 'row', style: { gap: '4px' }, role: 'radiogroup', 'aria-label': label });
      const draw = () => { PP.clear(box); for (let i = 1; i <= 5; i++) box.append(h('button', { type: 'button', class: 'btn icon sm ' + (i <= stars[key] ? 'soft' : 'ghost'), role: 'radio', 'aria-checked': String(i === stars[key]), 'aria-label': i + ' de 5', onclick: () => { stars[key] = stars[key] === i ? 0 : i; draw(); } }, icon('star', 'sm'))); };
      stars[key] = r[key] || 0; draw();
      return h('div', { class: 'field' }, h('span', null, label), box);
    };
    const f = h('form', { class: 'form-grid two' },
      PP.field({ label: 'Nombre', name: 'name', value: s.name, required: true }),
      PP.field({ label: '¿Qué te vende?', name: 'category', value: s.category }),
      PP.field({ label: 'Ciudad', name: 'city', type: 'select', value: s.id ? s.city : PP.co().city, options: [['', s.cityName || 'Sin definir'], ...PP.geo.CITIES.map(c => [c.id, c.name])], hint: 'Para calcular el flete' }),
      PP.field({ label: 'Tiempo de entrega', name: 'leadDays', type: 'number', value: s.leadDays, suffix: 'días' }),
      PP.field({ label: 'Persona de contacto', name: 'contact', value: s.contact }), PP.field({ label: 'Teléfono', name: 'phone', value: s.phone, type: 'tel' }),
      PP.field({ label: 'Correo', name: 'email', value: s.email, type: 'email' }), PP.field({ label: 'Sitio web', name: 'web', value: s.web }),
      PP.field({ label: 'Dirección', name: 'address', value: s.address }), PP.field({ label: 'Forma de pago', name: 'terms', value: s.terms }),
      h('div', { class: 'span-all' }, h('h4', null, 'Tu calificación'), h('p', { class: 'small muted' }, 'Opcional. Califica cuando ya lo conozcas.'), h('div', { class: 'form-grid two mt-s' }, CRIT.map(([k, l]) => starRow(k, l)))),
      PP.field({ label: 'Notas', name: 'notes', type: 'textarea', value: s.notes, span: 'span-all' }));
    PP.modal({ title: s.id ? 'Editar proveedor' : 'Nuevo proveedor', body: f, wide: true, actions: [{ label: 'Cancelar', kind: 'ghost' }, { label: 'Guardar', kind: 'primary', onClick: () => {
      const v = PP.read(f); if (!v.name) { PP.toast('Escribe el nombre', 'bad'); return false; }
      PP.upsert('suppliers', { ...s, ...v, rawPhone: v.phone === s.phone ? s.rawPhone : v.phone, rawEmail: v.email, rawWeb: v.web, editedAt: new Date().toISOString(), verifiedAt: null, dept: v.city === s.city ? s.dept : PP.web.deptOf(v.city), leadDays: Number.isFinite(v.leadDays) ? v.leadDays : null, ratings: Object.values(stars).some(Boolean) ? { ...stars } : null }); PP.toast('Proveedor guardado'); PP.render(); } }] });
  }
  async function remove(s) {
    if (await PP.confirm('¿Eliminar a ' + s.name + ' y sus cotizaciones?', { danger: true, ok: 'Eliminar' })) { PP.db().quotes = PP.db().quotes.filter(q => q.supplierId !== s.id); PP.remove('suppliers', s.id); PP.render(); }
  }

  function mine(el) {
    if (!PP.verify) return el.append('Validación no disponible. Vuelve a cargar la aplicación.');
    const d = PP.db();
    const list = d.suppliers.map(s => ({ s, score: PP.supplierScore(s) })).sort((a, b) => (Number.isFinite(b.score) ? b.score : -1) - (Number.isFinite(a.score) ? a.score : -1));
    el.append(h('div', { class: 'row between' }, h('h3', null, list.length + ' proveedores guardados'), PP.btn('Agregar a mano', () => edit(), 'primary', 'plus')));
    if (!list.length) return el.append(h('div', { class: 'mt-s' }, PP.card(null, null, PP.empty({ art: PPArt.proveedores, title: 'Aún no guardas proveedores', text: 'Búscalos en internet y toca «Guardar», o agrégalos a mano.', action: PP.btn('Buscar proveedores', () => { tab = 'search'; PP.render(); }, 'primary', 'search') }))));
    el.append(h('div', { class: 'cos mt-s' }, list.map(({ s, score }, i) => {
      const wa = PP.web.links.whatsapp(s.phone);
      return h('article', { class: 'co' },
        h('div', { class: 'co-head' }, avatar(s.name), h('div', null, h('h4', null, s.name), h('small', null, icon('pin', 'sm'), [cityName(s), s.category].filter(Boolean).join(' · ') || 'Sin ciudad'))),
        h('div', { class: 'row', style: { gap: '6px' } }, Number.isFinite(score) ? h('span', { class: 'badge ' + (score >= 4 ? 'good' : score >= 3 ? 'info' : 'warn') }, '★ ' + fmt.num(score, 1) + ' de 5') : PP.badge('Sin calificar'), i === 0 && Number.isFinite(score) ? PP.badge('Tu mejor opción', 'good') : null, s.demo ? PP.badge('Ejemplo') : null),
        s.nit ? h('small', null, 'NIT · ' + nitLabel(s)) : null, contactRows(s), provenance(s),
        s.sourceId && s.sourceUrl && s.datasetUrl ? PP.btn('Ver todo', () => detail(s, s.category, PP.render), 'sm ghost') : null,
        s.editedAt ? h('small', null, 'Datos editados por mí · ' + PP.stamp(s.editedAt)) : null,
        h('label', { class: 'row small' }, h('input', { type: 'checkbox', checked: !!s.verifiedAt, onchange: e => {
          PP.upsert('suppliers', { ...s, verifiedAt: e.target.checked ? new Date().toISOString() : null }); PP.render();
        } }), 'Lo verifiqué yo', s.verifiedAt ? PP.stamp(s.verifiedAt) : ''),
        h('div', { class: 'co-foot' }, PP.btn(Number.isFinite(score) ? 'Editar' : 'Calificar', () => edit(s), 'sm ' + (Number.isFinite(score) ? 'ghost' : 'soft'), Number.isFinite(score) ? 'edit' : 'star'), wa ? ext(wa, 'chat', 'WhatsApp') : null,
          h('button', { class: 'btn icon sm ghost', type: 'button', 'aria-label': 'Eliminar ' + s.name, onclick: () => remove(s) }, icon('trash', 'sm'))));
    })));
    const scored = list.filter(x => Number.isFinite(x.score));
    el.append(h('div', { class: 'stack mt' },
      scored.length > 1 ? PP.fold('Comparar calificaciones y cambiar prioridades', box => {
        const w = weights(), wbox = h('div', { class: 'stack-sm' }), chart = h('div'), rad = h('div');
        CRIT.forEach(([k, l]) => { const out = h('b', null, w[k] + ' %'); wbox.append(h('div', { class: 'slider-row' }, h('label', null, l, out), h('input', { type: 'range', min: 0, max: 100, step: 5, value: w[k], 'aria-label': 'Importancia de ' + l, oninput: e => { out.textContent = e.target.value + ' %'; }, onchange: e => { d.prefs.supWeights = { ...weights(), [k]: Number(e.target.value) }; PP.save(); PP.render(); } }))); });
        box.append(h('div', { class: 'grid g2' }, h('div', null, h('h4', null, '¿Qué te importa más?'), h('div', { class: 'mt-s' }, wbox), h('div', { class: 'mt' }, chart)), rad));
        const top = scored.slice(0, 3);
        PP.chart.hbars(chart, { items: scored.map(x => ({ label: x.s.name, value: x.score })), fmt: v => fmt.num(v, 2), max: 5, highlight: 0 });
        PP.chart.radar(rad, { axes: CRIT.map(c => c[1]), series: top.map(x => ({ name: x.s.name, values: CRIT.map(([k]) => x.s.ratings[k] || 0) })), max: 5, size: 300 });
      }, { icon: 'star' }) : null,
      h('div', { class: 'row end' }, PP.exp.menu(() => ({ file: 'mis-proveedores', name: 'Proveedores', title: 'Proveedores · ' + PP.co().name, columns: [{ label: 'Proveedor', key: x => x.s.name, width: 30 }, { label: 'Categoría', key: x => x.s.category }, { label: 'Ciudad', key: x => cityName(x.s) }, { label: 'Puntaje', key: x => (Number.isFinite(x.score) ? +x.score.toFixed(2) : ''), type: 'number' }, ...CRIT.map(([k, l]) => ({ label: l, key: x => x.s.ratings?.[k], type: 'number' })), { label: 'Entrega (días)', key: x => x.s.leadDays, type: 'number' }, { label: 'Pago', key: x => x.s.terms }, { label: 'Teléfono', key: x => PP.web.links.phone(x.s.rawPhone ?? x.s.phone, x.s.dept || PP.web.deptOf(x.s.city)) }, { label: 'Correo', key: x => PP.web.links.mail(x.s.email), width: 26 }, { label: 'Web', key: x => PP.web.links.web(x.s.web), width: 26 }, { label: 'Dirección', key: x => x.s.address, width: 28 }], rows: list })))));
  }

  /* ---------- Comparar precios (precio + flete) ---------- */
  function landed(q, p, qty) {
    const s = PP.db().suppliers.find(x => x.id === q.supplierId); if (!s) return null;
    const unitCop = q.currency === 'USD' ? q.price * PP.live.trmNow() : q.price;
    let freight = 0, mode = s.city ? 'Sin flete' : 'Sin ciudad: no incluye flete';
    const kg = (p.weightKg || 0) * qty;
    if (kg > 0 && s.city) {
      const r = PP.geo.quote({ origin: s.city, dest: PP.co().city, weightKg: kg, l: p.l, w: p.w, hgt: p.h, pieces: Math.min(qty, 200), value: unitCop * qty });
      const best = r && r.options.filter(o => o.ok).sort((a, b) => a.total - b.total)[0];
      if (best) { freight = best.total; mode = best.name; }
    }
    const total = unitCop * qty + freight;
    return { s, q, unitCop, freight, mode, total, perUnit: total / qty, belowMin: q.minQty && qty < q.minQty, lead: s.leadDays };
  }
  function quotes(el) {
    const d = PP.db(), prods = d.products;
    if (!prods.length || !d.suppliers.length) return el.append(PP.card(null, null, PP.empty({ art: PPArt.proveedores, title: 'Faltan datos para comparar', text: 'Necesitas al menos un producto (en Inventario, con su peso) y un proveedor guardado.', action: h('div', { class: 'row' }, PP.enabled().some(m => m.id === 'inventario') ? PP.btn('Agregar producto', () => PP.goWith('inventario', 'new'), 'soft', 'box') : null, PP.btn('Buscar proveedores', () => { tab = 'search'; PP.render(); }, 'primary', 'search')) })));
    if (!selProduct || !prods.find(p => p.id === selProduct)) selProduct = (prods.find(p => d.quotes.some(q => q.productId === p.id)) || prods[0]).id;
    const p = prods.find(x => x.id === selProduct);
    const qty = qtyFor[p.id] || Math.max(1, Math.round(p.monthlySales || 100));
    const rows = d.quotes.filter(q => q.productId === p.id).map(q => landed(q, p, qty)).filter(Boolean).sort((a, b) => a.perUnit - b.perUnit);
    const addQuote = (q = {}) => {
      const f = h('form', { class: 'form-grid two' },
        PP.field({ label: 'Proveedor', name: 'supplierId', type: 'select', value: q.supplierId, options: d.suppliers.map(s => [s.id, s.name]) }),
        PP.field({ label: 'Producto', name: 'productId', type: 'select', value: q.productId || p.id, options: prods.map(x => [x.id, x.name]) }),
        PP.field({ label: 'Precio por unidad', name: 'price', type: 'number', value: q.price }),
        PP.field({ label: 'Moneda', name: 'currency', type: 'select', value: q.currency || 'COP', options: [['COP', 'Pesos'], ['USD', 'Dólares']] }),
        PP.field({ label: 'Pedido mínimo', name: 'minQty', type: 'number', value: q.minQty, suffix: 'und' }),
        PP.field({ label: 'Fecha', name: 'date', type: 'date', value: q.date || PP.today() }));
      PP.modal({ title: q.id ? 'Editar precio' : 'Anotar un precio', body: f, actions: [{ label: 'Cancelar', kind: 'ghost' }, { label: 'Guardar', kind: 'primary', onClick: () => { const v = PP.read(f); if (!(v.price > 0)) { PP.toast('Escribe el precio', 'bad'); return false; } PP.upsert('quotes', { ...q, ...v }); selProduct = v.productId; PP.render(); } }] });
    };
    el.append(h('section', { class: 'card' }, h('div', { class: 'form-grid', style: { alignItems: 'end' } },
      PP.field({ label: 'Producto', name: 'prod', type: 'select', value: p.id, options: prods.map(x => [x.id, x.name]), onchange: e => { selProduct = e.target.value; PP.render(); } }),
      PP.field({ label: 'Cantidad', name: 'qty', type: 'number', value: qty, min: 1, suffix: p.unit || 'und', onchange: e => { qtyFor[p.id] = Math.max(1, Number(e.target.value) || 1); PP.render(); } }),
      PP.btn('Anotar un precio', () => addQuote(), 'primary', 'plus'))));
    if (!rows.length) return el.append(h('div', { class: 'mt-s' }, PP.card(null, null, PP.empty({ art: PPArt.proveedores, title: 'Sin precios para ' + p.name, text: 'Anota lo que te cobra cada proveedor. Sumamos el flete hasta tu ciudad y convertimos los dólares.', action: PP.btn('Anotar precio', () => addQuote(), 'primary', 'plus') }))));
    const best = rows[0];
    el.append(PP.source({ name: 'Modelo de flete de Panorama', kind: 'estimado' }));
    if (rows.some(x => x.q.currency === 'USD')) el.append(PP.live.citation(PP.live.trm()));
    const chart = h('div');
    el.append(h('div', { class: 'callout good mt' }, icon('bulb'), h('span', null, h('strong', null, `Menor costo estimado · ${best.s.name}: ${fmt.cop(best.perUnit)} por unidad ya puesta en tu ciudad.`), rows[1] ? ` Ahorras ${fmt.cop((rows[1].perUnit - best.perUnit) * qty)} frente a la segunda opción.` : '')));
    el.append(h('div', { class: 'mt' }, PP.card('Precio por proveedor', 'Incluye flete estimado', PP.table([
      { label: 'Proveedor', render: x => h('div', null, h('strong', null, x.s.name), h('div', { class: 'tiny muted' }, [cityName(x.s), x.lead ? x.lead + ' días' : ''].filter(Boolean).join(' · '))) },
      { label: 'Precio', cls: 'r', render: x => h('div', null, fmt.cop(x.unitCop), PP.source({ name: x.q.demo ? 'Simulación' : 'Precio anotado', date: x.q.date, kind: x.q.demo ? 'ejemplo' : 'tuyo' }), x.q.currency === 'USD' ? h('div', { class: 'tiny muted' }, fmt.usd(x.q.price)) : null) },
      { label: 'Flete total', cls: 'r', render: x => h('div', null, fmt.cop(x.freight), h('div', { class: 'tiny muted' }, x.mode)) },
      { label: 'Por unidad con flete', cls: 'r', render: x => h('strong', null, fmt.cop(x.perUnit)) },
      { label: 'Nota', render: x => (x.belowMin ? PP.badge('Pide mínimo ' + x.q.minQty, 'warn') : x === best ? PP.badge('Mejor', 'good') : '—') },
      { label: '', cls: 'acts', render: x => h('span', null, h('button', { class: 'btn icon sm ghost', type: 'button', 'aria-label': 'Editar', onclick: () => addQuote(x.q) }, icon('edit')), h('button', { class: 'btn icon sm ghost', type: 'button', 'aria-label': 'Eliminar', onclick: () => { PP.remove('quotes', x.q.id); PP.render(); } }, icon('trash'))) }
    ], rows, { rowClass: x => (x === best ? 'win' : '') }), PP.exp.menu(() => ({ file: 'cotizaciones-' + PP.exp.slug(p.name), name: 'Cotizaciones', title: 'Cotizaciones · ' + p.name, subtitle: fmt.num(qty) + ' unidades · TRM ' + fmt.cop(PP.live.trmNow()), columns: [{ label: 'Proveedor', key: x => x.s.name, width: 28 }, { label: 'Ciudad', key: x => cityName(x.s) }, { label: 'Moneda', key: x => x.q.currency }, { label: 'Precio original', key: x => x.q.price, type: 'number' }, { label: 'Precio COP', key: 'unitCop', type: 'money' }, { label: 'Flete total', key: 'freight', type: 'money' }, { label: 'Modalidad flete', key: 'mode', width: 24 }, { label: 'Total', key: 'total', type: 'money' }, { label: 'Por unidad', key: 'perUnit', type: 'money' }], rows })))));
    el.append(h('div', { class: 'stack mt' }, PP.fold('Ver en gráfica', box => { box.append(chart); PP.chart.bars(chart, { labels: rows.map(x => x.s.name), series: [{ name: 'Precio', values: rows.map(x => x.unitCop), color: 'var(--c3)' }, { name: 'Flete por unidad', values: rows.map(x => x.freight / qty), color: 'var(--c2)' }], yFmt: fmt.copShort, height: 250 }); }, { icon: 'chart' })));
    if (PP.enabled().some(m => m.id === 'decisiones')) el.append(h('div', { class: 'row mt' }, PP.btn('Guardar como decisión', () => PP.decide({ title: `Comprar ${p.name} a ${best.s.name}`, context: rows.map(x => `${x.s.name}: ${fmt.cop(x.perUnit)}/und con flete estimado`).join('; '), chosen: best.s.name, expected: `Costo estimado de ${fmt.cop(best.perUnit)} por unidad`, source: 'Proveedores' }), 'ghost sm', 'notebook')));
  }

  PP.register({
    id: 'proveedores', title: 'Proveedores', icon: 'handshake', group: 'operacion', order: 3, desc: 'Busca empresas reales y compara precios', live: [],
    render(el) {
      if (PP.intent === 'search') tab = 'search';
      if (PP.intent === 'new') { tab = 'mine'; setTimeout(() => edit(), 50); }
      el.append(PP.hero({ title: 'Proveedores', text: 'Busca empresas reales, guarda las que te sirvan y compara sus precios.', art: PPArt.proveedores }));
      const tabs = h('div', { class: 'tabs', role: 'tablist' }), body = h('div');
      [['search', 'Buscar', 'search'], ['mine', 'Mis proveedores', 'star'], ['quotes', 'Comparar precios', 'scale']].forEach(([id, l, ic]) => tabs.append(h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === id), onclick: () => { tab = id; PP.render(); } }, icon(ic, 'sm'), l)));
      el.append(tabs, body);
      if (tab === 'search') PP.companySearch(body, { key: 'prov', term: chipsFor()[0], chips: chipsFor() });
      else (tab === 'mine' ? mine : quotes)(body);
    }
  });
})();
