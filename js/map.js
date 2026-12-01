/* Panorama · mapa propio de Colombia (contornos de Natural Earth) con la ruta real encima. No necesita clave ni conexión. */
(function () {
  'use strict';
  const { h } = PP;
  const REF = ['bogota', 'medellin', 'cali', 'barranquilla', 'bucaramanga', 'cartagena', 'cucuta', 'pereira', 'pasto', 'villavicencio', 'neiva', 'monteria'];

  PP.map = function (el, { from, to, coords, height = 340 }) {
    PP.clear(el); el.classList.add('map'); el.style.height = height + 'px';
    const W = Math.max(260, el.clientWidth || 520), H = height;
    const pts = coords && coords.length ? coords : [[from.lon, from.lat], [to.lon, to.lat]];
    const lons = pts.map(p => p[0]).concat(from.lon, to.lon), lats = pts.map(p => p[1]).concat(from.lat, to.lat);
    const cx = (Math.min(...lons) + Math.max(...lons)) / 2, cy = (Math.min(...lats) + Math.max(...lats)) / 2;
    // grados → píxeles, dejando margen y un mínimo de contexto alrededor
    const k = Math.min((W - 110) / Math.max(2.6, Math.max(...lons) - Math.min(...lons)), (H - 110) / Math.max(2.6, Math.max(...lats) - Math.min(...lats)));
    const X = lon => W / 2 + (lon - cx) * k, Y = lat => H / 2 - (lat - cy) * k;
    const poly = r => { let d = ''; for (let i = 0; i < r.length; i += 2) d += (i ? 'L' : 'M') + X(r[i]).toFixed(1) + ' ' + Y(r[i + 1]).toFixed(1); return d + 'Z'; };
    const svg = h('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Mapa de la ruta de ${from.name} a ${to.name}` });
    const land = window.PP_COLOMBIA || { dept: [], near: [] };
    svg.append(h('path', { class: 'map-near', d: land.near.map(poly).join('') }), h('path', { class: 'map-dept', d: land.dept.map(poly).join('') }));
    if (from.id !== to.id) {
      const d = pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('');
      const real = coords && coords.length;
      svg.append(h('path', { d, class: 'route-halo' }), h('path', { d, class: 'route-line' + (real ? '' : ' est') }));
    }
    const taken = [[X(from.lon), Y(from.lat) - 46], [X(to.lon), Y(to.lat) - 46], [X(from.lon), Y(from.lat) - 25], [X(to.lon), Y(to.lat) - 25], [X(from.lon), Y(from.lat)], [X(to.lon), Y(to.lat)]];
    REF.forEach(id => {
      const c = PP.geo.byId(id); if (!c || c.id === from.id || c.id === to.id) return;
      const x = X(c.lon), y = Y(c.lat);
      if (x < 20 || x > W - 60 || y < 16 || y > H - 16 || taken.some(([a, b]) => Math.abs(a - x) < 70 && Math.abs(b - y) < 24)) return;
      taken.push([x, y]);
      svg.append(h('circle', { cx: x, cy: y, r: 3, class: 'map-dot' }), h('text', { x: x + 7, y: y + 4, class: 'map-city' }, c.name));
    });
    const pin = (c, cls, letter, other) => {
      const x = X(c.lon), y = Y(c.lat);
      // si el otro punto está justo encima, el nombre va debajo
      const below = other && Math.abs(X(other.lon) - x) < 80 && Y(other.lat) < y && y - Y(other.lat) < 60;
      svg.append(h('g', { class: 'pin ' + cls }, h('path', { d: `M${x} ${y}c-8-11-13-16-13-23a13 13 0 0 1 26 0c0 7-5 12-13 23z` }), h('text', { x, y: y - 19, 'text-anchor': 'middle', class: 'pin-letter' }, letter)),
        h('text', { x, y: below ? y + 18 : y - 42, 'text-anchor': 'middle', class: 'pin-label' }, c.name));
    };
    pin(from, 'a', 'A', to); if (from.id !== to.id) pin(to, 'b', 'B', from);
    el.append(svg, h('span', { class: 'map-credit' }, coords && coords.length ? 'Ruta: OSRM · © OpenStreetMap' : 'Línea de referencia'));
  };
})();
