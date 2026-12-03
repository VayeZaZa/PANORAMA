/* Panorama · tema por sector: colores, paisaje y dibujo propios de cada actividad, más la tarjeta «Tu sector».
   De dónde sale cada cosa:
   - Tema (colores y paisaje), indicadores, obligaciones y riesgos: perfil del sector (PP.kb), que viene incluido en la
     app (js/sectores/datos.js) y se actualiza desde Supabase (tabla sector_profiles) cuando la persona tiene sesión.
   - Dibujo, preguntas y recursos oficiales: js/sectores/<id>.js.
   - Lo que elige la empresa (paisaje propio, respuestas): se guarda en la empresa y viaja a la nube con sus datos. */
(function () {
  'use strict';
  const { h, icon, fmt } = PP;
  const BASE = { nombre: 'Panorama', color: '#285c49', acento: '#c99a5b', paisaje: 'lavanda' };

  const nombreSector = id => PP.SECTORS.find(s => s[0] === id)?.[1] || PP.kb?.forSector(id)?.nombre || 'Tu sector';
  const temaSector = id => ({ ...BASE, ...(PP.kb?.forSector(id)?.tema || {}) });

  /** Tema de una empresa: el de su sector, con el paisaje que ella haya elegido. */
  function of(c) {
    const t = temaSector(c?.sector);
    const paisaje = Object.hasOwn(PP.paisajes, c?.paisaje) ? c.paisaje : t.paisaje;
    const cfg = PP.sectorCfg(c?.sector);
    const id = PP.SECTOR_CFG[c?.sector] ? c.sector : 'otro';
    // Ilustraciones en el estilo de Panorama (generadas para cada sector) y marco del chat al estilo Kordia.
    return { ...t, paisaje, ilustracion: PP.ILUSTRACIONES[cfg.ilustracion] || '', cfg, imagen: 'assets/sectores/' + id + '.webp', marcoChat: 'assets/sectores/chat/' + id + '.webp' };
  }

  /** Ilustración del sector; si la imagen no carga, se usa el dibujo de línea del sector. */
  function portada(c, cls = 'sx-portada') {
    const t = of(c);
    const img = h('img', { class: cls, src: t.imagen, alt: 'Ilustración del sector ' + nombreSector(c.sector), width: 1536, height: 1024, decoding: 'async' });
    img.addEventListener('error', () => img.replaceWith(banner(c)), { once: true });
    return img;
  }
  // Ruta completa: dentro de una variable CSS, una ruta relativa se resolvería desde la carpeta css/.
  const abs = p => new URL(p, document.baseURI).href;
  const fondo = paisaje => 'url("' + abs('assets/entornos/' + paisaje + '.jpg') + '")';

  /** Portada del Inicio: paisaje del sector con su dibujo encima. */
  function banner(c) {
    const t = of(c);
    return h('div', { class: 'sx-banner', style: { backgroundImage: fondo(t.paisaje) }, role: 'img', 'aria-label': 'Paisaje ' + PP.paisajes[t.paisaje] + ' · ' + nombreSector(c.sector) },
      h('span', { class: 'sx-banner-art', html: t.ilustracion }),
      h('span', { class: 'sx-banner-tag' }, nombreSector(c.sector)));
  }

  /** Selector de paisaje (miniaturas). */
  function picker(current, onPick) {
    const box = h('div', { class: 'sx-paisajes', role: 'radiogroup', 'aria-label': 'Paisaje de fondo' });
    const draw = sel => {
      PP.clear(box);
      Object.entries(PP.paisajes).forEach(([id, name]) => box.append(h('button', {
        type: 'button', class: 'sx-paisaje', role: 'radio', 'aria-checked': String(id === sel), title: name, style: { backgroundImage: fondo(id) },
        onclick: () => { draw(id); onPick(id); }
      }, h('span', null, name))));
    };
    draw(current);
    return box;
  }

  /** Muestra de la paleta de un sector, para usarla en el registro y en Ajustes. */
  const swatch = sector => { const t = temaSector(sector); return h('span', { class: 'sx-swatch', style: { background: `linear-gradient(135deg, ${t.color} 60%, ${t.acento} 60%)` }, 'aria-hidden': 'true' }); };

  function valor(r) {
    if (!r || r.missing) return null;
    if (r.fmt === 'pct') return fmt.pct(r.value);
    if (r.fmt === 'money') return fmt.cop(r.value);
    if (r.fmt === 'days') return fmt.num(r.value) + ' días';
    return fmt.num(r.value);
  }

  /** Lista de indicadores del sector con su valor calculado (o qué falta para calcularlo). */
  function indicadores() {
    return (PP.kb.current().indicadores || []).map(ind => {
      const r = PP.kb.calc(ind.id);
      return { nombre: ind.nombre, formula: ind.formula, valor: valor(r), falta: r?.missing || '' };
    });
  }

  /** Tarjeta «Tu sector» del Inicio. */
  function card(c) {
    const t = of(c), cfg = t.cfg, on = new Set(c.modules), d = PP.db();
    const body = h('div', { class: 'sx-card-body' });
    const el = h('section', { class: 'card sx-card b-12' },
      h('header', { class: 'sx-card-head', style: { '--sx-paisaje': fondo(t.paisaje) } },
        h('span', { class: 'sx-card-art', html: t.ilustracion, 'aria-hidden': 'true' }),
        h('div', null, h('span', { class: 'kicker' }, 'Hecho para tu sector'), h('h3', null, nombreSector(c.sector)), h('small', { class: 'muted' }, cfg.descripcion || ''))),
      body);

    function draw() {
      const p = PP.kb.forSector(c.sector);
      PP.clear(body);
      const cols = [];
      const inds = indicadores();
      if (inds.length) cols.push(h('div', { class: 'sx-col' }, h('h4', null, 'Tus indicadores'),
        h('ul', { class: 'sx-inds' }, inds.map(i => h('li', { title: i.formula }, h('span', null, i.nombre), i.valor ? h('b', { class: 'num' }, i.valor) : h('small', { class: 'muted' }, i.falta))))));

      const compras = (c.respuestas?.compras?.length ? c.respuestas.compras : (cfg.preguntas || []).find(q => q.id === 'compras')?.opciones || []).filter(x => typeof x === 'string' && x.trim());
      if (compras.length && on.has('proveedores')) cols.push(h('div', { class: 'sx-col' }, h('h4', null, 'Buscar proveedores de'),
        h('div', { class: 'chips' }, compras.slice(0, 6).map(x => h('button', { type: 'button', class: 'chip', onclick: () => PP.goWith('proveedores', { search: x.toLowerCase() }) }, icon('search', 'sm'), x))),
        h('small', { class: 'muted' }, 'Empresas registradas en SECOP II, con su página web y forma de contacto.')));

      const recursos = (cfg.recursos || []).map(k => PP.RECURSOS[k]).filter(Boolean);
      const obligaciones = p.obligaciones || [];
      if (obligaciones.length || recursos.length) cols.push(h('div', { class: 'sx-col' }, h('h4', null, 'Obligaciones y entidades'),
        h('ul', { class: 'sx-links' },
          obligaciones.slice(0, 4).map(o => h('li', null, h('a', { href: o.fuente.url, target: '_blank', rel: 'noopener noreferrer', title: o.para_que }, o.nombre), h('small', { class: 'muted' }, ' · ' + o.fuente.nombre))),
          recursos.map(([n, url]) => h('li', null, url.startsWith('#') ? h('a', { href: url }, n) : h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, n))))));

      const propios = new Set(d.risks.map(r => PP.web.norm(r.title)));
      const riesgos = (p.riesgos || []).filter(r => !propios.has(PP.web.norm(r)));
      if (riesgos.length && on.has('riesgos')) cols.push(h('div', { class: 'sx-col' }, h('h4', null, 'Riesgos comunes en tu sector'),
        h('ul', { class: 'sx-risks' }, riesgos.slice(0, 4).map(r => h('li', null, h('span', null, r),
          h('button', { type: 'button', class: 'linkbtn', onclick: () => { PP.upsert('risks', { title: r, category: 'Sector', prob: 3, impact: 3, owner: '', mitigation: '', status: 'abierto', review: PP.addDays(PP.today(), 30) }); PP.toast('Agregado a tus riesgos'); draw(); } }, 'Agregar'))))));

      body.append(h('div', { class: 'sx-cols' }, cols),
        PP.source({ name: 'Perfil del sector ' + nombreSector(c.sector) + (p.ciiu?.length ? ' · CIIU ' + p.ciiu.map(x => x.codigo).join(', ') : ''), kind: 'oficial' }));
    }
    draw();
    // Al cargar los perfiles de la nube (si hay sesión) se vuelve a dibujar con lo más reciente.
    PP.kb.load().then(() => { if (el.isConnected) draw(); }).catch(() => {});
    return el;
  }

  /** Recuadros de precio para el Inicio (café y cacao), según el «Hoy en Colombia» del sector.
      Cada uno: { title, badge, nodes(box), chart(box) }. Nunca se muestra un precio inventado: si no hay dato, se dice. */
  function precios(c) {
    const panel = PP.sectorCfg(c.sector).panelHoy || [];
    const out = [];
    const monthTxt = p => p ? fmt.month(p.date) : '';
    const intl = key => {
      const d = PP.live.commodity(key), last = d.points.at(-1), copKg = PP.live.commodityCopKg(key);
      const usd = last ? (key === 'cafe' ? fmt.num(last.value, 1) + ' ¢US$/lb' : 'US$' + fmt.num(last.value) + '/t') : '';
      const tp = PP.live.trm().points.at(-1);
      const trmTxt = tp ? 'con la TRM del ' + fmt.dateShort(tp.date) + ' (' + fmt.cop(tp.value) + ')' : '';
      return { d, last, copKg, usd, trmTxt };
    };
    const chart = (key, color) => box => {
      const pts = PP.live.commodity(key).points.slice(-12);
      if (pts.length > 2) PP.chart.line(box, { series: [{ name: PP.live.IMF[key].unit, values: pts.map(p => ({ x: p.date + '-01', y: p.value })), color }], yFmt: v => fmt.num(v), xFmt: x => fmt.month(x.slice(0, 7)).split(' ')[0], height: 120 });
    };
    const imfCite = d => PP.source({ name: 'FMI · precios internacionales (' + PP.live.IMF[d === 'cafe' ? 'cafe' : 'cacao'].name + ')', url: 'https://www.imf.org/en/Research/commodity-prices', date: PP.live.commodity(d).status === 'en vivo' ? 'consultado ' + PP.stamp(PP.live.commodity(d).fetchedAt) : PP.live.commodity(d).fetchedAt ? 'dato guardado del ' + PP.stamp(PP.live.commodity(d).fetchedAt) : 'sin conexión', kind: 'oficial' });

    if (panel.includes('precio_cafe')) {
      const f = PP.live.cafeInterno(), carga = f.points.at(-1), i = intl('cafe');
      out.push({
        title: 'Precio del café', badge: carga ? PP.badge('Federación', 'good') : PP.badge('Referencia', 'info'),
        nodes: box => [
          carga ? h('div', { class: 'big-num' }, fmt.cop(carga.value)) : null,
          carga ? h('p', { class: 'tiny muted', style: { margin: '0 0 6px' } }, 'Precio interno de referencia por carga de 125 kg de café pergamino seco (' + fmt.cop(carga.value / 125) + ' por kg).') :
            h('p', { class: 'small', style: { margin: '0 0 6px' } }, h('a', { href: f.endpoint, target: '_blank', rel: 'noopener noreferrer' }, 'Ver el precio interno de hoy en la Federación'), h('span', { class: 'muted' }, ' · se actualiza a diario')),
          Number.isFinite(i.copKg) ? h('p', { class: 'small', style: { margin: '0 0 6px' } }, h('b', null, 'Internacional: ' + fmt.cop(i.copKg) + ' por kg'), h('span', { class: 'muted' }, ' · ' + i.usd + ' en ' + monthTxt(i.last) + ', ' + i.trmTxt)) : null,
          box,
          carga ? PP.source({ name: 'Federación Nacional de Cafeteros', url: f.endpoint, date: f.status === 'en vivo' ? 'consultado ' + PP.stamp(f.fetchedAt) : 'dato guardado del ' + PP.stamp(f.fetchedAt), kind: 'oficial' }) : null,
          i.last ? imfCite('cafe') : null].filter(Boolean),
        chart: chart('cafe', 'var(--brand)')
      });
    }
    if (panel.includes('precio_cacao')) {
      const i = intl('cacao');
      out.push({
        title: 'Precio del cacao', badge: PP.badge('Internacional', 'info'),
        nodes: box => [
          h('div', { class: 'big-num' }, Number.isFinite(i.copKg) ? fmt.cop(i.copKg) : '—'),
          h('p', { class: 'tiny muted', style: { margin: '0 0 6px' } }, Number.isFinite(i.copKg) ? 'Por kg de cacao en grano: ' + i.usd + ' en ' + monthTxt(i.last) + ', convertido ' + i.trmTxt + '. El precio al productor en Colombia suele ser menor.' : 'Cargando el precio internacional… Si no hay internet, aparece cuando vuelva la conexión.'),
          h('p', { class: 'small', style: { margin: '0 0 6px' } }, h('a', { href: 'https://www.fedecacao.com.co/', target: '_blank', rel: 'noopener noreferrer' }, 'Ver el precio de compra en Fedecacao')),
          box, i.last ? imfCite('cacao') : null].filter(Boolean),
        chart: chart('cacao', 'var(--brand)')
      });
    }
    return out;
  }

  /** Hojas de Excel del sector: indicadores con su valor y obligaciones con su fuente. */
  function hojas(c) {
    const p = PP.kb.forSector(c.sector);
    const sheets = [{ name: 'Tu sector', title: 'Indicadores de ' + nombreSector(c.sector), subtitle: 'Calculados con los registros de ' + c.name,
      columns: [{ label: 'Indicador', key: 'nombre', width: 32 }, { label: 'Valor', key: x => x.valor || '', width: 20 }, { label: 'Cómo se calcula', key: 'formula', width: 50 }, { label: 'Qué falta', key: 'falta', width: 40 }],
      rows: indicadores() }];
    if (p.obligaciones?.length) sheets.push({ name: 'Obligaciones', title: 'Obligaciones frecuentes · ' + nombreSector(c.sector),
      columns: [{ label: 'Obligación', key: 'nombre', width: 40 }, { label: 'Para qué', key: 'para_que', width: 60 }, { label: 'Entidad', key: x => x.fuente.nombre, width: 20 }, { label: 'Enlace', key: x => x.fuente.url, width: 50 }],
      rows: p.obligaciones });
    return sheets;
  }

  /** Unidades de medida del sector: [[nombre, kg o null]], p. ej. café: carga = 125 kg. */
  const unidades = c => PP.sectorCfg(c?.sector).unidades || [['und', null], ['kg', 1]];
  const kgDe = (c, unit) => (unidades(c).find(([n]) => n === String(unit || '').trim().toLowerCase()) || [])[1] ?? null;

  PP.tema = { abs, portada, unidades, kgDe, of, temaSector, nombreSector, banner, picker, swatch, card, hojas, fondo, precios };
})();
