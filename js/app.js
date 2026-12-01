/* Panorama · arranque, navegación por 5 áreas (barra superior en computador, inferior en celular) y buscador. */
(function () {
  'use strict';
  const { h, icon, fmt } = PP;

  const AREAS = [
    { id: 'inicio', label: 'Inicio', icon: 'home', color: 'var(--brand)', mods: ['dashboard'] },
    { id: 'enviar', label: 'Enviar', icon: 'truck', color: 'var(--a-enviar)', mods: ['envios'] },
    { id: 'comprar', label: 'Comprar', icon: 'box', color: 'var(--a-comprar)', mods: ['proveedores', 'inventario'] },
    { id: 'dinero', label: 'Dinero', icon: 'wallet', color: 'var(--a-dinero)', mods: ['finanzas', 'divisas'] },
    { id: 'decidir', label: 'Decidir', icon: 'compass', color: 'var(--a-decidir)', mods: ['escenarios', 'riesgos', 'decisiones', 'entorno'] },
    { id: 'empresa', label: 'Empresa', icon: 'settings', color: 'var(--a-empresa)', mods: ['reportes', 'ajustes'], hidden: true }
  ];
  PP.AREAS = AREAS;
  let shell = null, currentId = null, installEvent = null;

  PP.intent = null; // acción pendiente para el módulo destino (p. ej. 'new')
  PP.goWith = (id, intent) => { PP.intent = intent; PP.go(id); };

  function boot() {
    PP.theme.mode();
    if (!PP.state.user && !PP.auth.restore()) return PP.onboarding.auth();
    if (!PP.state.company) {
      const list = PP.company.list();
      if (list.length) PP.company.open(list[0].id); else return PP.onboarding.wizard();
    }
    buildShell();
    render();
  }
  PP.boot = boot;

  function navAlerts() {
    const d = PP.db(); if (!d) return {};
    const low = d.products.filter(p => Number.isFinite(p.minStock) && p.stock <= p.minStock).length;
    const crit = d.risks.filter(r => r.status !== 'cerrado' && r.prob * r.impact >= 15).length;
    const due = d.decisions.filter(x => x.status !== 'cerrada' && x.review && x.review <= PP.today()).length;
    return { inventario: low, riesgos: crit, decisiones: due };
  }
  const modsOf = area => area.mods.map(id => PP.enabled().find(m => m.id === id)).filter(Boolean);

  function toggleMode() { PP.theme.mode(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); boot(); }
  function install() {
    if (installEvent) { installEvent.prompt(); installEvent = null; return; }
    PP.modal({ title: 'Instalar en el celular', body: h('div', { class: 'stack' },
      h('p', null, 'Abre la app desde una dirección web (ver el archivo README) y luego:'),
      h('div', { class: 'callout' }, icon('phone'), h('span', null, h('strong', null, 'Android (Chrome): '), 'menú ⋮ → «Instalar app» o «Agregar a pantalla principal».')),
      h('div', { class: 'callout' }, icon('phone'), h('span', null, h('strong', null, 'iPhone (Safari): '), 'botón Compartir → «Agregar a inicio».'))), actions: [{ label: 'Entendido', kind: 'primary' }] });
  }

  function buildShell() {
    const root = PP.clear(PP.$('#root'));
    const c = PP.co(), u = PP.state.user;
    const areasNav = h('nav', { class: 'areas', 'aria-label': 'Secciones' });
    const bottom = h('nav', { class: 'bottomnav', 'aria-label': 'Secciones' });
    const subnav = h('nav', { class: 'subnav', 'aria-label': 'Dentro de esta sección' });
    const page = h('div', { id: 'page' });
    const trm = h('button', { class: 'trm-card', type: 'button', onclick: () => PP.enabled().some(m => m.id === 'divisas') && PP.go('divisas') });
    const menuWrap = h('div', { class: 'menu-wrap' });
    let menu = null;
    const closeMenu = () => { if (menu) { menu.remove(); menu = null; avatar.setAttribute('aria-expanded', 'false'); } };
    const item = (ic, label, fn) => h('button', { type: 'button', onclick: () => { closeMenu(); fn(); } }, icon(ic, 'sm'), label);
    const dark = () => document.documentElement.dataset.theme === 'dark';
    const avatar = h('button', { class: 'avatar', type: 'button', 'aria-label': 'Mi cuenta y empresa', 'aria-expanded': 'false', onclick: e => {
      e.stopPropagation(); if (menu) return closeMenu();
      menu = h('div', { class: 'menu', onclick: ev => ev.stopPropagation() },
        h('header', null, h('strong', null, u.name), h('small', null, c.name)),
        item('file', 'Reportes y exportar', () => PP.go('reportes')),
        item('settings', 'Ajustes de mi empresa', () => PP.go('ajustes')),
        PP.company.list().filter(x => x.id !== c.id).map(x => item('building', 'Cambiar a ' + x.name, () => { PP.company.open(x.id); location.hash = '#/dashboard'; boot(); })),
        item(dark() ? 'sun' : 'moon', dark() ? 'Modo claro' : 'Modo oscuro', toggleMode),
        item('phone', 'Instalar en el celular', install),
        item('logout', 'Cerrar sesión', () => PP.auth.logout()));
      menuWrap.append(menu); avatar.setAttribute('aria-expanded', 'true');
    } }, PP.initials(u.name));
    menuWrap.append(avatar);
    shell = { areasNav, bottom, subnav, page, closeMenu };

    shell.drawNav = () => {
      const alerts = navAlerts();
      const cur = AREAS.find(a => a.mods.includes(currentId)) || AREAS[0];
      [areasNav, bottom].forEach((nav, k) => {
        PP.clear(nav);
        AREAS.filter(a => !a.hidden).forEach(a => {
          const mods = modsOf(a); if (!mods.length) return;
          const n = PP.sum(mods, m => alerts[m.id] || 0);
          nav.append(h('a', { href: '#/' + mods[0].id, class: k ? '' : 'area-link', 'aria-current': a === cur ? 'page' : null, style: '--area-c:' + a.color },
            icon(a.icon), a.label, n ? h('span', { class: 'count', 'aria-label': n + ' pendientes' }, n) : null));
        });
      });
      PP.clear(subnav);
      const mods = modsOf(cur);
      subnav.hidden = mods.length < 2;
      mods.forEach(m => subnav.append(h('a', { href: '#/' + m.id, 'aria-current': m.id === currentId ? 'page' : null }, icon(m.icon, 'sm'), m.title, alerts[m.id] ? h('span', { class: 'badge' }, alerts[m.id]) : null)));
      document.documentElement.style.setProperty('--area', cur.color);
      const active = subnav.querySelector('[aria-current]'); if (active && subnav.scrollWidth > subnav.clientWidth) subnav.scrollLeft = active.offsetLeft - 20;
    };
    const trmSource = h('div');
    shell.drawTrm = () => {
      trmSource.replaceChildren(PP.live.citation(PP.live.trm()));
      const p = PP.live.trm().points; PP.clear(trm);
      trm.hidden = !p.length;
      if (!p.length) return;
      const last = p[p.length - 1], prev = p[p.length - 2];
      trm.append(h('small', null, 'TRM · ' + fmt.dateShort(last.date)), h('b', { class: 'num' }, fmt.cop(last.value)), prev ? PP.delta(((last.value - prev.value) / prev.value) * 100, ' %', true) : null);
    };
    shell.drawTrm();

    const brand = () => h('a', { class: 'brandcard', href: '#/dashboard' }, PP.logoEl(c), h('div', null, h('strong', null, c.name), h('small', null, c.slogan || PP.SECTORS.find(s => s[0] === c.sector)?.[1] || 'Panorama')));
    const modeBtn = h('button', { class: 'btn icon ghost hide-s', type: 'button', 'aria-label': 'Cambiar modo claro u oscuro', title: 'Modo claro u oscuro', onclick: toggleMode }, icon(dark() ? 'sun' : 'moon'));
    root.append(h('div', { class: 'shell' },
      h('aside', { class: 'side' }, brand(), areasNav, h('div', { class: 'side-foot' }, trm, trmSource, h('p', { class: 'motto' }, h('strong', null, 'Información que orienta.'), 'Decisiones que puedes revisar.'))),
      h('div', { class: 'content' },
        h('header', { class: 'topbar no-print' }, brand(),
          h('button', { class: 'search', type: 'button', onclick: palette, 'aria-label': 'Buscar o hacer algo (Ctrl K)' }, icon('search', 'sm'), h('span', null, 'Buscar o hacer algo…'), h('kbd', null, 'Ctrl K')),
          h('div', { class: 'top-tools' }, modeBtn, menuWrap)),
        h('main', { class: 'main', id: 'main' }, subnav, page))),
      bottom);
  }

  /* Aviso permanente: con datos de ejemplo, ingresos, productos y proveedores son inventados. */
  function demoBanner() {
    return h('div', { class: 'demo-banner no-print', role: 'note' },
      h('span', { class: 'demo-banner-art', 'aria-hidden': 'true', html: window.PPScene ? PPScene.character('asesor', 'tranquilo') : '' }),
      h('div', null, h('strong', null, 'Estás viendo datos de ejemplo'),
        h('p', null, 'Los ingresos, gastos, productos y proveedores de esta empresa son inventados para que pruebes la app. Ninguna cifra de ejemplo es real; las que vienen de internet (dólar, clima, proveedores buscados) sí lo son y muestran su fuente.')),
      h('div', { class: 'demo-banner-act' },
        h('button', { class: 'btn sm primary', type: 'button', onclick: async () => {
          if (await PP.confirm('¿Borrar todos los datos de ejemplo y empezar con los tuyos?', { danger: true, ok: 'Borrar ejemplos' })) { PP.demo.clear(); PP.toast('Datos de ejemplo eliminados'); PP.boot(); }
        } }, 'Borrar ejemplos'),
        h('button', { class: 'btn sm ghost', type: 'button', onclick: e => { sessionStorage.setItem('pp:demoBannerHidden:' + PP.co().id, '1'); e.currentTarget.closest('.demo-banner').remove(); } }, 'Entendido')));
  }

  function render() {
    if (!shell || !PP.co()) return;
    const id = (location.hash.match(/^#\/([\w-]+)/) || [])[1] || 'dashboard';
    const mods = PP.enabled();
    const mod = mods.find(m => m.id === id) || mods.find(m => m.id === 'dashboard');
    const changed = currentId !== mod.id;
    currentId = mod.id;
    shell.closeMenu();
    shell.drawNav();
    const page = PP.clear(shell.page);
    const el = h('div', { class: 'page' });
    if (!changed) el.style.animation = 'none';
    page.appendChild(el);
    if (PP.db().demo && !sessionStorage.getItem('pp:demoBannerHidden:' + PP.co().id)) page.insertBefore(demoBanner(), el);
    try { mod.render(el); } catch (e) { console.error(e); el.appendChild(h('div', { class: 'callout bad' }, icon('alert'), h('span', null, 'Algo falló al mostrar esta sección: ' + e.message))); }
    PP.intent = null;
    if (changed) window.scrollTo({ top: 0 });
  }
  PP.render = render;

  /* ---------- Buscador de acciones ---------- */
  function palette() {
    const actions = [
      { mod: 'envios', label: 'Cotizar un envío', hint: 'Acción', icon: 'truck', run: () => PP.go('envios') },
      { mod: 'proveedores', label: 'Buscar proveedores en internet', hint: 'Acción', icon: 'search', run: () => PP.goWith('proveedores', 'search') },
      { mod: 'divisas', label: 'Simular una importación', hint: 'Acción', icon: 'dollar', run: () => PP.goWith('divisas', 'import') },
      { mod: 'inventario', label: 'Nuevo producto', hint: 'Acción', icon: 'box', run: () => PP.goWith('inventario', 'new') },
      { mod: 'finanzas', label: 'Registrar ingreso o gasto', hint: 'Acción', icon: 'wallet', run: () => PP.goWith('finanzas', 'new') },
      { mod: 'riesgos', label: 'Registrar un riesgo', hint: 'Acción', icon: 'shield', run: () => PP.goWith('riesgos', 'new') },
      { mod: 'decisiones', label: 'Registrar una decisión', hint: 'Acción', icon: 'notebook', run: () => PP.goWith('decisiones', 'new') },
      { mod: 'escenarios', label: 'Comparar opciones (matriz)', hint: 'Acción', icon: 'target', run: () => PP.goWith('escenarios', 'matrix') },
      ...PP.enabled().map(m => ({ label: m.title, hint: 'Ir a', icon: m.icon, run: () => PP.go(m.id) })),
      { label: 'Exportar todo a Excel', hint: 'Acción', icon: 'sheet', run: () => PP.reports && PP.reports.excelAll() },
      { label: 'Cambiar modo claro u oscuro', hint: 'Preferencia', icon: 'moon', run: toggleMode },
      { label: 'Editar logo y colores', hint: 'Ajustes', icon: 'palette', run: () => PP.goWith('ajustes', 'brand') }
    ].filter(a => !a.mod || PP.enabled().some(m => m.id === a.mod));
    let sel = 0;
    const list = h('div', { class: 'cmd-list', role: 'listbox' });
    const input = h('input', { type: 'search', placeholder: 'Buscar', 'aria-label': 'Buscar acción' });
    const draw = () => {
      const q = PP.web.norm(input.value);
      const items = actions.filter(a => PP.web.norm(a.label).includes(q));
      sel = Math.min(sel, Math.max(0, items.length - 1));
      PP.clear(list);
      items.forEach((a, i) => list.appendChild(h('button', { class: 'cmd-item', type: 'button', role: 'option', 'aria-selected': String(i === sel), onclick: () => { m.close(); a.run(); } }, icon(a.icon), a.label, h('small', null, a.hint))));
      if (!items.length) list.appendChild(h('p', { class: 'muted small', style: { padding: '14px' } }, 'Sin resultados.'));
      return items;
    };
    const m = PP.modal({ title: 'Ir a…', body: h('div', null, input, list) });
    m.el.classList.add('cmd');
    m.el.querySelector('.modal-head').remove();
    m.el.querySelector('.modal-body').style.padding = '0';
    input.addEventListener('input', () => { sel = 0; draw(); });
    input.addEventListener('keydown', e => {
      const items = draw();
      if (e.key === 'ArrowDown') { sel = Math.min(items.length - 1, sel + 1); draw(); e.preventDefault(); }
      if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); draw(); e.preventDefault(); }
      if (e.key === 'Enter' && items[sel]) { m.close(); items[sel].run(); }
    });
    draw(); input.focus();
  }

  const busy = () => document.activeElement?.matches('input,select,textarea') || document.querySelector('.overlay');
  window.addEventListener('hashchange', render);
  // Solo redibuja si cambia el ancho (en celular, el teclado cambia la altura).
  let rt, lastW = innerWidth;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (shell && innerWidth !== lastW && !busy()) { lastW = innerWidth; render(); } }, 250); });
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && shell) { e.preventDefault(); palette(); }
    if (e.key === 'Escape' && shell) shell.closeMenu();
  });
  document.addEventListener('click', () => shell && shell.closeMenu());
  document.addEventListener('pp:data', () => shell && currentId && shell.drawNav());
  PP.live.on(key => {
    if (!shell) return;
    if (key === 'trm') shell.drawTrm();
    const mod = PP.modules.find(m => m.id === currentId);
    if (mod && mod.live && mod.live.includes(key.split('-')[0]) && !busy()) render();
  });
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; });
  // Instalación como app: solo funciona cuando se abre desde una dirección web.
  if (/^https?:$/.test(location.protocol)) {
    document.head.append(h('link', { rel: 'manifest', href: 'manifest.webmanifest' }));
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  document.addEventListener('DOMContentLoaded', () => {
    if (PP.verify) return boot();
    const script = h('script', { src: 'js/verify.js', onload: boot, onerror: () => {
      boot();
      PP.toast('Validación de proveedores no disponible. Conéctate y vuelve a cargar.', 'bad');
    } });
    document.head.append(script);
  });
})();
