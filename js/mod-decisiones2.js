/* Pregunta que responde: «¿Qué decidimos y cómo nos fue?»
   Acción principal: tomar la primera decisión, aprobar/decidir una pendiente o cerrar una con su costo real. */
(function () {
  'use strict';
  const { h, fmt, btn, icon } = PP;
  const statuses = {
    propuesta: 'En revisión', aprobada: 'Aprobada', ejecutada: 'Ejecutada',
    cerrada: 'Cerrada', rechazada: 'Rechazada'
  };
  const filters = [
    ['propuesta', 'En revisión'], ['aprobada', 'Aprobadas'],
    ['ejecutada', 'Ejecutadas'], ['cerrada', 'Cerradas']
  ];
  const types = {
    compra: ['Compra', 'box'], envio: ['Envío', 'truck'],
    escenario: ['Escenario', 'chart'], proveedor: ['Proveedor', 'handshake']
  };
  const missing = 'Sin precio publicado · pedir cotización';
  const number = value => value != null && value !== '' && Number.isFinite(Number(value));
  const money = value => number(value) ? fmt.cop(value) : missing;
  const date = value => {
    if (!value) return '—';
    const instant = new Date(String(value).length === 10 ? value + 'T12:00:00-05:00' : value);
    return Number.isNaN(+instant) ? fmt.date(value) : instant.toLocaleDateString('es-CO', {
      day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Bogota'
    });
  };
  const relative = value => {
    const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(value)) / 60000));
    if (!Number.isFinite(minutes)) return date(value);
    if (minutes < 1) return 'Hace un momento';
    const [amount, unit] = minutes < 60 ? [minutes, 'minute']
      : minutes < 1440 ? [Math.floor(minutes / 60), 'hour'] : [Math.floor(minutes / 1440), 'day'];
    return new Intl.RelativeTimeFormat('es-CO', { numeric: 'auto' }).format(-amount, unit);
  };
  const decisions = () => (PP.db().decisions || []).filter(d => d.v === 2);
  const tasks = d => (PP.db().tasks || []).filter(t => t.decisionId === d.id);
  const demo = d => d.demo || d.fuente === 'ejemplo' || d.source === 'ejemplo'
    || d.opciones?.[d.elegida]?.fuente === 'ejemplo' || d.opciones?.[d.elegida]?.detalle?.demo;
  const name = person => person?.name || 'Sin registrar';
  const chip = state => h('span', {
    class: 'dc-chip', 'data-state': statuses[state] ? state : ''
  }, statuses[state] || 'Sin estado');
  const example = d => demo(d) ? h('span', { class: 'dc-chip dc-example' }, 'Ejemplo') : null;
  const type = d => {
    const [label, glyph] = types[d.tipo] || ['Decisión', 'notebook'];
    return h('span', { class: 'dc-type' }, icon(glyph, 'sm'), label);
  };
  const section = (heading, ...content) => h('section', { class: 'dc-section' }, h('h2', null, heading), content);
  const field = (label, input) => h('label', { class: 'dc-field' }, h('span', null, label), input);

  function form(label, fields, submit, primary = false) {
    return h('form', { class: 'dc-form', onsubmit: event => {
      event.preventDefault();
      submit(new FormData(event.currentTarget));
    } }, fields, h('button', { class: 'btn ' + (primary ? 'primary' : 'soft'), type: 'submit' }, label));
  }

  function options(d, printing) {
    if (!d.opciones?.length) return h('p', null, 'No se registraron opciones.');
    const headings = ['Opción', 'Costo total', 'Por unidad', 'Entrega (días)', 'Fuente'];
    return h('div', { class: 'dc-table-wrap', tabindex: printing ? null : 0, role: 'region', 'aria-label': 'Opciones comparadas' },
      h('table', { class: 'dc-table' },
        h('thead', null, h('tr', null, headings.map(label => h('th', { scope: 'col' }, label)))),
        h('tbody', null, d.opciones.map((o, index) => {
          const chosen = index === d.elegida;
          const source = typeof o.fuente === 'object' ? o.fuente?.name : o.fuente;
          const sourceDate = o.fecha || o.detalle?.fecha || o.fuente?.fecha || o.fuente?.date;
          const explanation = o.detalle?.explicacion;
          return h('tr', { class: chosen ? 'dc-chosen' : null },
            h('th', { scope: 'row' }, o.nombre || 'Opción sin nombre', chosen ? h('strong', null, ' · Elegida') : null,
              o.detalle && Object.keys(o.detalle).length ? h('details', { open: printing },
                h('summary', null, 'Ver cómo se calculó'),
                Array.isArray(explanation) && explanation.length
                  ? h('ul', null, explanation.map(line => h('li', null, line))) : null,
                printing || !explanation?.length ? h('pre', null, JSON.stringify(o.detalle, null, 2)) : null) : null),
            h('td', null, money(o.total)), h('td', null, money(o.porUnidad)),
            h('td', null, o.dias ?? '—'),
            h('td', null, [o.demo || o.detalle?.demo || source === 'ejemplo' ? 'Ejemplo' : source || 'Tu estimación',
              sourceDate ? date(sourceDate) : null].filter(Boolean).join(' · ')));
        }))));
  }

  function comparison(d) {
    const real = Number(d.costoReal);
    const estimate = Number(d.costoEstimado);
    const hasEstimate = number(d.costoEstimado);
    const max = Math.max(hasEstimate ? estimate : 0, real, 1);
    const delta = real - estimate;
    let explanation = 'Costo real registrado.';
    if (hasEstimate) {
      if (delta === 0) explanation = 'Costó lo mismo que lo estimado.';
      else if (estimate > 0) {
        const pct = Math.abs(delta) / estimate * 100;
        const amount = pct < 0.1 ? 'menos de 0,1 %' : fmt.pct(pct, Number.isInteger(pct) ? 0 : 1);
        explanation = 'Costó ' + amount + (delta < 0 ? ' menos' : ' más') + ' de lo estimado.';
      } else explanation = 'Costó ' + money(delta) + ' más de lo estimado.';
    }
    const bar = (label, value, actual) => h('div', { class: 'dc-cost' },
      h('span', null, label), h('strong', null, money(value)),
      h('div', { class: 'dc-track', 'aria-hidden': 'true' },
        h('span', { class: actual ? 'dc-actual' : null, style: { width: (value / max * 100) + '%' } })));
    return section('Estimado frente a real',
      hasEstimate ? bar('Estimado', estimate, false) : h('p', null, 'Estimado · ' + missing),
      bar('Real', real, true), h('p', null, explanation),
      hasEstimate ? h('details', null, h('summary', null, 'Ver cómo se calculó'),
        h('p', null, 'Restamos el costo estimado al costo real. ',
          estimate > 0 ? 'Para hallar el porcentaje, dividimos la diferencia por el estimado y multiplicamos por 100.' : null)) : null);
  }

  function timeline(d) {
    const history = d.historial || [];
    const states = ['propuesta'];
    if (d.estado === 'rechazada') states.push('rechazada');
    else {
      const progress = ['propuesta', 'aprobada', 'ejecutada', 'cerrada'];
      states.push(...progress.slice(1, progress.indexOf(d.estado) + 1));
    }
    return h('ol', { class: 'dc-timeline' }, states.map(state => {
      const entry = history.find(item => item.estado === state);
      const actor = entry?.autor || (state === 'propuesta' ? d.propuso : state === 'aprobada' ? d.aprobo : null);
      const timestamp = entry?.fecha || (state === 'propuesta' ? d.creada : null);
      return h('li', null, chip(state), actor ? ' · ' + name(actor) : null,
        ' · ' + (timestamp ? date(timestamp) : 'Fecha sin registrar'));
    }));
  }

  function print(content) {
    const page = window.open('', '_blank', 'width=900,height=720');
    if (!page) return PP.toast('Permite ventanas emergentes para abrir el PDF.', 'bad');
    page.opener = null;
    const doc = page.document;
    doc.open();
    doc.write('<!doctype html><html lang="es-CO"><head><meta charset="utf-8"><title>Decisión</title>' +
      '<style>body{font:12pt system-ui;color:#17251e;margin:2rem}h2{font-size:14pt}table{width:100%;border-collapse:collapse}' +
      'th,td{padding:.45em;text-align:left;border:1px solid #bbb;vertical-align:top;overflow-wrap:anywhere}' +
      'thead{display:table-header-group}.dc-chosen{font-weight:600}.dc-section{margin:1.1rem 0;border-top:1px solid #bbb}' +
      '.dc-copy,pre{white-space:pre-wrap;overflow-wrap:anywhere}h2{break-after:avoid}tr{break-inside:avoid}' +
      '.dc-actions{display:flex;gap:1em}.dc-type svg{width:1em;height:1em;margin-right:.35em}' +
      '@media print{body{margin:0}}</style></head><body></body></html>');
    doc.close();
    doc.body.append(doc.importNode(content, true));
    page.focus();
    page.print();
  }

  async function share(d) {
    const chosen = d.opciones?.[d.elegida];
    const lines = [d.titulo, (types[d.tipo]?.[0] || 'Decisión') + ' · ' + statuses[d.estado],
      demo(d) ? 'Ejemplo' : null, 'Propuesta por ' + name(d.propuso) + ' · ' + date(d.creada),
      chosen ? 'Opción elegida — ' + chosen.nombre : null, 'Costo estimado — ' + money(d.costoEstimado),
      number(d.costoReal) ? 'Costo real — ' + money(d.costoReal) : null,
      d.razon ? 'Razón — ' + d.razon : null];
    try {
      await navigator.clipboard.writeText(lines.filter(Boolean).join('\n'));
      PP.toast('Resumen copiado.');
    } catch {
      const input = h('textarea', { class: 'dc-share', readonly: true, 'aria-label': 'Resumen para copiar' });
      input.value = lines.filter(Boolean).join('\n');
      PP.modal({ title: 'Copia el resumen', body: input });
      input.select();
    }
  }

  // Empresas de una sola persona: no hay aprobaciones. Estados: Pendiente / Decidida / Cerrada.
  const solo = () => PP.co()?.size === 'solo';
  function etiquetas() {
    Object.assign(statuses, solo() ? { propuesta: 'Pendiente', aprobada: 'Decidida' } : { propuesta: 'En revisión', aprobada: 'Aprobada' });
    filters.splice(0, filters.length, ...(solo() ? [['propuesta', 'Pendientes'], ['aprobada', 'Decididas'], ['cerrada', 'Cerradas']] : [['propuesta', 'En revisión'], ['aprobada', 'Aprobadas'], ['ejecutada', 'Ejecutadas'], ['cerrada', 'Cerradas']]));
  }
  function render(el) {
    etiquetas();
    let selected = PP.intent?.abrir || null;
    if (PP.intent?.abrir) PP.intent = null;
    let filter = 'propuesta';
    const root = h('div', { class: 'dc-module' });
    el.append(root);

    function show() {
      const d = decisions().find(item => item.id === selected);
      PP.clear(root);
      if (d) {
        root.append(h('p', { role: 'status' }, 'Cargando decisión…'));
        const company = PP.db();
        const placeholder = root.firstChild;
        resolveRole().then(role => {
          if (root.firstChild !== placeholder || PP.db() !== company) return;
          placeholder.replaceWith(detail(d, role));
        });
        return;
      }
      const all = decisions().slice().sort((a, b) => String(b.creada || '').localeCompare(String(a.creada || '')));
      if (!all.length) {
        root.append(h('h1', null, 'Decisiones'),
          h('p', { class: 'dc-copy' }, 'Aquí queda lo que decidiste, por qué y cuánto costó de verdad. Así aprendes qué proveedor y qué forma de envío te convienen.'),
          section('Así se ve una decisión (ejemplo)', h('div', { class: 'dc-example' },
            h('p', null, h('strong', null, 'Comprar 500 cajas de cartón a Empaques Guadua')),
            h('p', null, 'Por qué: era la más barata puesta en bodega (.180.000) y llegaba en 4 días.'),
            h('p', null, 'Cómo salió: costó .152.000, un 2 % menos de lo estimado. El equipo la calificó 5 de 5.'))),
          h('div', { class: 'dc-actions' }, btn('Tomar mi primera decisión', () => PP.go('comprar'), 'primary', 'box'), btn('Comparar un envío', () => PP.go('envios'), 'soft', 'truck')));
        return;
      }
      const matches = state => all.filter(item => item.estado === state || (state === 'cerrada' && item.estado === 'rechazada'));
      root.append(h('h1', null, 'Decisiones'),
        h('nav', { class: 'dc-tabs', 'aria-label': 'Filtrar por estado' }, filters.map(([state, label]) =>
          h('button', { type: 'button', class: 'dc-tab', 'aria-pressed': String(filter === state),
            onclick: () => { filter = state; show(); root.querySelector('[aria-pressed="true"]')?.focus(); }
          }, label, h('span', { class: 'dc-count' }, matches(state).length)))));
      const rows = matches(filter);
      if (!rows.length) {
        root.append(section('Sin decisiones en esta etapa',
          h('p', null, 'Compara opciones de compra o envío y guarda tu elección para revisarla aquí.'),
          h('div', { class: 'dc-actions' }, btn('Comparar compras', () => PP.go('comprar'), 'primary', 'box'),
            btn('Comparar envíos', () => PP.go('envios'), 'soft', 'truck'))));
        return;
      }
      root.append(h('ul', { class: 'dc-list' }, rows.map(item =>
        h('li', null, h('button', { type: 'button', class: 'dc-row', onclick: () => { selected = item.id; show(); } },
          h('span', { class: 'dc-row-title' }, type(item), h('strong', null, item.titulo), example(item)),
          h('span', null, h('span', { class: 'dc-muted' }, 'Costo estimado'), money(item.costoEstimado)),
          h('span', null, name(item.propuso), h('span', { class: 'dc-muted' }, date(item.creada))),
          chip(item.estado))))));
    }

    async function resolveRole() {
      try {
        return (await PP.net?.myRole()) ?? 'owner';
      } catch {
        PP.toast('No se pudo verificar tu rol.', 'bad');
        return 'lector';
      }
    }

    function detail(d, role, printing = false) {
      const sessionUser = PP.state.user;
      const user = sessionUser ? { id: sessionUser.id, name: sessionUser.name } : null;
      const initialState = d.estado;
      const company = PP.db();
      const canApprove = role === 'owner' || role === 'admin';
      const canWrite = !printing && role !== 'lector';
      const canEditReason = canWrite && (canApprove || Boolean(user?.id && user.id === d.propuso?.id));
      const need = d.necesidad || {};
      const chosen = d.opciones?.[d.elegida];
      const current = () => PP.db() === company ? decisions().find(item => item.id === d.id) : null;
      function update(values) {
        PP.upsert('decisions', { id: d.id, ...values });
        show();
      }
      function transition(estado, values = {}, message = '') {
        const latest = current();
        if (latest?.estado !== initialState) return show();
        const fecha = new Date().toISOString();
        update({ ...values, estado, historial: [...(latest.historial || []), { estado, autor: user, fecha }],
          comentarios: message ? [...(latest.comentarios || []), { autor: user, fecha, texto: message }] : latest.comentarios });
      }
      const layout = h('article', { class: 'dc-detail' }, h('h1', null, d.titulo || 'Decisión'),
        h('div', { class: 'dc-actions' }, type(d), chip(d.estado), example(d)),
        h('p', null, 'Propuesta por ' + name(d.propuso) + ' · ' + date(d.creada)));
      if (!printing) layout.prepend(h('div', { class: 'dc-actions' },
        btn('Volver', () => { selected = null; show(); }, 'ghost', 'back'),
        btn('PDF', () => print(detail(d, role, true)), 'soft', 'file'),
        btn('Compartir', () => share(d), 'soft', 'link')));
      const entries = [
        ['Producto o servicio', need.producto],
        ['Cantidad', need.cantidad != null ? [need.cantidad, need.unidad].filter(v => v != null).join(' ') : null],
        ['Destino', need.destino ? PP.geo?.byId?.(need.destino)?.name || need.destino : null],
        ['Fecha requerida', need.para ? date(need.para) : null],
        ['Costo estimado', money(d.costoEstimado)],
        ['TRM usada', d.trm?.valor != null ? money(d.trm.valor) + ' por USD · ' + date(d.trm.fecha) : null]
      ].filter(([, value]) => value != null && value !== '');
      layout.append(section('Qué se necesitaba',
        h('dl', { class: 'dc-facts' }, entries.map(([label, value]) => h('div', null, h('dt', null, label), h('dd', null, value)))),
        d.escenario ? h('details', { open: printing }, h('summary', null, 'Datos del escenario'),
          h('pre', null, JSON.stringify(d.escenario, null, 2))) : null),
        section('Opciones comparadas', options(d, printing)),
        section('Razón de la decisión', h('p', { class: 'dc-copy' }, d.razon || 'Sin razón registrada.'),
          canEditReason ? h('details', null, h('summary', null, 'Editar razón'),
            form('Guardar razón', field('Razón', h('textarea', { name: 'razon', required: true }, d.razon || '')), data => {
              const reason = data.get('razon').trim();
              if (reason && current()) update({ razon: reason });
            })) : null));
      if (!printing && d.estado === 'propuesta') {
        layout.append(section(solo() ? 'Decidir' : 'Aprobación', canApprove || solo() ? h('div', { class: 'dc-flow' },
          btn(solo() ? 'Marcar como decidida' : 'Aprobar', () => transition('aprobada', { aprobo: user }), 'primary', 'check'),
          h('details', null, h('summary', null, 'Rechazar con comentario'),
            form('Rechazar decisión', field('Comentario del rechazo', h('textarea', { name: 'texto', required: true })), data => {
              const message = data.get('texto').trim();
              if (message) transition('rechazada', {}, message);
            }))) : h('p', null, 'Esperando aprobación de un Dueño o Admin')));
      }
      if (canWrite && d.estado === 'aprobada') {
        layout.append(section('Ejecución', btn('Marcar como ejecutada', () => transition('ejecutada'), 'primary', 'check')));
      }
      if (canWrite && d.estado === 'ejecutada') {
        layout.append(section('¿Cómo salió?', form('Cerrar decisión', [
          field('Costo real en pesos', h('input', { name: 'costo', type: 'number', min: 0, step: 'any', required: true })),
          field('Calificación del proveedor', h('select', { name: 'notaProveedor', required: true },
            h('option', { value: '' }, 'Selecciona de 1 a 5'),
            [1, 2, 3, 4, 5].map(value => h('option', { value }, value)))),
          field('Nota del resultado', h('textarea', { name: 'nota' }))
        ], data => {
          if (current()?.estado !== 'ejecutada') return show();
          const costoReal = Number(data.get('costo'));
          const calificacionProveedor = Number(data.get('notaProveedor'));
          if (!Number.isFinite(costoReal) || costoReal < 0 || !Number.isInteger(calificacionProveedor)
              || calificacionProveedor < 1 || calificacionProveedor > 5) return;
          const latestSupplier = (PP.db().suppliers || []).find(s => s.id === chosen?.proveedorId);
          if (latestSupplier) {
            const previous = Number(latestSupplier.calificacion);
            latestSupplier.calificacion = previous >= 1 && previous <= 5
              ? (previous + calificacionProveedor) / 2 : calificacionProveedor;
          }
          transition('cerrada', { costoReal, calificacionProveedor, notaResultado: data.get('nota').trim() });
        }, true)));
      }
      if (number(d.costoReal)) layout.append(comparison(d));
      if (d.calificacionProveedor || d.notaResultado) layout.append(section('Resultado',
        d.calificacionProveedor ? h('p', null, 'Calificación del proveedor · ' + d.calificacionProveedor + '/5') : null,
        d.notaResultado ? h('p', { class: 'dc-copy' }, d.notaResultado) : null));
      layout.append(section('Línea de tiempo', timeline(d)),
        section('Comentarios',
          d.comentarios?.length ? h('ul', { class: 'dc-list' }, d.comentarios.map(c => h('li', { class: 'dc-comment' },
            h('strong', null, name(c.autor)), ' · ',
            h('time', { datetime: c.fecha, title: date(c.fecha) }, printing ? date(c.fecha) : relative(c.fecha)),
            h('p', { class: 'dc-copy' }, c.texto)))) : h('p', null, 'Aún no hay comentarios.'),
          canWrite ? form('Comentar', field('Nuevo comentario', h('textarea', { name: 'texto', required: true })), data => {
            const texto = data.get('texto').trim();
            const latest = current();
            if (texto && latest) update({ comentarios: [...(latest.comentarios || []), { autor: user, texto, fecha: new Date().toISOString() }] });
          }) : null),
        section('Tareas ligadas',
          tasks(d).length ? h('ul', { class: 'dc-list' }, tasks(d).map(task => h('li', { class: 'dc-task' },
            h('strong', null, task.titulo), h('span', null, task.responsable + ' · ' + date(task.para)),
            task.hecha ? h('span', { class: 'dc-chip', 'data-state': 'cerrada' }, 'Hecha')
              : canWrite ? btn('Marcar hecha', () => {
                if (!current() || !tasks(d).some(item => item.id === task.id)) return;
                PP.upsert('tasks', { id: task.id, hecha: true });
                show();
              }, 'soft', 'check') : h('span', null, 'Pendiente')))) : h('p', null, 'Aún no hay tareas ligadas.'),
          canWrite ? h('details', null, h('summary', null, 'Agregar tarea'), form('Guardar tarea', [
            field('Título', h('input', { name: 'titulo', required: true })),
            field('Responsable', h('input', { name: 'responsable', required: true })),
            field('Fecha', h('input', { name: 'para', type: 'date', required: true }))
          ], data => {
            const titulo = data.get('titulo').trim();
            const responsable = data.get('responsable').trim();
            if (!titulo || !responsable || !current()) return;
            PP.db().tasks ||= [];
            PP.upsert('tasks', { decisionId: d.id, titulo, responsable, para: data.get('para'), hecha: false });
            show();
          })) : null));
      return layout;
    }

    show();
  }

  PP.register({ id: 'decisiones', title: 'Decisiones', icon: 'notebook', group: 'decidir', order: 0,
    desc: 'Lo que se decidió, por qué y cómo salió', render });
})();
