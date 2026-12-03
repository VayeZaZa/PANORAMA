/* Panorama Pro · núcleo: DOM, formato, almacenamiento, cuentas, tema, router y UI compartida. */
(function () {
  'use strict';
  const PP = (window.PP = {});

  /* ---------------- DOM ---------------- */
  PP.$ = (s, r = document) => r.querySelector(s);
  PP.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const SVGNS = 'http://www.w3.org/2000/svg';
  const SVG_TAGS = new Set(['svg', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'g', 'text', 'tspan', 'defs', 'linearGradient', 'stop', 'ellipse', 'clipPath', 'title']);

  /** h('div', {class, on:{click}}, ...children) — los textos siempre se insertan como nodos de texto. */
  function h(tag, attrs, ...kids) {
    const isSvg = SVG_TAGS.has(tag);
    const el = isSvg ? document.createElementNS(SVGNS, tag) : document.createElement(tag);
    if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === 'class') el.setAttribute('class', v);
        else if (k === 'style' && typeof v === 'object') for (const [p, val] of Object.entries(v)) { if (p.startsWith('--')) el.style.setProperty(p, val); else el.style[p] = val; } // acepta variables CSS (--x)
        else if (k === 'html') el.innerHTML = v; // solo contenido propio (iconos/ilustraciones)
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (k === 'value' && !isSvg) el.value = v;
        else if (k === 'checked' || k === 'selected' || k === 'disabled' || k === 'hidden') { el[k] = !!v; if (k === 'disabled' && v) el.setAttribute('disabled', ''); }
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    append(el, kids);
    return el;
  }
  function append(el, kids) {
    for (const k of kids.flat(Infinity)) {
      if (k === null || k === undefined || k === false) continue;
      el.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
    }
    return el;
  }
  PP.h = h;
  PP.append = append;
  PP.clear = el => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

  /* ---------------- Iconos (trazos propios, estilo lineal) ---------------- */
  const ICONS = {
    home: 'M3 10.5 12 3l9 7.5M5 9v11h14V9M9.5 20v-6h5v6',
    truck: 'M2 6h11v10H2zM13 9h4.5l3.5 3.5V16h-8M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm11 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
    dollar: 'M12 2v20M17 6.5C17 4.6 14.8 4 12 4S7 5 7 7.5 9.5 10.5 12 11s5 1.3 5 4-2.2 3.5-5 3.5-5-.8-5-2.8',
    handshake: 'm11 17 2 2a1.5 1.5 0 0 0 2-2m-4 0-3-3m3 3 1.5 1.5M14 15l2 2a1.5 1.5 0 0 0 2-2l-4-4-2.5 1.5a1.8 1.8 0 0 1-2.5-2.5L12 7l2-1 7 6M3 12l4-4 2 1M21 12l-2 2M3 12l3 3',
    box: 'M21 8 12 3 3 8v8l9 5 9-5V8ZM3 8l9 5 9-5M12 13v8',
    wallet: 'M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2Zm13 7h2',
    compass: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm3.5-12.5-2 5-5 2 2-5 5-2Z',
    shield: 'M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Zm0 6v4m0 3v.5',
    notebook: 'M6 3h12v18H6zM6 3H4v18h2M10 8h5M10 12h5',
    globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c3 3.5 3 14.5 0 18-3-3.5-3-14.5 0-18Z',
    file: 'M6 3h8l5 5v13H6zM14 3v5h5M9 13h7M9 17h5',
    settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14.5 3h-5l-.4 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2l.4 2.6h5l.4-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z',
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 3-4-4',
    plus: 'M12 5v14M5 12h14',
    x: 'M6 6l12 12M18 6 6 18',
    check: 'm5 12.5 4.5 4.5L19 7',
    edit: 'M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4',
    trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
    download: 'M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 20h14',
    upload: 'M12 20V9m0 0-4.5 4.5M12 9l4.5 4.5M5 4h14',
    arrow: 'M5 12h14m-6-6 6 6-6 6',
    back: 'M19 12H5m6-6-6 6 6 6',
    up: 'm6 14 6-6 6 6',
    down: 'm6 10 6 6 6-6',
    alert: 'M12 3 2 20h20L12 3Zm0 6.5v4.5m0 3v.5',
    info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-10v6m0-9v.5',
    spark: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6',
    bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3Z',
    leaf: 'M4 20C2 9 10 4 20 4c0 11-6 16-16 16Zm0 0 10-10',
    chart: 'M4 20V10m6 10V4m6 16v-7m4 7H2',
    pie: 'M12 3v9h9a9 9 0 1 1-9-9Zm3-.5A9 9 0 0 1 21.5 9H15V2.5Z',
    clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v4.5l3 2',
    pin: 'M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Zm0-9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
    scale: 'M12 4v16M5 20h14M6 8h12M6 8l-3 6a3 3 0 0 0 6 0L6 8Zm12 0-3 6a3 3 0 0 0 6 0l-3-6Z',
    cube: 'M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Zm0 9 8-4.5M12 12 4 7.5M12 12v9',
    plane: 'M10.5 13.5 3 11l1.5-1.5 8 1L17 6a2 2 0 0 1 3 3l-4.5 4.5 1 8L15 23l-2.5-7.5L9 19v3l-1.5 1-1-3.5L3 18.5 4 17h3l3.5-3.5Z',
    moon: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z',
    sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
    logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
    menu: 'M4 7h16M4 12h16M4 17h16',
    refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6',
    users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-6 9a6 6 0 0 1 12 0M16 3.5a4 4 0 0 1 0 7.5M21 20a6 6 0 0 0-4-5.6',
    user: 'M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm-7.5 9a7.5 7.5 0 0 1 15 0',
    star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9L12 3Z',
    target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0-4a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
    rain: 'M7 15a4 4 0 0 1-.5-8A6 6 0 0 1 18 8a3.5 3.5 0 0 1 0 7M8 18l-1 2m5-2-1 2m5-2-1 2',
    layers: 'm12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5',
    building: 'M4 21V5l8-2v18M12 8h8v13M8 8h.01M8 12h.01M8 16h.01M16 12h.01M16 16h.01M2 21h20',
    palette: 'M12 21a9 9 0 1 1 9-9c0 2-1.5 3-3 3h-2a2 2 0 0 0-1.5 3.3c.5.6.3 2.7-2.5 2.7ZM7.5 11h.01M10 7h.01M15 7h.01',
    swap: 'M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7',
    sheet: 'M4 4h16v16H4zM4 9h16M4 14h16M10 4v16',
    eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
    flag: 'M5 21V4m0 0h11l-2 4 2 4H5',
    phone: 'M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2Z',
    mail: 'M3 5h18v14H3zM3 7l9 6 9-6',
    link: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
    chat: 'M4 20l1.5-4A8 8 0 1 1 8 18.500L4 20Z',
    grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'
  };
  PP.ICONS = ICONS;
  PP.icon = (name, cls = '') => {
    const s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('class', ('ic ' + cls).trim());
    s.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(SVGNS, 'path');
    p.setAttribute('d', ICONS[name] || ICONS.arrow);
    s.appendChild(p);
    return s;
  };

  /* ---------------- Formato ---------------- */
  const nf = (d = 0) => new Intl.NumberFormat('es-CO', { maximumFractionDigits: d, minimumFractionDigits: 0 });
  PP.fmt = {
    num: (v, d = 0) => (Number.isFinite(+v) ? nf(d).format(+v) : '—'),
    cop: v => (Number.isFinite(+v) ? '$' + nf(0).format(Math.round(+v)) : '—'),
    copShort: v => {
      if (!Number.isFinite(+v)) return '—';
      const a = Math.abs(v), s = v < 0 ? '−' : '';
      if (a >= 1e9) return s + '$' + nf(1).format(a / 1e9) + ' mil M';
      if (a >= 1e6) return s + '$' + nf(1).format(a / 1e6) + ' M';
      if (a >= 1e3) return s + '$' + nf(0).format(a / 1e3) + ' mil';
      return s + '$' + nf(0).format(a);
    },
    usd: v => (Number.isFinite(+v) ? 'US$' + nf(2).format(+v) : '—'),
    pct: (v, d = 1) => (Number.isFinite(+v) ? nf(d).format(+v) + ' %' : '—'),
    kg: v => (Number.isFinite(+v) ? nf(+v < 10 ? 2 : 0).format(+v) + ' kg' : '—'),
    date: s => {
      if (!s) return '—';
      const d = new Date(String(s).length <= 10 ? s + 'T12:00:00' : s);
      return isNaN(d) ? String(s) : d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
    },
    dateShort: s => {
      const d = new Date(String(s).length <= 10 ? s + 'T12:00:00' : s);
      return isNaN(d) ? String(s) : d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
    },
    month: ym => {
      const d = new Date(ym + '-15T12:00:00');
      return isNaN(d) ? ym : d.toLocaleDateString('es-CO', { month: 'short', year: '2-digit' }).replace('.', '');
    }
  };
  PP.today = () => {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    return p; // YYYY-MM-DD
  };
  PP.addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  PP.daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  PP.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  PP.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  PP.sum = (arr, f = x => x) => arr.reduce((s, x) => s + (Number(f(x)) || 0), 0);
  PP.n = v => { if (typeof v === 'number') return v; const s = String(v ?? '').trim().replace(/\s/g, ''); if (!s) return NaN; const norm = /,\d{1,2}$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, ''); return Number(norm); };
  PP.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  PP.initials = s => String(s || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();

  /* ---------------- Almacenamiento ---------------- */
  const LS = {
    get(k, fb) { try { const v = localStorage.getItem(k); return v === null ? fb : JSON.parse(v); } catch (_) { return fb; } },
    set(k, v) {
      try { localStorage.setItem(k, JSON.stringify(v)); return true; }
      catch (_) { PP.toast('El navegador no tiene espacio suficiente. Exporta una copia y reduce el tamaño del logo.', 'bad'); return false; }
    },
    del(k) { try { localStorage.removeItem(k); } catch (_) {} }
  };
  PP.LS = LS;

  const blankData = () => ({
    products: [], suppliers: [], quotes: [], shipments: [], carrierRates: [], transactions: [],
    scenarios: [], matrices: [], risks: [], decisions: [], imports: [], liveQuotes: [], cash: { balance: null },
    prefs: { trmAlertHigh: null, trmAlertLow: null }, demo: false
  });
  PP.blankData = blankData;

  let current = { user: null, company: null, data: null };
  PP.state = current;

  async function hash(text) {
    try {
      if (window.crypto && crypto.subtle) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return 'sha256:' + Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (_) {}
    let h1 = 0x811c9dc5; for (let i = 0; i < text.length; i++) { h1 ^= text.charCodeAt(i); h1 = Math.imul(h1, 16777619); }
    return 'fnv:' + (h1 >>> 0).toString(16);
  }

  PP.auth = {
    users: () => LS.get('pp:users', []),
    async register({ name, email, password }) {
      email = String(email).trim().toLowerCase();
      const users = this.users();
      if (users.some(u => u.email === email)) throw new Error('Ya existe una cuenta con ese correo en este equipo.');
      const salt = PP.uid();
      const user = { id: PP.uid(), name: String(name).trim(), email, salt, pass: await hash(salt + password), companies: [], createdAt: new Date().toISOString() };
      users.push(user); LS.set('pp:users', users);
      LS.set('pp:session', { userId: user.id });
      current.user = user;
      return user;
    },
    async login({ email, password }) {
      email = String(email).trim().toLowerCase();
      const user = this.users().find(u => u.email === email);
      if (!user || user.pass !== (await hash(user.salt + password))) throw new Error('Correo o contraseña incorrectos.');
      LS.set('pp:session', { userId: user.id, companyId: user.lastCompany || user.companies[0] || null });
      current.user = user;
      return user;
    },
    logout() { LS.del('pp:session'); current.user = current.company = current.data = null; location.hash = ''; PP.boot(); },
    saveUser(u) { const users = this.users().map(x => (x.id === u.id ? u : x)); LS.set('pp:users', users); current.user = u; },
    restore() {
      const s = LS.get('pp:session', null); if (!s) return false;
      const u = this.users().find(x => x.id === s.userId); if (!u) return false;
      current.user = u;
      const cid = s.companyId || u.lastCompany || u.companies[0];
      if (cid) PP.company.open(cid);
      return true;
    }
  };

  PP.company = {
    create(info) {
      const c = Object.assign({ id: PP.uid(), createdAt: new Date().toISOString(), owner: current.user.id }, info);
      LS.set('pp:co:' + c.id, c);
      LS.set('pp:data:' + c.id, blankData());
      const u = current.user; u.companies = [...new Set([...(u.companies || []), c.id])]; u.lastCompany = c.id; PP.auth.saveUser(u);
      this.open(c.id);
      return c;
    },
    list() { return (current.user?.companies || []).map(id => LS.get('pp:co:' + id, null)).filter(Boolean); },
    open(id) {
      const c = LS.get('pp:co:' + id, null); if (!c) return false;
      current.company = c;
      current.data = Object.assign(blankData(), LS.get('pp:data:' + id, {}));
      const u = current.user; if (u) { u.lastCompany = id; PP.auth.saveUser(u); }
      LS.set('pp:session', { userId: u.id, companyId: id });
      PP.theme.apply(c);
      return true;
    },
    save(patch) { Object.assign(current.company, patch || {}); LS.set('pp:co:' + current.company.id, current.company); PP.theme.apply(current.company); },
    remove(id) {
      LS.del('pp:co:' + id); LS.del('pp:data:' + id);
      const u = current.user; u.companies = u.companies.filter(x => x !== id); if (u.lastCompany === id) u.lastCompany = u.companies[0] || null; PP.auth.saveUser(u);
    }
  };
  PP.db = () => current.data;
  PP.co = () => current.company;
  PP.save = () => { if (current.company) { LS.set('pp:data:' + current.company.id, current.data); document.dispatchEvent(new CustomEvent('pp:data')); } };

  /* Colección genérica: upsert / remove sobre un arreglo del data */
  PP.upsert = (coll, item) => {
    const arr = current.data[coll];
    if (!item.id) item.id = PP.uid();
    const i = arr.findIndex(x => x.id === item.id);
    if (i >= 0) arr[i] = Object.assign(arr[i], item); else arr.unshift(Object.assign({ createdAt: new Date().toISOString() }, item));
    PP.save();
    return item;
  };
  PP.remove = (coll, id) => { current.data[coll] = current.data[coll].filter(x => x.id !== id); PP.save(); };

  /* ---------------- Tono: cercano / profesional ---------------- */

  /* ---------------- Tema y marca ---------------- */
  PP.theme = {
    presets: [
      { name: 'Panorama', brand: '#285c49', accent: '#c99a5b' },
      { name: 'Océano', brand: '#1f5f8b', accent: '#e0a458' },
      { name: 'Terracota', brand: '#9c4a32', accent: '#d9b26f' },
      { name: 'Ciruela', brand: '#5b3b7a', accent: '#d7a35f' },
      { name: 'Grafito', brand: '#2d3a45', accent: '#4fb39a' },
      { name: 'Mostaza', brand: '#7a5a12', accent: '#4f8a6e' },
      { name: 'Coral', brand: '#b84a5a', accent: '#3f7f8c' },
      { name: 'Selva', brand: '#2f6b2f', accent: '#e2b04a' }
    ],
    // Colores efectivos. Sin colores propios (#0f8a65 es el valor inicial), la empresa usa la paleta de su sector;
    // si no hay sector, el tono original de Panorama. Cualquier color que la empresa elija se respeta.
    colors(c) {
      const def = !c || !c.brand || c.brand === '#0f8a65';
      const t = def && c?.sector && PP.tema ? PP.tema.temaSector(c.sector) : null;
      return { brand: def ? (t?.color || '#285c49') : c.brand, accent: def ? (t?.acento || '#c99a5b') : c.accent || '#c99a5b', custom: !def };
    },
    apply(c) {
      const r = document.documentElement, k = PP.theme.colors(c);
      r.style.setProperty('--brand', k.brand);
      r.style.setProperty('--accent', k.accent);
      // Paisaje del tema de la empresa (elegido en «Hazla tuya»): se repite en encabezados, tarjetas, ventanas y menú.
      const fondo = c?.sector && PP.tema ? PP.tema.fondo(PP.tema.of(c).paisaje) : '';
      if (fondo) { r.style.setProperty('--sx-paisaje', fondo); r.dataset.sx = '1'; } else { r.style.removeProperty('--sx-paisaje'); delete r.dataset.sx; }
      document.title = c ? c.name + ' · Panorama' : 'Panorama · Centro de decisiones para empresas';
    },
    mode(m) {
      if (m) LS.set('pp:mode', m);
      const mode = m || LS.get('pp:mode', 'light');
      document.documentElement.dataset.theme = mode;
      const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = mode === 'dark' ? '#121a16' : '#f8f7f1';
      return mode;
    }
  };

  /* ---------------- Toasts / modal / tooltip ---------------- */
  PP.toast = (msg, type = 'good') => {
    const box = document.getElementById('toasts'); if (!box) return;
    const t = h('div', { class: 'toast ' + type, role: 'status' }, PP.icon(type === 'bad' ? 'alert' : 'check'), h('span', null, msg));
    box.appendChild(t);
    setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 320); }, 3400);
  };

  PP.modal = ({ title, body, actions = [], wide = false, onClose }) => {
    const prev = document.activeElement;
    const close = () => { ov.remove(); document.removeEventListener('keydown', esc); onClose && onClose(); prev && prev.focus && prev.focus(); };
    const esc = e => { if (e.key === 'Escape') close(); };
    const bodyEl = h('div', { class: 'modal-body' }, typeof body === 'function' ? body(close) : body);
    const foot = actions.length ? h('div', { class: 'modal-foot' }, actions.map(a => h('button', { class: 'btn ' + (a.kind || ''), type: 'button', onclick: () => { const r = a.onClick ? a.onClick(close) : true; if (r !== false) close(); } }, a.icon ? PP.icon(a.icon) : null, a.label))) : null;
    const m = h('div', { class: 'modal' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'modal-head' }, h('h3', null, title), h('button', { class: 'btn icon sm ghost', type: 'button', 'aria-label': 'Cerrar', onclick: close }, PP.icon('x'))),
      bodyEl, foot);
    const ov = h('div', { class: 'overlay', onmousedown: e => { if (e.target === ov) close(); } }, m);
    document.body.appendChild(ov);
    document.addEventListener('keydown', esc);
    setTimeout(() => { const f = m.querySelector('input,select,textarea,button.btn.primary'); f && f.focus(); }, 30);
    return { close, el: m };
  };
  PP.confirm = (message, { ok = 'Confirmar', danger = false } = {}) => new Promise(res => {
    let done = false;
    PP.modal({ title: '¿Confirmas?', body: h('p', { class: 'muted' }, message), onClose: () => { if (!done) res(false); },
      actions: [{ label: 'Cancelar', kind: 'ghost', onClick: () => { done = true; res(false); } }, { label: ok, kind: danger ? 'danger' : 'primary', onClick: () => { done = true; res(true); } }] });
  });

  const tip = () => document.getElementById('tooltip');
  PP.tooltip = {
    show(content, x, y) {
      const t = tip(); if (!t) return;
      PP.clear(t); append(t, [content]); t.hidden = false;
      const w = t.offsetWidth, hh = t.offsetHeight;
      let left = x + 14, top = y - hh - 12;
      if (left + w > innerWidth - 8) left = x - w - 14;
      if (top < 8) top = y + 16;
      t.style.left = left + 'px'; t.style.top = top + 'px';
    },
    hide() { const t = tip(); if (t) t.hidden = true; }
  };

  /* ---------------- Formularios ---------------- */
  /** field({label, name, type, value, options:[[v,l]], hint, suffix, prefix, step, min, max, required, placeholder}) */
  PP.field = o => {
    const type = o.type || 'text';
    let input;
    if (type === 'select') {
      input = h('select', { name: o.name, required: o.required, id: o.id });
      (o.options || []).forEach(opt => { const [v, l] = Array.isArray(opt) ? opt : [opt, opt]; input.appendChild(h('option', { value: v, selected: String(o.value ?? '') === String(v) }, l)); });
    } else if (type === 'textarea') input = h('textarea', { name: o.name, placeholder: o.placeholder, rows: o.rows || 3 }, o.value ?? '');
    else input = h('input', { name: o.name, type, value: o.value ?? '', step: o.step || (type === 'number' ? 'any' : undefined), min: o.min, max: o.max, required: o.required, placeholder: o.placeholder, autocomplete: o.autocomplete, inputmode: type === 'number' ? 'decimal' : undefined, list: o.list, id: o.id });
    if (o.oninput) input.addEventListener('input', o.oninput);
    if (o.onchange) input.addEventListener('change', o.onchange);
    const affix = o.suffix || o.prefix;
    const wrapCls = 'field' + (o.prefix ? ' pre' : '') + (o.span ? ' ' + o.span : '');
    if (o.prefix) input.style.paddingLeft = (20 + String(o.prefix).length * 8) + 'px';
    else if (o.suffix) input.style.paddingRight = (22 + String(o.suffix).length * 7) + 'px';
    return h('label', { class: wrapCls }, h('span', null, o.label), affix ? h('div', { class: 'affix' }, input, h('i', null, affix)) : input, o.hint ? h('small', null, o.hint) : null);
  };
  /** Lee un form → objeto; los campos number se convierten a número (NaN si vacío). */
  PP.read = form => {
    const out = {};
    PP.$$('input,select,textarea', form).forEach(el => {
      if (!el.name) return;
      if (el.type === 'checkbox') out[el.name] = el.checked;
      else if (el.type === 'number') out[el.name] = el.value === '' ? NaN : Number(el.value);
      else out[el.name] = el.value.trim();
    });
    return out;
  };
  PP.seg = (options, value, onChange) => {
    const box = h('div', { class: 'seg', role: 'group' });
    options.forEach(([v, l]) => box.appendChild(h('button', { type: 'button', 'aria-pressed': String(v === value), onclick: () => { PP.$$('button', box).forEach(b => b.setAttribute('aria-pressed', 'false')); btnFor(v).setAttribute('aria-pressed', 'true'); onChange(v); } }, l)));
    const btnFor = v => box.children[options.findIndex(o => o[0] === v)];
    return box;
  };

  /* ---------------- Componentes de página ---------------- */
  const HEADS = {
    envios: ['Envíos', 'Envía', 'con claridad.'], proveedores: ['Compras', 'Encuentra', 'proveedores.'], inventario: ['Compras', 'Lo que tienes,', 'a la vista.'],
    finanzas: ['Dinero', 'Tu dinero,', 'a la vista.'], divisas: ['Dinero', 'Dólar', 'y divisas.'], escenarios: ['Antes de decidir', 'Prueba', 'escenarios.'],
    riesgos: ['Radar de riesgos', 'Prioridades', 'a la vista.'], decisiones: ['Seguimiento', 'Cada decisión', 'cuenta.'], entorno: ['Colombia hoy', 'Lee las señales', 'del entorno.'],
    reportes: ['Reportes', 'Todo listo', 'para compartir.'], ajustes: ['Ajustes', 'Tu panorama,', 'a tu medida.']
  };
  PP.hero = ({ title, text, art, actions = [] }) => {
    const mod = PP.modules.find(m => location.hash === '#/' + m.id);
    const [kicker, first, second] = (mod && HEADS[mod.id]) || ['', title, ''];
    return h('header', { class: 'phead' },
      h('div', { class: 'grow' }, kicker ? h('span', { class: 'kicker' }, kicker) : null, h('h1', null, first + ' ', h('span', null, second)), h('p', null, text),
        actions.length ? h('div', { class: 'actions' }, actions) : null),
      art ? h('div', { class: 'phead-art', 'aria-hidden': 'true', html: art }) : null);
  };

  PP.card = (title, sub, body, extra) => h('section', { class: 'card' },
    title ? h('div', { class: 'card-head' }, h('div', null, h('h3', null, title), sub ? h('p', null, sub) : null), extra || null) : null,
    body);

  PP.kpi = ({ label, value, sub, icon = 'chart', tone = '', spark, delta }) => {
    const el = h('div', { class: 'card kpi' },
      h('div', { class: 'kpi-top' }, h('span', { class: 'bubble ' + tone }, PP.icon(icon)), label),
      h('div', { class: 'val' }, value),
      h('div', { class: 'sub' }, delta ? PP.delta(delta.value, delta.suffix, delta.invert) : null, sub ? h('span', null, sub) : null));
    if (spark && spark.length > 1 && PP.chart) el.appendChild(PP.chart.spark(spark, { cls: 'spark' }));
    return el;
  };
  PP.delta = (v, suffix = ' %', invert = false) => {
    if (!Number.isFinite(v)) return null;
    const dir = Math.abs(v) < 0.05 ? 'flat' : (v > 0) !== invert ? 'up' : 'down';
    return h('span', { class: 'delta ' + dir }, PP.icon(v > 0 ? 'up' : v < 0 ? 'down' : 'arrow', 'sm'), PP.fmt.num(Math.abs(v), 1) + suffix);
  };
  PP.empty = ({ art, title, text, action }) => h('div', { class: 'empty' }, art ? h('div', { html: art, 'aria-hidden': 'true' }) : null, h('h3', null, title), h('p', null, text), action || null);
  PP.source = ({ name, url, date, kind = 'oficial' }) => {
    const prefix = { estimado: 'Estimado · ', tuyo: 'Dato tuyo · ', ejemplo: 'Ejemplo · ' }[kind] || '';
    const label = prefix + 'Fuente: ' + name + (date ? ' · ' + date : '');
    const href = PP.web?.links.web(url);
    return h(href ? 'a' : 'small', { class: 'source-line small muted', href: href || null,
      target: href ? '_blank' : null, rel: href ? 'noopener noreferrer' : null }, label);
  };
  PP.stamp = value => {
    const d = new Date(value);
    return value && Number.isFinite(+d) ? d.toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Bogota' }) : '';
  };
  PP.badge = (text, tone = '') => h('span', { class: 'badge ' + tone }, text);
  PP.btn = (label, onClick, kind = '', icon) => h('button', { class: 'btn ' + kind, type: 'button', onclick: onClick }, icon ? PP.icon(icon) : null, label);

  /** Tabla simple: cols [{key|label|render|cls}] */
  PP.table = (cols, rows, { rowClass } = {}) => h('div', { class: 'table-wrap' },
    h('table', { class: 'tbl' },
      h('thead', null, h('tr', null, cols.map(c => h('th', { class: c.cls || '' }, c.label)))),
      h('tbody', null, rows.map(r => h('tr', { class: rowClass ? rowClass(r) || '' : '' }, cols.map(c => h('td', { class: c.cls || '', 'data-label': c.label || '' }, c.render ? c.render(r) : r[c.key])))))));

  /** Sección plegable: el contenido se construye al abrirla (así los gráficos toman el ancho real). */
  const opened = new Set();
  PP.fold = (title, build, { icon: ic, open } = {}) => {
    const body = h('div', { class: 'fold-body' });
    let built = false;
    const run = () => { if (!built) { built = true; requestAnimationFrame(() => build(body)); } };
    const isOpen = open || opened.has(title);
    const d = h('details', { class: 'card fold', open: isOpen }, h('summary', null, ic ? h('span', { class: 'bubble' }, PP.icon(ic)) : null, title), body);
    d.addEventListener('toggle', () => { if (d.open) { opened.add(title); run(); } else opened.delete(title); });
    if (isOpen) run();
    return d;
  };

  /* Count-up para KPIs */
  PP.countUp = (el, to, format) => {
    if (!Number.isFinite(to) || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = format(to); return; }
    const t0 = performance.now(), dur = 700;
    const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = format(to * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };

  /* ---------------- Módulos y router ---------------- */
  PP.modules = [];
  PP.register = m => PP.modules.push(m);
  PP.go = id => { if (location.hash === '#/' + id) PP.render(); else location.hash = '#/' + id; };
  PP.enabled = () => {
    const c = current.company; if (!c) return [];
    const on = new Set(c.modules || []);
    return PP.modules.filter(m => m.always || on.has(m.id));
  };

  /* Lectura de archivo como dataURL redimensionada (logos) */
  PP.readImage = (file, max = 320) => new Promise((res, rej) => {
    if (!file || !/^image\//.test(file.type)) return rej(new Error('Selecciona una imagen (PNG, JPG, SVG o WEBP).'));
    if (file.size > 4 * 1024 * 1024) return rej(new Error('La imagen supera 4 MB.'));
    const fr = new FileReader();
    fr.onload = () => {
      if (file.type === 'image/svg+xml') return res(fr.result);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        res(cv.toDataURL('image/png'));
      };
      img.onerror = () => rej(new Error('No se pudo leer la imagen.'));
      img.src = fr.result;
    };
    fr.onerror = () => rej(new Error('No se pudo leer el archivo.'));
    fr.readAsDataURL(file);
  });

  PP.logoEl = (c, cls = 'logo') => h('span', { class: cls, 'aria-hidden': 'true' }, c && c.logo ? h('img', { src: c.logo, alt: '' }) : PP.initials(c ? c.name : 'P'));
})();
