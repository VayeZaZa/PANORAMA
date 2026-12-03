/* Panorama · información traída de internet.
   Proveedores: SECOP II «Proveedores Registrados» (datos.gov.co). Rutas: OSRM (OpenStreetMap).
   Solo se piden datos de contacto empresarial; no se consultan datos de representantes legales. */
(function () {
  'use strict';
  const SECOP = 'https://www.datos.gov.co/resource/qmzu-gj57.json';
  const FIELDS = 'codigo,nombre,nit,departamento,municipio,telefono,correo,direccion,sitio_web,descripcion_categoria_principal,tipo_empresa,fecha_creacion,espyme,esta_activa,tama_o_entidad,ubicacion';

  const DEPTS = ['Distrito Capital de Bogotá', 'Amazonas', 'Antioquia', 'Arauca', 'Atlántico', 'Bolívar', 'Boyacá', 'Caldas', 'Caquetá', 'Casanare', 'Cauca', 'Cesar', 'Chocó', 'Córdoba', 'Cundinamarca', 'Guainía', 'Guaviare', 'Huila', 'La Guajira', 'Magdalena', 'Meta', 'Nariño', 'Norte de Santander', 'Putumayo', 'Quindío', 'Risaralda', 'San Andrés, Providencia y Santa Catalina', 'Santander', 'Sucre', 'Tolima', 'Valle del Cauca', 'Vaupés', 'Vichada'];

  function deptOf(cityId) {
    if (cityId === 'bogota') return DEPTS[0];
    if (cityId === 'sanandres') return 'San Andrés, Providencia y Santa Catalina';
    const c = PP.geo.byId(cityId);
    return c && DEPTS.includes(c.dept) ? c.dept : '';
  }
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  const clean = v => { const s = String(v ?? '').trim(); return /^(no provisto|no definido|no aplica|n\/a|na|0|-)?$/i.test(s) ? '' : s; };
  const title = s => {
    const t = clean(s);
    if (!t || t !== t.toUpperCase()) return t;
    return t.toLowerCase().replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase())
      .replace(/(?<=\s)(Y|E|De|Del|La|Las|Los|El|En)(?=\s)/g, x => x.toLowerCase())
      .replace(/(?<=\s)(sas|s\.a\.s\.?|ltda\.?|s\.a\.?|e\.u\.?)(?=\s|$)/gi, x => x.toUpperCase());
  };

  /** Enlaces seguros: solo http(s), correos y teléfonos con formato válido. */
  const links = {
    web(v) { return PP.verify?.normalizeWeb(clean(v)) || ''; },
    mail(v) { return PP.verify.email(v).address; },
    phone(v, dept) { return PP.verify.phones(v, dept).filter(p => p.ok).map(p => p.pretty).join(' / '); },
    /** WhatsApp solo para un celular colombiano válido (3XX, 10 dígitos) y sin advertencias, publicado por la misma empresa.
        El mensaje llega ya escrito. */
    whatsapp(v, dept, name) {
      const p = PP.verify.phones(v, dept).find(p => p.ok && p.kind === 'celular' && !p.warn);
      if (!p) return '';
      const text = '?text=' + encodeURIComponent('Hola, quisiera cotizar con ustedes.');
      return 'https://wa.me/' + p.e164.slice(1) + text;
    },
    maps(r) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([r.name, r.address, r.city, 'Colombia'].filter(Boolean).join(', ')); },
    google(r) { return 'https://www.google.com/search?q=' + encodeURIComponent(r.name + ' ' + (r.city || '') + ' Colombia'); }
  };

  /** ¿La página web de verdad abre? SECOP guarda lo que la empresa declaró (a veces hace años) y muchos dominios ya no existen.
      Con no-cors un dominio caído o inexistente rechaza la petición; uno vivo responde (aunque no podamos leerlo). Resultado guardado 7 días. */
  const siteChecks = new Map();
  function siteAlive(url) {
    if (!url) return Promise.resolve(false);
    const host = (() => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } })();
    if (!host) return Promise.resolve(false);
    const cache = PP.LS.get('pp:webcheck', {}), hit = cache[host];
    if (hit && Date.now() - hit.at < 7 * 86400000) return Promise.resolve(hit.ok);
    if (siteChecks.has(host)) return siteChecks.get(host);
    const ping = u => { const c = new AbortController(), t = setTimeout(() => c.abort(), 9000); return fetch(u, { mode: 'no-cors', cache: 'no-store', signal: c.signal }).then(() => true, () => false).finally(() => clearTimeout(t)); };
    const p = ping(url).then(ok => ok || ping('https://' + (url.includes('://www.') ? '' : 'www.') + host + '/')).then(ok => {
      const all = PP.LS.get('pp:webcheck', {}); all[host] = { ok, at: Date.now() }; PP.LS.set('pp:webcheck', all); return ok;
    }).finally(() => siteChecks.delete(host));
    siteChecks.set(host, p);
    return p;
  }

  async function getJSON(url, ms = 25000) {
    const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), ms);
    try { const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
    finally { clearTimeout(t); }
  }

  const datasetUrl = 'https://www.datos.gov.co/d/qmzu-gj57';
  let meta, pending;
  async function secopMeta() {
    meta ||= PP.LS.get('pp:secop:metadata', null);
    if (meta?.rowsUpdatedAt > 0 && Date.now() - meta.readAt < 86400000) return meta.rowsUpdatedAt;
    pending ||= getJSON('https://www.datos.gov.co/api/views/qmzu-gj57.json').then(data => {
      const date = Number(data.rowsUpdatedAt);
      if (!Number.isSafeInteger(date) || date <= 0) return null;
      meta = { rowsUpdatedAt: date, readAt: Date.now() };
      PP.LS.set('pp:secop:metadata', meta);
      return date;
    }).catch(() => null).finally(() => { pending = null; });
    return pending;
  }
  function mapRow(x) {
    const rawPhone = String(x.telefono ?? '').trim(), dept = clean(x.departamento);
    return {
      id: x.codigo, sourceId: x.codigo, sourceUrl: SECOP + '?codigo=' + encodeURIComponent(x.codigo), datasetUrl,
      checkedAt: new Date().toISOString(), active: norm(x.esta_activa) === 'si' ? true : norm(x.esta_activa) === 'no' ? false : null,
      size: clean(x.tama_o_entidad), location: clean(x.ubicacion), nit: clean(x.nit), name: clean(x.nombre),
      city: title(x.municipio), dept, rawPhone, phone: links.phone(rawPhone, dept), rawEmail: clean(x.correo), rawWeb: clean(x.sitio_web),
      email: links.mail(x.correo), web: links.web(x.sitio_web), address: clean(x.direccion),
      activity: clean(x.descripcion_categoria_principal), type: clean(x.tipo_empresa), since: clean(x.fecha_creacion).slice(0, 10), pyme: clean(x.espyme)
    };
  }

  async function query(term, dept) {
    const where = ["esta_activa='Si'", "es_entidad='No'", "not starts_with(tipo_empresa,'Persona Natural')"];
    if (dept) where.push("departamento='" + dept.replace(/'/g, "''") + "'");
    const p = new URLSearchParams({ $q: term, $select: FIELDS, $where: where.join(' AND '), $limit: '150' });
    const rows = (await getJSON(SECOP + '?' + p, 45000)).map(mapRow).filter(r => r.name && r.sourceId);
    return rows;
  }

  /** Busca empresas. Si hay pocas en el departamento, amplía a todo el país. */
  async function suppliers({ term, dept, cityName }) {
    const t = String(term || '').trim().slice(0, 80);
    if (t.length < 3) return { rows: [], note: 'Escribe al menos 3 letras.' };
    const ck = 'pp:secop:q:' + norm(t) + '|' + (dept || '');
    const hit = PP.LS.get(ck, null);
    if (hit && Date.now() - hit.at < 6 * 3600e3 && hit.res.rows.length) return hit.res;
    let used = t, widened = false;
    // Departamento y país en paralelo: la búsqueda de texto en SECOP puede tardar, así se espera una sola vez.
    const [local, national] = await Promise.all([query(used, dept), dept ? query(used, '').catch(() => []) : Promise.resolve([])]);
    let rows = local;
    if (dept && rows.length < 6 && national.length > rows.length) { rows = rows.concat(national); widened = true; }
    if (!rows.length && /\s/.test(t)) { used = t.split(/\s+/).sort((a, b) => b.length - a.length)[0]; rows = await query(used, dept); if (!rows.length) { rows = await query(used, ''); widened = !!dept; } }
    const seen = new Set(), words = norm(used).split(/\s+/);
    rows = rows.filter(r => { const n = PP.verify.nit(r.nit); const k = n.ok ? 'nit:' + n.base : 'registro:' + r.sourceId; if (seen.has(k)) return false; seen.add(k); return true; });
    rows.forEach(r => {
      r.local = !!cityName && norm(r.city).startsWith(norm(cityName));
      r.inDept = !dept || r.dept === dept;
      const named = words.some(w => norm(r.name).includes(w.slice(0, Math.max(4, w.length - 2))));
      r.score = (named ? 8 : 0) + (r.local ? 4 : 0) + (r.phone ? 3 : 0) + (r.email ? 2 : 0) + (r.web ? 2 : 0) + (r.address ? 1 : 0);
    });
    rows.sort((a, b) => b.inDept - a.inDept || b.score - a.score || a.name.localeCompare(b.name, 'es'));
    const res = { rows, term: used, widened };
    try { PP.LS.set(ck, { at: Date.now(), res }); } catch (_) { /* almacenamiento lleno: se omite la caché */ }
    return res;
  }

  /* ---------- Ruta real por carretera ---------- */
  async function route(o, d) {
    if (!o || !d || o.id === d.id) return null;
    if ([o.special, d.special].includes('isla')) return { none: true };
    const key = 'pp:route:' + o.id + ':' + d.id;
    const saved = PP.LS.get(key, null);
    const sourceUrl = `https://router.project-osrm.org/route/v1/driving/${o.lon},${o.lat};${d.lon},${d.lat}?overview=simplified&geometries=geojson`;
    if (saved) return { ...saved, sourceUrl };
    const r = await getJSON(sourceUrl, 15000);
    if (r.code !== 'Ok' || !r.routes.length) return { none: true };
    const x = r.routes[0];
    const out = { sourceUrl, checkedAt: new Date().toISOString(), km: Math.round(x.distance / 1000), hours: x.duration / 3600, coords: x.geometry.coordinates.map(c => [+c[0].toFixed(4), +c[1].toFixed(4)]) };
    PP.LS.set(key, out);
    return out;
  }

  /* Transportadoras nacionales: sitios oficiales. */
  const CARRIERS = [
    { name: 'Servientrega', kind: 'Mensajería y mercancía', color: '#2e8b3d', url: 'https://www.servientrega.com/wps/portal/cotizador', quote: true },
    { name: 'Interrapidísimo', kind: 'Mensajería y carga', color: '#d8741a', url: 'https://www.interrapidisimo.com/cotiza-tu-envio', quote: true },
    { name: 'Envía', kind: 'Mensajería y mercancía', color: '#c0392b', url: 'https://envia.co/cotizar', quote: true },
    { name: 'Coordinadora', kind: 'Paquetes y mercancía', color: '#1763a6', url: 'https://coordinadora.com/' },
    { name: 'TCC', kind: 'Paquetes y carga', color: '#b3261e', url: 'https://tcc.com.co/' },
    { name: 'Deprisa', kind: 'Mensajería y carga aérea', color: '#7a3fa0', url: 'https://www.deprisa.com/' },
    { name: '4-72', kind: 'Operador postal de Colombia', color: '#1f4e8c', url: 'https://www.4-72.com.co/' },
    { name: 'Saferbo', kind: 'Paquetes y carga', color: '#a8561a', url: 'https://www.saferbo.com/' },
    { name: 'Avianca Cargo', kind: 'Carga aérea', color: '#c8102e', url: 'https://www.aviancacargo.com/', air: true },
    { name: 'LATAM Cargo', kind: 'Carga aérea', color: '#2a1e72', url: 'https://www.latamcargo.com/', air: true }
  ];

  PP.web = { secopMeta, siteAlive, datasetUrl, DEPTS, deptOf, suppliers, route, links, norm, CARRIERS };
})();
