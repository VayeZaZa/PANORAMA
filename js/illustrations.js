/* Panorama Pro · ilustraciones planas (hojas, kraft y color de marca). Se adaptan al tema de cada empresa. */
(function () {
  'use strict';
  const leaves = `
    <ellipse class="il-g" cx="120" cy="160" rx="108" ry="14"/>
    <path class="il-l" d="M30 160C14 120 26 84 52 70c8 30 6 62-22 90Z"/>
    <path class="il-l2" d="M44 160c-2-26 8-46 26-56 4 22-6 42-26 56Z"/>
    <path class="il-l" d="M214 160c14-34 4-66-20-78-6 28-2 56 20 78Z"/>
    <path class="il-k" d="M200 160c2-20-6-36-20-44-4 18 2 32 20 44Z" opacity=".8"/>`;
  const svg = body => `<svg viewBox="0 0 240 180" xmlns="http://www.w3.org/2000/svg" role="img">${leaves}${body}</svg>`;

  window.PPArt = {
    envios: svg(`
      <rect class="il-k" x="58" y="64" width="34" height="30" rx="3"/><rect class="il-b" x="72" y="64" width="6" height="30" opacity=".7"/>
      <rect class="il-k2" x="66" y="40" width="26" height="24" rx="3"/><rect class="il-b" x="76" y="40" width="5" height="24" opacity=".7"/>
      <rect class="il-b" x="50" y="94" width="104" height="44" rx="8"/>
      <path class="il-bs" d="M154 104h26l18 20v14h-44z"/><path class="il-c" d="M162 110h16l11 13h-27z"/>
      <circle class="il-ink" cx="78" cy="142" r="12"/><circle class="il-c" cx="78" cy="142" r="5"/>
      <circle class="il-ink" cx="174" cy="142" r="12"/><circle class="il-c" cx="174" cy="142" r="5"/>
      <path class="il-a" d="M64 112h40" stroke-width="5" stroke-linecap="round" style="stroke:var(--accent)"/>`),
    divisas: svg(`
      <rect class="il-bs" x="70" y="52" width="108" height="64" rx="10" transform="rotate(-8 124 84)"/>
      <rect class="il-b" x="64" y="62" width="108" height="64" rx="10"/>
      <circle class="il-c" cx="118" cy="94" r="20"/><text x="118" y="102" text-anchor="middle" class="il-t">$</text>
      <ellipse class="il-k2" cx="168" cy="146" rx="26" ry="8"/><rect class="il-k" x="142" y="122" width="52" height="24"/><ellipse class="il-k" cx="168" cy="122" rx="26" ry="8"/>
      <ellipse class="il-k2" cx="168" cy="122" rx="18" ry="5"/>
      <path class="il-a-s" d="M44 58l12-14 10 8 16-20"/>`),
    proveedores: svg(`
      <rect class="il-c2" x="56" y="70" width="128" height="72" rx="6"/>
      <path class="il-b" d="M50 56h140l-8 22H58z"/>
      <path class="il-bs" d="M58 78c0 8 9 8 9 0 0 8 9 8 9 0 0 8 9 8 9 0 0 8 9 8 9 0 0 8 9 8 9 0 0 8 9 8 9 0 0 8 9 8 9 0 0 8 9 8 9 0 0 8 9 8 9 0 0 8 9 8 9 0 0 8 9 8 9 0 0 8 9 8 9 0 0 8 9 8 9 0"/>
      <rect class="il-k" x="72" y="100" width="34" height="42" rx="3"/><rect class="il-bs" x="120" y="98" width="48" height="26" rx="4"/>
      <circle class="il-a-f" cx="100" cy="122" r="3"/>
      <path class="il-ink-s" d="M126 112h36M126 118h22"/>`),
    inventario: svg(`
      <rect class="il-k" x="64" y="88" width="66" height="54" rx="4"/><rect class="il-b" x="92" y="88" width="10" height="20" opacity=".75"/>
      <path class="il-b" d="M97 128c0-14 6-22 18-24-1 12-7 20-18 24Zm0 0v10" opacity=".85"/>
      <rect class="il-k2" x="130" y="108" width="48" height="34" rx="4"/><rect class="il-b" x="150" y="108" width="8" height="12" opacity=".75"/>
      <rect class="il-k2" x="80" y="56" width="46" height="32" rx="4"/><rect class="il-b" x="99" y="56" width="8" height="12" opacity=".75"/>
      <path class="il-a-s" d="M150 62l6-12M164 70l12-6M140 56l-2-12"/>`),
    finanzas: svg(`
      <rect class="il-c2" x="52" y="42" width="136" height="100" rx="12"/>
      <rect class="il-bs" x="70" y="104" width="16" height="26" rx="3"/><rect class="il-bs" x="94" y="88" width="16" height="42" rx="3"/>
      <rect class="il-b" x="118" y="74" width="16" height="56" rx="3"/><rect class="il-b" x="142" y="60" width="16" height="70" rx="3"/>
      <path class="il-a-s" d="M70 96l26-16 24 6 38-30"/><circle class="il-a-f" cx="158" cy="56" r="4"/>
      <circle class="il-k" cx="186" cy="138" r="16"/><circle class="il-k2" cx="186" cy="138" r="10"/>`),
    escenarios: svg(`
      <rect class="il-ink" x="116" y="50" width="8" height="98" rx="3"/>
      <path class="il-b" d="M124 56h52l12 12-12 12h-52z"/><path class="il-k" d="M116 88H66L54 100l12 12h50z"/>
      <path class="il-bs" d="M124 116h40l10 9-10 9h-40z"/>
      <circle class="il-a-f" cx="120" cy="44" r="7"/>
      <path class="il-c-s" d="M136 68h28M70 100h34M134 125h20"/>`),
    riesgos: svg(`
      <path class="il-b" d="M120 36l50 18v34c0 30-22 50-50 58-28-8-50-28-50-58V54z"/>
      <path class="il-bs" d="M120 50l36 13v25c0 22-16 37-36 43z"/>
      <path class="il-c-s" style="stroke-width:9" d="m98 92 15 15 28-30"/>`),
    decisiones: svg(`
      <rect class="il-k" x="66" y="40" width="104" height="108" rx="8"/><rect class="il-c2" x="74" y="46" width="96" height="102" rx="6"/>
      <rect class="il-b" x="66" y="40" width="10" height="108" rx="3"/>
      <circle class="il-b" cx="96" cy="72" r="7"/><path class="il-ink-s" d="M110 72h44"/>
      <circle class="il-bs" cx="96" cy="96" r="7"/><path class="il-ink-s" d="M110 96h36"/>
      <circle class="il-k" cx="96" cy="120" r="7"/><path class="il-ink-s" d="M110 120h40"/>
      <circle class="il-b" cx="166" cy="134" r="16"/><path class="il-c-s" d="m158 134 6 6 10-11"/>`),
    entorno: svg(`
      <circle class="il-b" cx="120" cy="88" r="52"/>
      <path class="il-bs" d="M84 62c14 4 18 14 12 24s4 20 16 18 12 14 6 26c-22-2-40-20-42-42 0-10 3-19 8-26Zm52-22c12 4 22 12 28 24-10 2-20-2-24-8s-8-10-4-16Z"/>
      <path class="il-c-s" d="M70 88h100M120 36c16 16 16 88 0 104" opacity=".5"/>
      <path class="il-k" d="M160 126c4-20 18-28 34-28-2 18-14 28-34 28Z"/><path class="il-ink-s" d="M160 126l20-18"/>`),
    reportes: svg(`
      <rect class="il-k" x="86" y="36" width="88" height="112" rx="8" transform="rotate(6 130 92)"/>
      <rect class="il-c2" x="66" y="40" width="88" height="112" rx="8"/>
      <path class="il-k2" d="M134 40h20v20z"/>
      <rect class="il-b" x="80" y="58" width="44" height="8" rx="4"/>
      <rect class="il-bs" x="80" y="104" width="10" height="30" rx="2"/><rect class="il-b" x="96" y="92" width="10" height="42" rx="2"/><rect class="il-bs" x="112" y="112" width="10" height="22" rx="2"/><rect class="il-b" x="128" y="84" width="10" height="50" rx="2"/>
      <path class="il-ink-s" d="M80 76h52M80 84h36"/>
      <circle class="il-b" cx="160" cy="138" r="15"/><path class="il-c-s" d="M160 130v14m-6-6 6 6 6-6"/>`),
    ajustes: svg(`
      <path class="il-c2" d="M120 40c32 0 58 22 58 50 0 14-10 20-22 20h-14c-8 0-12 10-6 16 6 8 2 20-16 20-32 0-58-24-58-54s26-52 58-52Z"/>
      <circle class="il-b" cx="96" cy="72" r="9"/><circle class="il-k" cx="128" cy="62" r="9"/><circle class="il-a-f" cx="156" cy="80" r="9"/><circle class="il-bs" cx="88" cy="104" r="9"/>`),
    vacio: svg(`
      <rect class="il-k" x="82" y="76" width="76" height="62" rx="5"/><rect class="il-b" x="114" y="76" width="12" height="24" opacity=".7"/>
      <path class="il-k2" d="M82 76l-14-16h76l14 16z"/>
      <path class="il-b" d="M110 126c0-14 6-22 18-24-1 12-7 20-18 24Z" opacity=".85"/>`)
  };
})();
