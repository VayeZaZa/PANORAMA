/* Panorama Pro · cuentas, creación de empresa y cuestionario que personaliza la aplicación. */
(function () {
  'use strict';
  const { h, icon } = PP;

  /* Necesidades → módulos. Cada necesidad activa los módulos que la resuelven. */
  PP.NEEDS = [
    { id: 'envios', title: 'Enviar más barato', text: 'Comparar paquetería, carga, camión y aéreo por peso, volumen y ruta en Colombia.', icon: 'truck', modules: ['envios'] },
    { id: 'dolar', title: 'Comprar o vender en dólares', text: 'TRM en vivo, alertas y costo real de importar puesto en tu bodega.', icon: 'dollar', modules: ['divisas'] },
    { id: 'proveedores', title: 'Elegir mejores proveedores', text: 'Calificar, comparar cotizaciones y ver quién sale más barato con flete incluido.', icon: 'handshake', modules: ['proveedores'] },
    { id: 'inventario', title: 'Controlar inventario', text: 'Stock mínimo, días de cobertura, márgenes y productos que más aportan.', icon: 'box', modules: ['inventario'] },
    { id: 'finanzas', title: 'Ordenar ingresos y gastos', text: 'Flujo de caja, utilidad mensual, punto de equilibrio y cuánto aguanta la caja.', icon: 'wallet', modules: ['finanzas'] },
    { id: 'escenarios', title: 'Simular escenarios', text: '¿Qué pasa si sube el dólar, el flete o bajan las ventas? Compara antes de decidir.', icon: 'compass', modules: ['escenarios'] },
    { id: 'riesgos', title: 'Anticipar riesgos', text: 'Mapa de calor de riesgos con responsables y fechas de revisión.', icon: 'shield', modules: ['riesgos'] },
    { id: 'decisiones', title: 'Registrar decisiones', text: 'Bitácora con resultado esperado vs. real para aprender de cada decisión.', icon: 'notebook', modules: ['decisiones'] },
    { id: 'entorno', title: 'Seguir el entorno del país', text: 'Inflación, PIB, desempleo, clima y otros indicadores PESTEL de Colombia.', icon: 'globe', modules: ['entorno'] }
  ];
  PP.SIZES = [['solo', 'Solo yo', 'Emprendimiento personal'], ['familiar', 'Empresa familiar', 'Gestionada en familia'], ['pequena', '2 a 10 personas', 'Pequeña empresa'], ['mediana', '11 a 50 personas', 'Mediana empresa'], ['grande', 'Más de 50', 'Empresa grande']];

  /* Vista de muestra de la pantalla de acceso (decorativa, sin cifras reales). */
  const mock = () => '<div><small>Tus ganancias</small><b>Mes a mes</b><svg viewBox="0 0 200 56" preserveAspectRatio="none"><path d="M0 46C25 44 35 26 62 30S100 48 128 26S172 14 200 6" fill="none" stroke="#7ff0c6" stroke-width="3" stroke-linecap="round"/></svg></div>' +
    '<div><small>Gastos</small><b>Claros</b><svg viewBox="0 0 120 56"><g fill="#8cc2ff"><rect x="4" y="28" width="14" height="28" rx="5"/><rect x="28" y="16" width="14" height="40" rx="5"/><rect x="52" y="34" width="14" height="22" rx="5"/><rect x="76" y="8" width="14" height="48" rx="5"/><rect x="100" y="22" width="14" height="34" rx="5"/></g></svg></div>' +
    '<div><div class="m-row"><span class="m-ic"><svg class="ic" viewBox="0 0 24 24" style="width:20px;height:20px"><path d="' + PP.ICONS.truck + '"/></svg></span><span class="grow">Compara tus envíos<small>La opción más barata y la más rápida, lado a lado</small></span></div></div>';

  /* ---------------- Pantalla de acceso ---------------- */
  function auth(mode = PP.auth.users().length ? 'login' : 'register', connect = false) {
    PP.theme.apply(null); // sin sesión no hay empresa: colores originales de Panorama (no los de la última empresa)
    const root = PP.clear(PP.$('#root'));
    const err = h('p', { class: 'small', style: { color: 'var(--bad)', minHeight: '20px' }, role: 'alert' });
    const form = h('form', { class: 'stack', novalidate: true });
    if (mode === 'register') form.appendChild(PP.field({ label: 'Tu nombre', name: 'name', required: true, autocomplete: 'name' }));
    form.appendChild(PP.field({ label: 'Correo', name: 'email', type: 'email', required: true, autocomplete: 'email' }));
    form.appendChild(PP.field({ label: 'Contraseña', name: 'password', type: 'password', required: true, autocomplete: mode === 'register' ? 'new-password' : 'current-password', hint: mode === 'register' ? 'Mínimo 6 caracteres.' : null }));
    form.appendChild(err);
    form.appendChild(h('button', { class: 'btn primary', type: 'submit', style: { width: '100%', minHeight: '48px' } }, mode === 'register' ? 'Crear mi cuenta' : 'Entrar', icon('arrow')));
    form.onsubmit = async e => {
      e.preventDefault();
      const v = PP.read(form);
      try {
        if (mode === 'register') {
          if (!v.name) throw new Error('Escribe tu nombre.');
          if (!/^\S+@\S+\.\S+$/.test(v.email)) throw new Error('Revisa el correo.');
          if ((v.password || '').length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres.');
          if (PP.cloud.enabled()) {
            const result = await PP.cloud.signUp(v);
            if (!result.session) { err.textContent = 'Confirma tu correo para iniciar sesión.'; return; }
          } else await PP.auth.register(v);
          PP.boot();
        } else {
          const local = PP.auth.users().find(u => u.email.toLowerCase() === v.email.toLowerCase() && !u.cloud);
          if (PP.cloud.enabled() && (connect || !local)) await PP.cloud.signIn(v);
          else await PP.auth.login(v);
          PP.boot();
        }
      } catch (ex) { err.textContent = ex.message; }
    };
    root.appendChild(h('div', { class: 'auth' },
      h('aside', { class: 'auth-art' },
        h('div', { class: 'auth-mark' }, icon('leaf', 'lg'), 'Panorama'),
        h('div', null,
          h('h1', { html: 'Un mejor <em>panorama.</em>' }),
          h('p', null, 'Organiza tu empresa, cotiza envíos, encuentra proveedores y evalúa alternativas antes de dar el siguiente paso.')),
        h('img', { src: 'assets/ilustracion-panorama.png', alt: '' })),
      h('main', { class: 'auth-form' },
        h('div', { class: 'auth-box' },
          h('span', { class: 'eyebrow' }, mode === 'register' ? 'Empieza aquí' : 'Bienvenido de nuevo'),
          h('h2', null, mode === 'register' ? 'Crea tu cuenta' : 'Ingresa a tu panorama'),
          form,
          h('p', { class: 'switch' }, mode === 'register' ? '¿Ya tienes cuenta? ' : '¿Primera vez? ', h('button', { class: 'linkbtn', type: 'button', onclick: () => auth(mode === 'register' ? 'login' : 'register', connect) }, mode === 'register' ? 'Ingresa' : 'Crea una cuenta')),
          window.Capacitor?.isNativePlatform?.() ? null : h('p', { class: 'switch' }, h('button', { class: 'linkbtn', type: 'button', onclick: () => PP.installApp?.() }, icon('phone', 'sm'), ' Instalar Panorama en el celular'))))));
  }

  /* ---------------- Antes de comenzar: crear empresa o unirse con código ---------------- */
  function start(mode = 'choose') {
    PP.theme.apply(null); // todavía no hay empresa elegida
    const root = PP.clear(PP.$('#root'));
    const u = PP.state.user || {};
    const online = PP.cloud?.enabled() && u.cloud && PP.net?.joinWithCode;
    const box = h('div', { class: 'auth-box' });
    if (mode === 'choose') {
      const option = (ic, title, text, onclick) => h('button', { type: 'button', class: 'start-opt', onclick },
        h('span', { class: 'start-ic' }, icon(ic, 'lg')), h('span', null, h('strong', null, title), h('small', null, text)), icon('arrow'));
      box.append(
        h('span', { class: 'eyebrow' }, 'Antes de comenzar'),
        h('h2', null, (u.name ? 'Hola, ' + u.name.split(' ')[0] + '. ' : '') + '¿Cómo quieres empezar?'),
        h('div', { class: 'start-opts' },
          option('building', 'Crear mi empresa', 'Configura tu empresa en unos pasos y luego invita a tu equipo.', () => wizard()),
          option('users', 'Unirme con código de invitación', 'Tu empresa ya usa Panorama y te pasaron un código.', () => start('join'))),
        h('p', { class: 'switch' }, PP.state.company ? h('button', { class: 'linkbtn', type: 'button', onclick: () => PP.boot() }, '← Volver a ' + PP.co().name) : h('button', { class: 'linkbtn', type: 'button', onclick: () => PP.auth.logout() }, 'Salir')));
    } else {
      const err = h('p', { class: 'small', style: { color: 'var(--bad)', minHeight: '20px' }, role: 'alert' });
      const back = h('p', { class: 'switch' }, h('button', { class: 'linkbtn', type: 'button', onclick: () => (PP.state.company ? PP.boot() : start()) }, '← Volver'));
      box.append(h('span', { class: 'eyebrow' }, 'Unirme a una empresa'), h('h2', null, 'Escribe tu código de invitación'));
      if (!online) {
        box.append(h('div', { class: 'callout warn' }, icon('info'), h('span', null, 'Para unirte con un código necesitas entrar con tu cuenta en línea (correo y contraseña).')),
          PP.cloud?.enabled() ? h('button', { class: 'btn primary mt', type: 'button', style: { width: '100%' }, onclick: () => auth('login', true) }, 'Entrar con mi cuenta', icon('arrow')) : null, back);
      } else {
        const form = h('form', { class: 'stack', novalidate: true },
          PP.field({ label: 'Código de invitación', name: 'code', hint: 'Pídeselo al administrador de tu empresa: lo ve arriba a la derecha.', autocomplete: 'off' }),
          err, h('button', { class: 'btn primary', type: 'submit', style: { width: '100%', minHeight: '48px' } }, 'Unirme', icon('arrow')));
        const input = form.querySelector('input');
        input.maxLength = 9; input.autocapitalize = 'characters'; input.spellcheck = false;
        input.addEventListener('input', () => { input.value = input.value.toUpperCase(); });
        form.onsubmit = async e => {
          e.preventDefault();
          const code = input.value.trim().toUpperCase();
          if (!code) { err.textContent = 'Escribe el código de invitación.'; return; }
          const btnEl = form.querySelector('button[type=submit]'); btnEl.disabled = true; err.textContent = '';
          try { await PP.net.joinWithCode(code); PP.toast('Ya haces parte del equipo.'); location.hash = '#/dashboard'; PP.boot(); }
          catch (ex) { err.textContent = ex?.message || 'No pudimos unirte con ese código.'; btnEl.disabled = false; }
        };
        box.append(form, back);
        setTimeout(() => input.focus(), 30);
      }
    }
    root.appendChild(h('div', { class: 'auth' },
      h('aside', { class: 'auth-art' },
        h('div', { class: 'auth-mark' }, icon('leaf', 'lg'), 'Panorama'),
        h('div', null, h('h1', { html: 'Un mejor <em>panorama.</em>' }), h('p', null, 'Crea tu empresa o entra a la de tu equipo con el código que te compartieron.')),
        h('img', { src: 'assets/ilustracion-panorama.png', alt: '' })),
      h('main', { class: 'auth-form' }, box)));
  }

  /* ---------------- Asistente de creación de empresa ---------------- */
  function wizard(existing) {
    const draft = existing ? JSON.parse(JSON.stringify(existing)) : {
      name: '', nit: '', slogan: '', sector: '', size: '', city: 'bogota', needs: [], shipping: 'paquetes', usd: 'aveces', tone: 'cercano',
      brand: '#0f8a65', accent: '#f5a524', logo: null, paisaje: '', respuestas: {}
    };
    draft.respuestas ||= {}; draft.paisaje ||= ''; // empresas creadas antes de los temas por sector
    let step = 0;
    const ALL_STEPS = [stepCompany, stepSector, stepNeeds, stepDetails, stepBrand, stepSummary];
    // «Unos detalles más» solo aparece si la empresa eligió envíos o dólar; si no, se salta.
    const sectorQs = () => draft.sector ? (PP.sectorCfg(draft.sector).preguntas || []) : [];
    const steps = () => ALL_STEPS.filter(f => f !== stepDetails || !draft.needs.length || draft.needs.includes('envios') || draft.needs.includes('dolar') || sectorQs().length);
    const pos = () => 'Paso ' + (step + 1) + ' de ' + steps().length;
    const root = PP.clear(PP.$('#root'));
    const shell = h('div', { class: 'wizard' });
    root.appendChild(shell);
    const preview = () => PP.theme.apply(draft);

    function draw() {
      PP.clear(shell); preview();
      const body = h('div', { class: 'wiz-body', key: step });
      const STEPS = steps();
      const res = STEPS[step](body);
      shell.append(
        h('div', { class: 'wiz-top' },
          h('div', { class: 'row' }, h('span', { class: 'logo', style: { width: '38px', height: '38px', fontSize: '16px' } }, draft.logo ? h('img', { src: draft.logo, alt: '' }) : icon('leaf')), h('strong', null, draft.name || 'Tu empresa')),
          h('div', { class: 'steps', 'aria-label': `Paso ${step + 1} de ${STEPS.length}` }, STEPS.map((_, i) => h('i', { class: i === step ? 'on' : i < step ? 'done' : '' }))),
          existing || PP.company.list().length ? h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { if (!PP.state.company) PP.company.open(PP.state.user.lastCompany || PP.company.list()[0].id); PP.theme.apply(PP.co()); PP.boot(); } }, 'Cancelar') : h('button', { class: 'btn ghost sm', type: 'button', onclick: () => start() }, icon('back'), 'Volver')),
        body,
        h('div', { class: 'wiz-foot' },
          step ? h('button', { class: 'btn ghost', type: 'button', onclick: () => { step--; draw(); } }, icon('back'), 'Atrás') : h('span'),
          h('button', { class: 'btn primary', type: 'button', onclick: () => { const ok = res && res.validate ? res.validate() : true; if (ok) { if (step < STEPS.length - 1) { step++; draw(); window.scrollTo(0, 0); } else finish(); } } },
            step === STEPS.length - 1 ? (existing ? 'Guardar cambios' : 'Crear mi panorama') : 'Continuar', icon('arrow'))));
    }

    function stepCompany(b) {
      const err = h('p', { class: 'small', style: { color: 'var(--bad)' }, role: 'alert' });
      b.append(h('span', { class: 'eyebrow' }, pos()), h('h1', null, '¿Cómo se llama tu empresa?'),
        h('p', { class: 'lead' }, 'Con esto personalizamos títulos, reportes y documentos. Podrás cambiarlo después.'),
        h('div', { class: 'form-grid two', style: { maxWidth: '760px' } },
          PP.field({ label: 'Nombre de la empresa', name: 'name', value: draft.name, oninput: e => (draft.name = e.target.value) }),
          PP.field({ label: 'NIT (opcional)', name: 'nit', value: draft.nit, oninput: e => (draft.nit = e.target.value) }),
          PP.field({ label: 'Frase o eslogan (opcional)', name: 'slogan', value: draft.slogan, span: 'span-2', oninput: e => (draft.slogan = e.target.value) }),
          PP.field({ label: 'Ciudad principal', name: 'city', type: 'select', value: draft.city, options: PP.geo.CITIES.map(c => [c.id, c.name + ' · ' + c.dept]), onchange: e => (draft.city = e.target.value), hint: 'Se usa como origen de tus envíos y para el clima.' }),
          PP.field({ label: '¿Cuántas personas trabajan?', name: 'size', type: 'select', value: draft.size, options: [['', 'Selecciona…'], ...PP.SIZES.map(s => [s[0], s[1] + ' · ' + s[2]])], onchange: e => (draft.size = e.target.value) })),
        err);
      return { validate: () => { draft.name = draft.name.trim(); if (!draft.name) { err.textContent = 'Escribe el nombre de tu empresa.'; return false; } if (!draft.size) { err.textContent = 'Selecciona el tamaño.'; return false; } return true; } };
    }

    function stepSector(b) {
      const err = h('p', { class: 'small', style: { color: 'var(--bad)' }, role: 'alert' });
      const box = h('div', { class: 'choices' });
      PP.SECTORS.forEach(([id, t, s, ic]) => box.appendChild(h('button', { type: 'button', class: 'choice', 'aria-pressed': String(draft.sector === id), onclick: e => {
          if (draft.sector !== id) { draft.respuestas = {}; draft.paisaje = ''; }
          draft.sector = id; PP.$$('.choice', box).forEach(x => x.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); preview(); } },
        PP.ILUSTRACIONES?.[PP.sectorCfg(id).ilustracion] ? h('span', { class: 'ch-art sx-ch-art', html: PP.ILUSTRACIONES[PP.sectorCfg(id).ilustracion] }) : h('span', { class: 'ch-art' }, icon(ic, 'lg')), h('strong', null, t), h('small', null, s))));
      b.append(h('span', { class: 'eyebrow' }, pos()), h('h1', null, '¿A qué se dedica ' + (draft.name || 'tu empresa') + '?'),
        h('p', { class: 'lead' }, 'Con esto adaptamos los colores, el paisaje, los indicadores, las preguntas y los ejemplos a tu actividad.'), box, err);
      return { validate: () => { if (!draft.sector) { err.textContent = 'Elige una actividad.'; return false; } return true; } };
    }

    function stepNeeds(b) {
      const err = h('p', { class: 'small', style: { color: 'var(--bad)' }, role: 'alert' });
      const box = h('div', { class: 'choices' });
      const suggested = { comercio: ['envios', 'proveedores', 'inventario', 'finanzas', 'dolar'], agro: ['envios', 'dolar', 'riesgos', 'entorno', 'finanzas'], cafe: ['envios', 'dolar', 'proveedores', 'riesgos', 'finanzas'], cacao: ['envios', 'dolar', 'proveedores', 'riesgos', 'finanzas'], manufactura: ['proveedores', 'inventario', 'dolar', 'escenarios', 'riesgos'], alimentos: ['proveedores', 'inventario', 'finanzas'], servicios: ['finanzas', 'decisiones', 'escenarios'], logistica: ['envios', 'finanzas', 'riesgos'] }[draft.sector] || ['finanzas', 'escenarios', 'decisiones'];
      if (!draft.needs.length) draft.needs = suggested.slice();
      PP.NEEDS.forEach(n => box.appendChild(h('button', { type: 'button', class: 'choice', 'aria-pressed': String(draft.needs.includes(n.id)), onclick: e => {
        const on = draft.needs.includes(n.id); draft.needs = on ? draft.needs.filter(x => x !== n.id) : [...draft.needs, n.id]; e.currentTarget.setAttribute('aria-pressed', String(!on)); } },
        h('span', { class: 'ch-art' }, icon(n.icon, 'lg')), h('strong', null, n.title), h('small', null, n.text))));
      b.append(h('span', { class: 'eyebrow' }, pos()), h('h1', null, '¿Qué quieres resolver?'),
        h('p', { class: 'lead' }, 'Elige todo lo que aplique. Ya marcamos lo más común en tu sector; solo verás los módulos que necesitas.'),
        box, err);
      return { validate: () => { if (!draft.needs.length) { err.textContent = 'Elige al menos una necesidad.'; return false; } return true; } };
    }

    function stepDetails(b) {
      const q = (title, key, opts) => {
        const box = h('div', { class: 'choices', style: { gridTemplateColumns: 'repeat(auto-fill,minmax(190px,1fr))' } });
        opts.forEach(([v, t, s, ic]) => box.appendChild(h('button', { type: 'button', class: 'choice compact', 'aria-pressed': String(draft[key] === v), onclick: e => { draft[key] = v; PP.$$('.choice', box).forEach(x => x.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); } },
          ic ? h('span', { class: 'ch-art', style: { width: '38px', height: '38px' } }, icon(ic)) : null, h('strong', null, t), s ? h('small', null, s) : null)));
        return h('div', { class: 'stack-sm' }, h('h3', { style: { fontSize: '17px' } }, title), box);
      };
      // Preguntas propias del sector (js/sectores/<id>.js). Las respuestas quedan en la empresa: por ejemplo, lo que
      // compra aparece como búsqueda rápida de proveedores en Inicio y en Proveedores.
      const sq = qd => {
        const val = draft.respuestas[qd.id];
        const title = h('h3', { style: { fontSize: '17px' } }, qd.texto);
        if (qd.tipo === 'texto') return h('div', { class: 'stack-sm' }, title, h('input', { class: 'input', value: (Array.isArray(val) ? val.join(', ') : val) || '', placeholder: 'Escribe aquí', oninput: e => { draft.respuestas[qd.id] = qd.id === 'compras' ? e.target.value.split(',').map(x => x.trim()).filter(Boolean) : e.target.value; } }));
        if (qd.tipo === 'departamento') return h('div', { class: 'stack-sm' }, title, h('select', { class: 'input', onchange: e => (draft.respuestas[qd.id] = e.target.value) }, h('option', { value: '' }, 'Selecciona…'), PP.web.DEPTS.map(d => h('option', { value: d, selected: d === val }, d))));
        const multi = qd.tipo === 'varias';
        const box = h('div', { class: 'chips' });
        qd.opciones.forEach(o => box.append(h('button', { type: 'button', class: 'chip', 'aria-pressed': String(multi ? (val || []).includes(o) : val === o), onclick: e => {
          if (multi) { const cur = draft.respuestas[qd.id] || []; draft.respuestas[qd.id] = cur.includes(o) ? cur.filter(x => x !== o) : [...cur, o]; e.currentTarget.setAttribute('aria-pressed', String(!cur.includes(o))); }
          else { draft.respuestas[qd.id] = o; PP.$$('.chip', box).forEach(x => x.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); } } }, o)));
        return h('div', { class: 'stack-sm' }, title, multi ? h('small', { class: 'muted' }, 'Puedes elegir varias.') : null, box);
      };
      b.append(h('span', { class: 'eyebrow' }, pos()), h('h1', null, 'Unos detalles más'),
        h('p', { class: 'lead' }, 'Así preparamos las calculadoras, los proveedores y los indicadores con lo que tiene sentido para ' + (draft.name || 'tu empresa') + '.'),
        h('div', { class: 'stack', style: { gap: '26px' } },
          ...sectorQs().map(sq),
          draft.needs.includes('envios') ? q('¿Cómo envías normalmente?', 'shipping', [['paquetes', 'Paquetes pequeños', 'Menos de 30 kg', 'box'], ['carga', 'Carga mediana', '30 kg a 3 t', 'layers'], ['camion', 'Camión completo', 'Más de 3 t', 'truck'], ['mixto', 'De todo un poco', '', 'swap']]) : null,
          draft.needs.includes('dolar') ? q('¿Qué tanto dependes del dólar?', 'usd', [['poco', 'Poco', 'Compras ocasionales'], ['aveces', 'Moderado', 'Algunos insumos importados'], ['mucho', 'Mucho', 'Importo o exporto con frecuencia']]) : null));
      return {};
    }

    function stepBrand(b) {
      const sw = h('div', { class: 'swatches' });
      const k0 = PP.theme.colors(draft);
      const custom = h('input', { type: 'color', value: k0.brand, 'aria-label': 'Color principal personalizado', oninput: e => { draft.brand = e.target.value; mark(); preview(); updatePv(); } });
      const custom2 = h('input', { type: 'color', value: k0.accent, 'aria-label': 'Color de acento', oninput: e => { draft.accent = e.target.value; preview(); updatePv(); } });
      const mark = () => PP.$$('.swatch', sw).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.c === (PP.theme.colors(draft).custom ? draft.brand : 'sector'))));
      if (draft.sector) sw.appendChild(h('button', { type: 'button', class: 'swatch', 'data-c': 'sector', title: 'Colores de tu sector', 'aria-label': 'Colores de tu sector', style: { background: `linear-gradient(135deg, ${PP.tema.temaSector(draft.sector).color} 62%, ${PP.tema.temaSector(draft.sector).acento} 62%)` }, onclick: () => { draft.brand = ''; draft.accent = ''; const k = PP.theme.colors(draft); custom.value = k.brand; custom2.value = k.accent; mark(); preview(); updatePv(); } }));
      PP.theme.presets.forEach(p => sw.appendChild(h('button', { type: 'button', class: 'swatch', 'data-c': p.brand, title: p.name, 'aria-label': 'Tema ' + p.name, style: { background: `linear-gradient(135deg, ${p.brand} 62%, ${p.accent} 62%)` }, onclick: () => { draft.brand = p.brand; draft.accent = p.accent; custom.value = p.brand; custom2.value = p.accent; mark(); preview(); updatePv(); } })));
      mark();
      const err = h('p', { class: 'small', style: { color: 'var(--bad)' }, role: 'alert' });
      const fileIn = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: e => load(e.target.files[0]) });
      const dz = h('div', { class: 'dropzone', tabindex: 0, role: 'button', 'aria-label': 'Subir logo', onclick: () => fileIn.click(), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') fileIn.click(); } });
      const drawDz = () => { PP.clear(dz); dz.append(draft.logo ? h('img', { src: draft.logo, alt: 'Logo' }) : icon('upload', 'lg'), h('span', null, draft.logo ? 'Cambiar logo' : 'Arrastra tu logo o haz clic'), h('small', null, 'PNG, JPG o SVG · se ajusta automáticamente')); };
      drawDz();
      ['dragover', 'dragenter'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('over'); }));
      ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, () => dz.classList.remove('over')));
      dz.addEventListener('drop', e => { e.preventDefault(); load(e.dataTransfer.files[0]); });
      async function load(f) { try { draft.logo = await PP.readImage(f); err.textContent = ''; drawDz(); updatePv(); } catch (ex) { err.textContent = ex.message; } }
      const pv = h('div', { class: 'preview-app', 'aria-hidden': 'true' });
      function updatePv() {
        PP.clear(pv);
        pv.append(
          h('div', { class: 'pv-side' }, h('div', { class: 'row', style: { gap: '6px', marginBottom: '8px' } }, h('span', { class: 'logo', style: { width: '26px', height: '26px', fontSize: '11px', borderRadius: '8px' } }, draft.logo ? h('img', { src: draft.logo, alt: '' }) : PP.initials(draft.name)), h('b', { style: { fontSize: '11px' } }, (draft.name || 'Empresa').slice(0, 14))), h('i', { class: 'on' }), h('i'), h('i'), h('i'), h('i')),
          h('div', { class: 'pv-main' },
            h('div', { class: 'welcome', style: { margin: 0, padding: '18px', gridTemplateColumns: '1fr', borderRadius: '16px' } }, h('b', { style: { fontFamily: 'var(--display)', fontSize: '20px' } }, 'Hola, ' + (draft.name || 'tu empresa')), h('small', { style: { opacity: .85 } }, draft.slogan || 'Tu centro de decisiones')),
            h('div', { class: 'grid g3', style: { gap: '8px' } }, [0, 1, 2].map(i => h('div', { class: 'card', style: { padding: '10px' } }, h('span', { class: 'bubble', style: { width: '24px', height: '24px', borderRadius: '8px' } }), h('div', { style: { height: '8px', width: '70%', background: 'var(--surface-3)', borderRadius: '4px', marginTop: '8px' } }), h('b', { class: 'num', style: { fontSize: '16px' } }, ['$4.1 M', '38 %', '12 d'][i])))),
            h('div', { class: 'row' }, h('span', { class: 'btn primary sm' }, 'Acción principal'), h('span', { class: 'btn soft sm' }, 'Secundaria'))));
      }
      updatePv();
      const scene = h('div');
      const drawScene = () => { PP.clear(scene); scene.append(PP.tema.portada({ ...draft, paisaje: draft.paisaje || undefined }, 'sx-portada sx-portada-sm'), h('div', { class: 'sx-strip', style: { backgroundImage: PP.tema.fondo(PP.tema.of({ ...draft, paisaje: draft.paisaje || undefined }).paisaje) } })); };
      drawScene();
      const paisajes = PP.tema.picker(PP.tema.of(draft).paisaje, id => { draft.paisaje = id; drawScene(); });
      b.append(h('span', { class: 'eyebrow' }, pos()), h('h1', null, 'Hazla tuya'),
        h('p', { class: 'lead' }, 'Ya preparamos los colores y el paisaje de tu sector. Cámbialos si quieres: tu logo y tus colores aparecen en toda la aplicación, en los reportes de Word y en los encabezados de Excel.'),
        h('div', { class: 'grid g2', style: { alignItems: 'start' } },
          h('div', { class: 'stack', style: { gap: '22px' } },
            h('div', { class: 'stack-sm' }, h('h3', { style: { fontSize: '16px' } }, 'Logo'), dz, fileIn, draft.logo ? h('button', { class: 'linkbtn', type: 'button', onclick: () => { draft.logo = null; drawDz(); updatePv(); } }, 'Quitar logo') : null, err),
            h('div', { class: 'stack-sm' }, h('h3', { style: { fontSize: '16px' } }, 'Paleta'), h('small', { class: 'muted' }, 'La primera es la de tu sector.'), sw),
            h('div', { class: 'stack-sm' }, h('h3', { style: { fontSize: '16px' } }, 'Paisaje de tu tarjeta de sector'), paisajes),
            h('div', { class: 'row' }, h('label', { class: 'row small' }, custom, 'Color principal'), h('label', { class: 'row small' }, custom2, 'Color de acento'))),
          h('div', { class: 'stack-sm' }, h('h3', { style: { fontSize: '16px' } }, 'Vista previa'), scene, pv)));
      return {};
    }

    function stepSummary(b) {
      const mods = new Set(['dashboard', 'reportes', 'ajustes']);
      draft.needs.forEach(n => PP.NEEDS.find(x => x.id === n).modules.forEach(m => mods.add(m)));
      if (!draft.modules || !existing) draft.modules = [...mods];
      const list = h('div', { class: 'choices' });
      PP.modules.filter(m => !m.always).forEach(m => list.appendChild(h('button', { type: 'button', class: 'choice compact', 'aria-pressed': String(draft.modules.includes(m.id)), onclick: e => {
        const on = draft.modules.includes(m.id); draft.modules = on ? draft.modules.filter(x => x !== m.id) : [...draft.modules, m.id]; e.currentTarget.setAttribute('aria-pressed', String(!on)); } },
        h('span', { class: 'ch-art', style: { width: '38px', height: '38px' } }, icon(m.icon)), h('strong', null, m.title), h('small', null, m.desc))));
      b.append(h('span', { class: 'eyebrow' }, pos()), h('h1', { html: 'Listo. Este es el panorama de <em>' + PP.esc(draft.name) + '</em>' }),
        h('p', { class: 'lead' }, 'Activamos estos módulos según tus respuestas. Puedes encender o apagar cualquiera ahora o más tarde en Ajustes.'),
        list);
      return {};
    }

    function finish() {
      const info = { name: draft.name, nit: draft.nit, slogan: draft.slogan, sector: draft.sector, size: draft.size, city: draft.city, needs: draft.needs, shipping: draft.shipping, usd: draft.usd, tone: draft.tone, brand: draft.brand, accent: draft.accent, logo: draft.logo, modules: draft.modules, paisaje: draft.paisaje || '', respuestas: draft.respuestas || {} };
      if (existing) { PP.company.save(info); PP.toast('Configuración actualizada'); }
      else {
        PP.company.create(info);
        PP.toast('¡' + draft.name + ' está lista!');
      }
      location.hash = '#/dashboard';
      PP.boot();
    }
    draw();
  }

  PP.onboarding = { auth, wizard, start };
})();
