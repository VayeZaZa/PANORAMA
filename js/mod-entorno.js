/* Panorama Pro · Entorno: indicadores PESTEL de Colombia en vivo y clima de la ciudad de la empresa. */
(function () {
  'use strict';
  const { h, icon, fmt } = PP;
  let sel = 'crecimiento', wxCity = null, companyId = null;
  const CARDS = [
    ['crecimiento', 'E', 'Económico', 'chart'], ['inflacion', 'E', 'Económico', 'dollar'], ['politico', 'P', 'Político', 'building'],
    ['social', 'S', 'Social', 'users'], ['tecnologico', 'T', 'Tecnológico', 'layers'], ['legal', 'L', 'Legal', 'file']
  ];

  PP.register({
    id: 'entorno', title: 'Colombia hoy', icon: 'globe', group: 'estrategia', order: 4, desc: 'PESTEL en vivo y clima', live: ['wb', 'wx', 'trm'],
    render(el) {
      const c = PP.co();
      if (companyId !== c.id || !PP.geo.byId(wxCity)) {
        companyId = c.id;
        wxCity = (PP.geo.byId(c.city) || PP.geo.CITIES[0]).id;
      }
      el.append(PP.hero({ title: 'Colombia hoy', text: 'Cifras del país y clima, explicadas para tu negocio.', art: PPArt.entorno,
        actions: [PP.btn('Actualizar datos', () => { PP.live.refreshAll(); Object.keys(PP.live.WB).forEach(k => PP.live.wb(k)); PP.live.weather(PP.geo.byId(wxCity)); PP.toast('Consultando fuentes…'); }, 'soft', 'refresh')] }));
      const grid = h('div', { class: 'grid g3' });
      CARDS.forEach(([k, letter, dim, ic]) => {
        const m = PP.live.WB[k], data = PP.live.wb(k), p = data.points;
        const last = p[p.length - 1], prev = p[p.length - 2];
        const card = h('button', { type: 'button', class: 'card kpi pestel' + (sel === k ? ' on' : ''), onclick: () => { sel = k; PP.render(); }, 'aria-pressed': String(sel === k) },
          h('div', { class: 'kpi-top' }, h('span', { class: 'bubble' }, h('b', { style: { fontFamily: 'var(--display)', fontSize: '17px' } }, letter)), h('div', null, h('div', null, m.name), h('div', { class: 'tiny faint' }, dim + ' · ' + m.unit))),
          h('div', { class: 'val' }, last ? fmt.num(last.value, 1) + ' %' : '—'),
          h('div', { class: 'sub' }, last && prev ? PP.delta(last.value - prev.value, ' pts', !!m.invert) : null, last ? h('span', null, 'Dato ' + last.date) : h('span', null, data.status)));
        if (p.length > 2) card.appendChild(PP.chart.spark(p.map(x => x.value), { cls: 'spark' }));
        grid.append(h('div', { class: 'pestel-cell' }, card, PP.live.citation(data)));
      });
      el.append(grid);
      // Detalle
      const m = PP.live.WB[sel], data = PP.live.wb(sel), p = data.points;
      const chart = h('div');
      el.append(h('div', { class: 'mt' }, PP.card(m.name + ' en Colombia', m.unit, h('div', null, chart, PP.live.citation(data)))));
      requestAnimationFrame(() => PP.chart.line(chart, { series: [{ name: m.name, values: p.map(x => ({ x: x.date, y: x.value })) }], yFmt: v => fmt.num(v, 1) + ' %', height: 240 }));
      if (p.length) {
        el.append(PP.exp.menu(() => ({
          file: 'colombia-' + sel, name: 'Serie', title: m.name + ' en Colombia',
          columns: [
            { label: 'Año', key: 'date' }, { label: m.unit, key: 'value', type: 'number' },
            { label: 'Indicador', key: () => m.name, width: 32 },
            { label: 'Código Banco Mundial', key: () => m.id },
            { label: 'Fuente', key: () => data.source, width: 30 },
            { label: 'Estado', key: () => data.status },
            { label: 'Fecha de consulta', key: () => PP.stamp(data.checked || data.fetchedAt) || String(data.checked || data.fetchedAt || ''), width: 26 }
          ], rows: p
        })));
      }
      // Clima
      const city = PP.geo.byId(wxCity), wx = PP.live.weather(city), wp = wx.points;
      const wchart = h('div');
      const citySel = h('select', { class: 'input', style: { width: 'auto' }, 'aria-label': 'Ciudad del pronóstico', onchange: e => { wxCity = e.target.value; PP.render(); } }, PP.geo.CITIES.map(x => h('option', { value: x.id, selected: x.id === wxCity }, x.name)));
      const rainy = wp.filter(x => x.value >= 10);
      el.append(h('div', { class: 'section-title' }, h('h2', null, 'Clima de los próximos 7 días'), citySel));
      el.append(h('div', { class: 'grid g-main' },
        PP.card('Lluvia diaria en ' + city.name, null, h('div', null, wchart, PP.live.citation(wx))),
        PP.card('Para tu operación', null, h('div', { class: 'stack' },
          h('div', { class: 'row', style: { gap: '6px', flexWrap: 'wrap' } }, wp.map(x => h('div', { style: { flex: '1 0 70px', padding: '10px', borderRadius: '12px', background: x.value >= 10 ? 'var(--info-bg)' : 'var(--surface-2)', textAlign: 'center' } },
            h('div', { class: 'tiny muted' }, new Date(x.date + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric' })), icon(x.value >= 10 ? 'rain' : 'sun'), h('div', { class: 'num small', style: { fontWeight: 700 } }, fmt.num(x.value, 1) + ' mm'), x.tmax != null ? h('div', { class: 'tiny muted' }, fmt.num(x.tmin, 0) + '° / ' + fmt.num(x.tmax, 0) + '°') : null))),
          h('div', { class: 'callout ' + (rainy.length || !wp.length ? 'warn' : 'good') }, icon(!wp.length ? 'info' : rainy.length ? 'rain' : 'check'), h('span', null, !wp.length ? 'Falta un pronóstico vigente para planificar despachos.' : rainy.length ? `${rainy.length} día(s) con lluvia de 10 mm o más. Protege la carga, evita despachos de mercancía sensible y avisa posibles retrasos.` : 'Se esperan menos de 10 mm de lluvia en cada día mostrado.'))))));
      requestAnimationFrame(() => wp.length ? PP.chart.bars(wchart, { labels: wp.map(x => x.date), xFmt: fmt.dateShort, series: [{ name: 'Lluvia (mm)', values: wp.map(x => x.value) }], colorFor: (i, s, v) => (v >= 10 ? 'var(--c3)' : 'color-mix(in oklab, var(--c3) 45%, var(--surface))'), yFmt: v => fmt.num(v) + ' mm', valueLabels: true, valueFmt: v => fmt.num(v, 1), height: 220 }) : wchart.append(h('p', { class: 'muted' }, 'Sin pronóstico disponible.')));
    }
  });
})();
