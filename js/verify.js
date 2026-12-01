/* Validaciones de formato de datos empresariales colombianos. */
(function () {
  'use strict';
  const root = typeof window === 'undefined' ? globalThis : window;
  const app = root.PP || (root.PP = globalThis.PP || {});
  const str = v => String(v ?? '').trim();
  function nit(value) {
    const raw = str(value);
    const match = /^([89](?:\d{8}|\d{2}\.\d{3}\.\d{3}))(?:\s*-\s*(\d)|(\d))?$/.exec(raw);
    if (!match) return { ok: false, base: '', dv: null, pretty: raw, note: 'No es NIT de empresa' };
    const base = match[1].replace(/\./g, ''), supplied = match[2] ?? match[3];
    const weights = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];
    const r = [...base].reverse().reduce((sum, d, i) => sum + Number(d) * weights[i], 0) % 11;
    const dv = r > 1 ? 11 - r : r;
    const ok = supplied === undefined || Number(supplied) === dv;
    return { ok, base, dv, supplied: supplied !== undefined,
      pretty: base.replace(/(\d{3})(\d{3})(\d{3})/, '$1.$2.$3') + '-' + (supplied ?? dv),
      note: !ok ? 'El DV publicado no coincide' : supplied === undefined ? 'DV calculado; sin confirmar en el registro' : 'DV publicado verificado' };
  }
  const regions = {
    601: 'bogota|cundinamarca', 602: 'cauca|narino|valle del cauca', 604: 'antioquia|cordoba|choco',
    605: 'atlantico|bolivar|cesar|la guajira|magdalena|sucre', 606: 'caldas|quindio|risaralda',
    607: 'arauca|norte de santander|santander', 608: 'amazonas|boyaca|casanare|caqueta|guaviare|guainia|huila|meta|tolima|putumayo|san andres|vaupes|vichada'
  };
  function phones(value, dept) {
    let region = str(dept).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (region.includes('bogota')) region = 'bogota';
    if (region.includes('san andres')) region = 'san andres';
    const area = Object.keys(regions).find(k => regions[k].split('|').includes(region));
    return str(value).split(/[/,;]/).map(s => s.trim()).filter(Boolean).map(raw => {
      const invalid = { raw, ok: false, kind: null, pretty: '', e164: '', converted: false, warn: 'Formato no válido' };
      if (!/^\+?[\d()\s-]+$/.test(raw)) return invalid;
      let d = raw.replace(/[()\s-]/g, '').replace(/^\+?57(?=\d{10}$)/, '');
      const converted = /^\d{7}$/.test(d) && !!area;
      if (converted) d = area + d;
      const mobile = /^3\d{9}$/.test(d);
      if (!mobile && !/^60[1245678]\d{7}$/.test(d)) return invalid;
      const prefix = d.slice(0, 3);
      return { raw, ok: true, kind: mobile ? 'celular' : 'fijo', converted, e164: '+57' + d,
        pretty: (mobile ? prefix : '(' + prefix + ')') + ' ' + d.slice(3, 6) + ' ' + d.slice(6),
        warn: !mobile && area && area !== prefix ? 'El indicativo no corresponde al departamento declarado' : '' };
    });
  }
  function phone(value, dept) {
    const list = phones(value, dept);
    if (/[/,;]/.test(str(value))) return list;
    return list[0] || { raw: '', ok: false, kind: null, e164: '', pretty: '', converted: false, warn: 'Sin publicar' };
  }
  function normalizeWeb(v) {
      const s = str(v);
      if (!s || /[\s\\<>"']/.test(s) || s.startsWith('/')) return '';
      if (/^[a-z][a-z\d+.-]*:/i.test(s) && !/^https?:\/\/[^/]/i.test(s)) return '';
      try {
        const u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s);
        return !u.username && !u.password && /^(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z]{2,}$/i.test(u.hostname) ? u.href : '';
      } catch { return ''; }
    }
  function web(v) { return app.web?.links.web ? app.web.links.web(v) : normalizeWeb(v); }
  function email(v, site) {
    const address = str(v).toLowerCase();
    const ok = /^[a-z0-9_'+%-]+(?:[.a-z0-9_'+%-]*[a-z0-9_'+%-])?@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(address) && !address.includes('..');
    const domain = address.split('@')[1] || '';
    const host = site && web(site) ? new URL(web(site)).hostname.replace(/^www\./, '') : '';
    return { ok, address: ok ? address : '', personal: ok && /^(gmail|googlemail|hotmail|outlook|yahoo|live|icloud|msn|aol|protonmail|proton|me)\.(com|co|es|net|co\.uk|com\.co|com\.mx)$/i.test(domain),
      matchesWeb: !!(ok && host && (host === domain || host.endsWith('.' + domain))) };
  }
  function record(r) {
    const n = nit(r.rawNit ?? r.nit), numbers = phones(r.rawPhone ?? r.phone, r.dept), mail = email(r.rawEmail ?? r.email, r.web);
    const validPhones = numbers.filter(p => p.ok);
    const entries = [
      ['nit', 'NIT con dígito de verificación', !r.nit ? null : !n.ok ? false : n.supplied ? true : null, r.nit ? n.note : 'No publicado'],
      ['active', 'Empresa activa en SECOP II', r.active ?? null, r.active === true ? 'Activa según el registro consultado' : r.active === false ? 'Inactiva según SECOP II' : 'Sin confirmar'],
      ['phone', 'Teléfono con formato válido', numbers.length ? numbers.every(p => p.ok && !p.warn) : null, numbers.map(p => !p.ok ? 'Publicado: ' + p.raw + ' · formato no válido' : [p.pretty, p.converted && 'actualizado al formato 60X', p.warn || 'formato válido'].filter(Boolean).join(' · ')).join(' / ')],
      ['email', 'Correo', (r.rawEmail || r.email) ? mail.ok : null, mail.ok ? mail.personal ? 'Dominio de uso personal' : mail.matchesWeb ? 'El dominio coincide con el sitio web' : 'Formato válido · titular sin confirmar' : r.rawEmail ? 'Formato no válido' : 'Sin confirmar'],
      ['web', 'Sitio web', (r.rawWeb || r.web) ? !!web(r.rawWeb ?? r.web) : null, r.web ? 'URL publicada · titular sin confirmar' : r.rawWeb ? 'Formato no válido' : 'Sin confirmar'],
      ['address', 'Dirección publicada', r.address ? true : null, r.address || 'Sin confirmar']
    ];
    const count = [n.ok, r.active === true, validPhones.length, mail.ok, web(r.web), r.address].filter(Boolean).length;
    return { checks: entries.map(([id, label, ok, detail]) => ({ id, label, ok, detail: detail || 'Sin confirmar' })), completeness: count >= 5 ? 'alta' : count >= 3 ? 'media' : 'baja' };
  }
  app.verify = { nit, phone, phones, email, web, normalizeWeb, record };
})();
