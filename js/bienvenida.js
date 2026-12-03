/* Panorama · bienvenida (crear empresa) en 5 pasos con vista previa viva del Inicio.
   Estado: un borrador que se guarda en cada paso (localStorage; en la nube se sube al crear la empresa)
   para poder retomar si la persona cierra a la mitad.
   Por ahora está terminado el PASO 2 (Sector) para revisión; los demás pasos se arman después de la aprobación. */
(function () {
  'use strict';
  const { h } = PP;
  const KEY = 'pp:bienvenida';
  const PASOS = ['Tu empresa', 'Sector', 'Qué haces', 'Cómo decides', 'Listo'];
  const draft = () => PP.LS.get(KEY, null) || { paso: 1, nombre: '', ciudad: 'bogota', tamano: '', sector: '', sector2: '', otroSector: '', respuestas: {}, prioridad: 'equilibrado', dolares: 'aveces', rutas: [] };
  const save = d => PP.LS.set(KEY, d);
  const ilus = id => PP.ILUSTRACIONES[id] || '';
  const monograma = nombre => (String(nombre || '?').trim()[0] || '?').toUpperCase();

  /* Camino dibujado con 5 paradas y un camioncito que avanza. */
  function progreso(paso) {
    const xs = [20, 140, 260, 380, 500];
    const path = 'M20 30 C60 10 100 46 140 30 S220 12 260 30 S340 48 380 30 S460 14 500 30';
    const truckX = xs[paso - 1] - 22;
    return h('div', { class: 'wb-prog', role: 'img', 'aria-label': `Paso ${paso} de 5: ${PASOS[paso - 1]}` },
      h('div', { class: 'wb-road', html: `<svg viewBox="0 0 520 60" preserveAspectRatio="none"><path d="${path}" fill="none" stroke="#D9D2C0" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>
        <path d="${path}" fill="none" stroke="#2C5B72" stroke-width="3" stroke-linecap="round" pathLength="100" stroke-dasharray="${(paso - 1) * 25} 100"/>
        ${xs.map((x, i) => `<circle cx="${x}" cy="30" r="${i < paso ? 7 : 6}" fill="${i < paso ? '#2C5B72' : '#F6F2E9'}" stroke="#2C5B72" stroke-width="2.4"/>`).join('')}</svg>` }),
      h('span', { class: 'wb-truck', style: { left: `calc(${(truckX / 520) * 100}% )` }, html: ilus('progreso-camion') }),
      h('span', { class: 'wb-step' }, `Paso ${paso} de 5 · ${PASOS[paso - 1]}`));
  }

  /* Vista previa del Inicio de ESTA empresa (datos de ejemplo marcados). */
  function vistaPrevia(d) {
    const cfg = d.sector ? PP.sectorCfg(d.sector) : null;
    const city = PP.geo.byId(d.ciudad);
    const panel = cfg ? cfg.panelHoy : ['trm', 'clima_zona', 'festivos'];
    const esc = cfg ? cfg.escenarios.map(e => PP.ESCENARIOS_SECTOR[e]?.[1]).filter(Boolean) : [];
    return h('aside', { class: 'wb-preview', style: { backgroundImage: PP.fondoEntorno(d) }, 'aria-label': 'Así va tu Inicio' },
      h('div', { class: 'wb-preview-art', html: cfg ? ilus(cfg.ilustracion) : '<img src="assets/ilustracion-panorama.png" alt="">' }),
      h('div', { class: 'wb-preview-card' },
        h('div', { class: 'wb-pv-head' }, h('span', { class: 'wb-mono' }, monograma(d.nombre)),
          h('div', null, h('strong', null, d.nombre || 'Tu empresa'), h('small', null, [cfg ? (d.sector === 'otro' && d.otroSector ? d.otroSector : cfg.nombre) : 'Elige tu sector', city?.name].filter(Boolean).join(' · ')))),
        h('p', { class: 'wb-pv-label' }, 'Hoy en Colombia ', h('span', { class: 'wb-tag' }, 'Ejemplo')),
        h('ul', { class: 'wb-pv-list' }, panel.map(k => h('li', null, h('span', null, PP.PANEL_HOY[k] + (k === 'clima_zona' && city ? ' · ' + city.name : '')), h('span', { class: 'wb-pv-dash' }, '—')))),
        esc.length ? h('p', { class: 'wb-pv-label' }, 'Escenarios para ti') : null,
        esc.length ? h('ul', { class: 'wb-pv-esc' }, esc.map(t => h('li', null, t))) : null));
  }

  /* PASO 2 · Sector: principales grandes con ilustración, el resto más pequeño, «Otro» como texto. */
  function pasoSector(body, d, redraw, persist = save) {
    const all = Object.values(PP.SECTOR_CFG);
    const grandes = all.filter(s => s.tamano === 'grande'), normales = all.filter(s => s.tamano === 'normal');
    const elegir = id => { d.sector = id; if (d.sector2 === id) d.sector2 = ''; persist(d); redraw(); };
    const bloque = (s, cls) => h('button', { type: 'button', class: 'wb-sector ' + cls, 'aria-pressed': String(d.sector === s.id), onclick: () => elegir(s.id) },
      h('span', { class: 'wb-sector-art', html: ilus(s.ilustracion) }),
      h('span', { class: 'wb-sector-txt' }, h('strong', null, s.nombre), h('small', null, s.descripcion)));
    const otro = PP.SECTOR_CFG.otro;
    body.append(
      h('h1', { class: 'wb-q' }, '¿A qué se dedica ' + (d.nombre || 'tu empresa') + '?'),
      h('p', { class: 'wb-lead' }, 'Con esto elegimos tus datos de Colombia, tus escenarios y la empresa de ejemplo.'),
      h('div', { class: 'wb-sectores-grandes' }, grandes.map(s => bloque(s, 'big'))),
      h('div', { class: 'wb-sectores' }, normales.map(s => bloque(s, 'small'))),
      h('div', { class: 'wb-otro' + (d.sector === 'otro' ? ' on' : '') },
        h('button', { type: 'button', class: 'wb-link', 'aria-pressed': String(d.sector === 'otro'), onclick: () => elegir('otro') }, 'Mi actividad es otra'),
        d.sector === 'otro' ? h('label', { class: 'wb-field' }, h('span', null, '¿Cuál es tu actividad?'),
          h('input', { value: d.otroSector, placeholder: 'Ej.: floristería, lavandería, imprenta', oninput: e => { d.otroSector = e.target.value; persist(d); PP.$('.wb-pv-head small')?.replaceChildren((d.otroSector || otro.nombre) + (PP.geo.byId(d.ciudad) ? ' · ' + PP.geo.byId(d.ciudad).name : '')); } })) : null),
      d.sector ? h('div', { class: 'wb-second' },
        h('p', null, '¿Tienes otra actividad? ', h('span', { class: 'wb-muted' }, '(opcional)')),
        h('div', { class: 'wb-chips' }, [...grandes, ...normales].filter(s => s.id !== d.sector).map(s => h('button', { type: 'button', class: 'wb-chip', 'aria-pressed': String(d.sector2 === s.id),
          onclick: () => { d.sector2 = d.sector2 === s.id ? '' : s.id; persist(d); redraw(); } }, s.nombre)))) : null);
    return { valido: () => (d.sector ? '' : 'Elige a qué se dedica tu empresa para seguir.') };
  }

  function abrir(paso) {
    const d = draft();
    if (paso) d.paso = paso;
    const root = PP.clear(PP.$('#root'));
    const shell = h('div', { class: 'wb' });
    root.append(shell);
    let pvOpen = false;
    function draw() {
      PP.clear(shell);
      const body = h('section', { class: 'wb-body' });
      const res = d.paso === 2 ? pasoSector(body, d, draw) : (body.append(h('h1', { class: 'wb-q' }, PASOS[d.paso - 1]), h('p', { class: 'wb-lead' }, 'Este paso se arma después de tu aprobación del paso 2.')), { valido: () => '' });
      const err = h('p', { class: 'wb-error', role: 'alert' });
      const strip = h('button', { type: 'button', class: 'wb-strip', 'aria-expanded': String(pvOpen), onclick: () => { pvOpen = !pvOpen; draw(); } },
        h('span', { class: 'wb-mono sm' }, monograma(d.nombre)), h('span', null, 'Así va tu Inicio'), h('span', { class: 'wb-strip-arrow' }, pvOpen ? '▴' : '▾'));
      shell.append(
        h('header', { class: 'wb-top' },
          h('div', { class: 'wb-brand' }, h('span', { class: 'wb-mono' }, monograma(d.nombre)), h('strong', null, d.nombre || 'Tu empresa')),
          progreso(d.paso),
          h('button', { type: 'button', class: 'wb-link', onclick: () => { save(d); PP.toast('Guardado. Puedes seguir cuando quieras.'); } }, 'Guardar y salir')),
        h('div', { class: 'wb-mobile-preview' + (pvOpen ? ' open' : '') }, strip, pvOpen ? vistaPrevia(d) : null),
        h('main', { class: 'wb-main' },
          h('div', { class: 'wb-col' }, body, err,
            h('footer', { class: 'wb-foot' },
              d.paso > 1 ? h('button', { type: 'button', class: 'wb-link', onclick: () => { d.paso--; save(d); draw(); } }, 'Atrás') : h('span'),
              h('button', { type: 'button', class: 'wb-primary', onclick: () => { const m = res.valido(); if (m) { err.textContent = m; return; } d.paso = Math.min(5, d.paso + 1); save(d); draw(); } }, d.paso === 5 ? 'Entrar a Panorama' : 'Continuar'))),
          h('div', { class: 'wb-side' }, vistaPrevia(d))));
    }
    draw();
  }

  PP.bienvenida = { abrir, draft, save, pasoSector, vistaPrevia };
})();
