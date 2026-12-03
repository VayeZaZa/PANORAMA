/* Panorama · arranque, navegación por 5 áreas (barra superior en computador, inferior en celular) y buscador. */
(function () {
  'use strict';
  const { h, icon, fmt } = PP;

  const AREAS = [
    { id: 'inicio', label: 'Inicio', icon: 'home', color: 'var(--brand)', mods: ['dashboard'] },
    { id: 'enviar', label: 'Envíos', icon: 'truck', color: 'var(--a-enviar)', mods: ['envios'] },
    { id: 'comprar', label: 'Comprar', icon: 'box', color: 'var(--a-comprar)', mods: ['proveedores', 'inventario'] },
    { id: 'dinero', label: 'Dinero', icon: 'wallet', color: 'var(--a-dinero)', mods: ['finanzas', 'divisas'] },
    { id: 'decidir', label: 'Decidir', icon: 'compass', color: 'var(--a-decidir)', mods: ['escenarios', 'riesgos', 'decisiones', 'entorno'] },
    { id: 'equipo', label: 'Chat y equipo', icon: 'users', color: 'var(--brand)', mods: ['chat', 'equipo'] },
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
      if (list.length) PP.company.open(list[0].id); else return PP.onboarding.start();
    }
    buildShell();
    render();
    autoUpload();
  }
  PP.boot = boot;

  /* Con cuenta en línea, las empresas creadas antes sin cuenta se suben solas a la nube: así el chat (canal General),
     el código de invitación y los mensajes directos quedan listos sin tener que tocar nada. */
  let uploading = false;
  const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  function autoUpload() {
    const u = PP.state.user;
    if (uploading || !u?.cloud || !PP.cloud?.enabled() || !PP.cloud.uploadLocal || !(u.companies || []).some(id => !UUID.test(id))) return;
    uploading = true;
    PP.cloud.uploadLocal()
      .then(ids => { if (ids?.length) { PP.toast(ids.length === 1 ? 'Tu empresa ya está en la nube: chat e invitaciones listos' : 'Tus empresas ya están en la nube: chat e invitaciones listos'); boot(); } })
      .catch(() => { /* sin conexión: se intenta de nuevo la próxima vez que abra */ })
      .finally(() => { uploading = false; });
  }
  PP.installApp = (...a) => install(...a); // también desde la pantalla de entrada

  function navAlerts() {
    const d = PP.db(); if (!d) return {};
    const low = d.products.filter(p => Number.isFinite(p.minStock) && p.stock <= p.minStock).length;
    const crit = d.risks.filter(r => r.status !== 'cerrado' && r.prob * r.impact >= 15).length;
    const due = d.decisions.filter(x => x.status !== 'cerrada' && x.review && x.review <= PP.today()).length;
    return { inventario: low, riesgos: crit, decisiones: due };
  }
  const modsOf = area => area.mods.map(id => PP.enabled().find(m => m.id === id)).filter(Boolean);

  function toggleMode() { PP.theme.mode(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); boot(); }
  /* Instalar en el celular: dibujo + 3 pasos. El archivo Panorama.apk viene en la misma carpeta que Panorama.exe; se pasa al celular y se instala. */
  const INST_SVG = `<svg viewBox="0 0 520 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <g font-family="inherit" font-size="13">
    <path d="M18 46h70l14 14h138a10 10 0 0 1 10 10v104a10 10 0 0 1-10 10H18A10 10 0 0 1 8 174V56a10 10 0 0 1 10-10z" fill="#f2c45a"/>
    <path d="M8 78h242v96a10 10 0 0 1-10 10H18A10 10 0 0 1 8 174z" fill="#f7d27a"/>
    <text x="22" y="68" font-weight="700" fill="#5a4310">Panorama</text>
    <rect x="24" y="92" width="210" height="34" rx="8" fill="#fff" opacity=".75"/>
    <rect x="34" y="99" width="20" height="20" rx="5" fill="#285c49"/>
    <text x="64" y="114" fill="#333">Panorama.exe</text><text x="168" y="114" fill="#777" font-size="11">Windows</text>
    <rect x="24" y="134" width="210" height="34" rx="8" fill="#fff" stroke="var(--brand,#0f8a65)" stroke-width="3"/>
    <rect x="34" y="141" width="20" height="20" rx="5" fill="#3ddc84"/>
    <circle cx="40" cy="150" r="1.6" fill="#fff"/><circle cx="48" cy="150" r="1.6" fill="#fff"/>
    <text x="64" y="156" font-weight="700" fill="#222">Panorama.apk</text><text x="168" y="156" fill="var(--brand,#0f8a65)" font-size="11" font-weight="700">Android</text>
    <path d="M262 151 C300 151 320 110 360 110" fill="none" stroke="var(--brand,#0f8a65)" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round"/>
    <path d="M352 100l14 10-14 10" fill="none" stroke="var(--brand,#0f8a65)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="318" y="186" text-anchor="middle" fill="#777" font-size="11">USB · WhatsApp · correo</text>
    <rect x="390" y="14" width="104" height="180" rx="18" fill="#2b2f36"/>
    <rect x="398" y="30" width="88" height="148" rx="8" fill="#fff"/>
    <rect x="428" y="20" width="28" height="4" rx="2" fill="#555"/>
    <rect x="420" y="60" width="44" height="44" rx="12" fill="var(--brand,#0f8a65)"/>
    <path d="M442 70c-8 6-10 16-6 24 8-2 14-10 14-24z" fill="#fff"/>
    <text x="442" y="124" text-anchor="middle" font-size="11" font-weight="700" fill="#222">Panorama</text>
    <rect x="410" y="138" width="64" height="24" rx="12" fill="var(--brand,#0f8a65)"/>
    <text x="442" y="154" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">Instalar</text>
  </g></svg>`;
  function install() {
    if (window.Capacitor?.isNativePlatform?.()) return PP.modal({ title: 'Ya tienes Panorama en el celular', body: h('p', null, 'Estás usando la app instalada. Tus datos se sincronizan con la nube cuando entras con tu cuenta.'), actions: [{ label: 'Entendido', kind: 'primary' }] });
    const step = (n, title, text) => h('li', { class: 'inst-step' }, h('b', { class: 'inst-n' }, String(n)), h('div', null, h('strong', null, title), h('p', null, text)));
    PP.modal({ title: 'Instala Panorama en tu celular', wide: true, body: h('div', { class: 'stack' },
      h('div', { class: 'inst-img', role: 'img', 'aria-label': 'La carpeta Panorama tiene el archivo Panorama.apk; se pasa al celular y se toca Instalar', html: INST_SVG }),
      h('p', { class: 'lead', style: { margin: 0 } }, 'Para celulares Android. Toma 1 minuto.'),
      h('ol', { class: 'inst-steps' },
        step(1, 'Busca «Panorama.apk» en la carpeta', 'Está en la misma carpeta donde abriste Panorama.exe (la carpeta «Panorama»).'),
        step(2, 'Pásalo a tu celular', 'Conecta el celular al computador con el cable USB y copia el archivo, o envíatelo a ti mismo por WhatsApp o por correo.'),
        step(3, 'Ábrelo en el celular y toca «Instalar»', 'Si el celular dice que no permite instalar apps de esta fuente, toca «Configuración», activa «Permitir de esta fuente» y vuelve atrás. Luego entra con el mismo correo y contraseña que usas aquí.')),
      h('div', { class: 'callout' }, icon('info'), h('span', null, 'Android puede mostrar un aviso porque la app no viene de Play Store. Es normal: es el instalador de Panorama.')),
      h('p', { class: 'small muted', style: { margin: 0 } }, 'iPhone: por ahora la app es solo para Android (Apple no permite instalar archivos .apk).')),
      actions: [{ label: 'Entendido', kind: 'primary' }] });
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
        h('header', { class: 'menu-me' }, PP.perfil.el(u, 40), h('div', null, h('strong', null, u.name), h('small', null, c.name))),
        item('user', 'Editar mi perfil', () => PP.perfil.open()),
        item('file', 'Reportes y exportar', () => PP.go('reportes')),
        item('settings', 'Ajustes de mi empresa', () => PP.go('ajustes')),
        h('small', { class: 'menu-label' }, 'Mis empresas'),
        PP.company.list().map(x => x.id === c.id
          ? h('button', { type: 'button', class: 'menu-co on', 'aria-current': 'true', onclick: closeMenu }, PP.logoEl(x), x.name, icon('check', 'sm'))
          : h('button', { type: 'button', class: 'menu-co', onclick: () => { closeMenu(); PP.company.open(x.id); location.hash = '#/dashboard'; boot(); } }, PP.logoEl(x), x.name)),
        item('plus', 'Crear otra empresa', () => PP.onboarding.wizard()),
        item('users', 'Unirme con código de invitación', () => PP.onboarding.start('join')),
        item(dark() ? 'sun' : 'moon', dark() ? 'Modo claro' : 'Modo oscuro', toggleMode),
        item('phone', 'Instalar en el celular', install),
        item('logout', 'Cerrar sesión', () => PP.auth.logout()));
      menuWrap.append(menu); avatar.setAttribute('aria-expanded', 'true');
    } }, PP.perfil.el(u, 42));
    if (u.avatar && PP.perfil.art(u.avatar)) avatar.classList.add('has-art');
    menuWrap.append(avatar);
    PP.perfil.sync();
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
    shell.drawTrm = () => {
      const p = PP.live.trm().points; PP.clear(trm);
      trm.hidden = !p.length;
      if (!p.length) return;
      const last = p[p.length - 1], prev = p[p.length - 2];
      trm.append(h('small', null, 'TRM · ' + fmt.dateShort(last.date)), h('b', { class: 'num' }, fmt.cop(last.value)), prev ? PP.delta(((last.value - prev.value) / prev.value) * 100, ' %', true) : null);
    };
    shell.drawTrm();

    const brand = () => h('a', { class: 'brandcard', href: '#/dashboard' }, PP.logoEl(c), h('div', null, h('strong', null, c.name), h('small', null, c.slogan || PP.SECTORS.find(s => s[0] === c.sector)?.[1] || 'Panorama')));
    /* Código de invitación, pequeño en la barra de arriba: un toque lo copia. Solo para quien puede invitar. */
    const inviteChip = h('button', { class: 'invite-chip', type: 'button', hidden: true, title: 'Copiar código de invitación' });
    if (PP.cloud?.enabled() && PP.state.user?.cloud && PP.net?.invites) (async () => {
      try {
        await PP.net.myRole?.();
        if (!PP.net.can?.('invitar')) return;
        const now = new Date().toISOString();
        let code = (await PP.net.invites() || []).find(i => !i.revoked && (!i.expires_at || i.expires_at > now))?.code;
        if (!code) code = await PP.net.createInvite({ role: 'editor', days: 30, maxUses: 20 });
        if (!code) return;
        inviteChip.replaceChildren(h('small', null, 'Código'), h('b', null, code));
        inviteChip.setAttribute('aria-label', 'Copiar código de invitación ' + code);
        inviteChip.onclick = async () => { try { await navigator.clipboard.writeText(code); PP.toast('Código ' + code + ' copiado'); } catch { PP.toast('Código: ' + code); } };
        inviteChip.hidden = false;
      } catch { /* sin conexión o sin permiso: no se muestra */ }
    })();
    const modeBtn = h('button', { class: 'btn icon ghost hide-s', type: 'button', 'aria-label': 'Cambiar modo claro u oscuro', title: 'Modo claro u oscuro', onclick: toggleMode }, icon(dark() ? 'sun' : 'moon'));
    root.append(h('div', { class: 'shell' },
      h('aside', { class: 'side' }, brand(), areasNav, h('div', { class: 'side-foot' }, trm)),
      h('div', { class: 'content' },
        h('header', { class: 'topbar no-print' }, brand(),
          h('button', { class: 'search', type: 'button', onclick: palette, 'aria-label': 'Buscar o hacer algo (Ctrl K)' }, icon('search', 'sm'), h('span', null, 'Buscar o hacer algo…'), h('kbd', null, 'Ctrl K')),
          h('div', { class: 'top-tools' }, inviteChip, modeBtn, menuWrap)),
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
      { label: 'Exportar todo a Excel', hint: 'Acción', icon: 'sheet', run: () => PP.reports && PP.reports.excelFull() },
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
    PP.cloud.init().catch(() => {});
    if (PP.verify) return boot();
    const script = h('script', { src: 'js/verify.js', onload: boot, onerror: () => {
      boot();
      PP.toast('Validación de proveedores no disponible. Conéctate y vuelve a cargar.', 'bad');
    } });
    document.head.append(script);
  });
})();
