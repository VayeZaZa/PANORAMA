/* Panorama · personajes y escena ilustrada de Escenarios (SVG plano, colores del tema). Solo dibujo, sin lógica de negocio. */
(function () {
  'use strict';
  const SKINS = ['#f1c7a3', '#d9a27a', '#b9805a', '#8d5a3b', '#e8b48e', '#6f4630'];
  const HAIRS = ['#2b1d14', '#5a3a22', '#141414', '#8a5a2b', '#3d2b1f', '#b7b0a6'];
  const SHIRTS = ['var(--c3)', 'var(--c2)', 'var(--c4)', 'var(--c5)', 'var(--c6)', 'var(--c1)'];

  const MOUTH = {
    feliz: '<path class="sa-mouth" d="M51 76q9 10 18 0"/><path class="sa-teeth" d="M53 77q7 6 14 0z"/>',
    tranquilo: '<path class="sa-mouth" d="M53 77q7 5 14 0"/>',
    preocupado: '<path class="sa-mouth" d="M53 80q7-5 14 0"/>',
    apuros: '<path class="sa-mouth" d="M52 82q8-9 16 0"/><path class="sa-drop" d="M86 52c-3 5-4 8-1 9.5s5-1.5 1-9.5z"/>'
  };
  const BROWS = {
    feliz: 'M46 58q5-4 10 0M64 58q5-4 10 0', tranquilo: 'M46 58h10M64 58h10',
    preocupado: 'M46 59l10-3M74 59l-10-3', apuros: 'M45 60l11-6M75 60l-11-6'
  };
  const face = (mood = 'tranquilo') => `
    <circle class="sa-eye" cx="51" cy="66" r="2.8"/><circle class="sa-eye" cx="69" cy="66" r="2.8"/>
    <path class="sa-brow" d="${BROWS[mood] || BROWS.tranquilo}"/>
    <circle class="sa-blush" cx="45" cy="74" r="4"/><circle class="sa-blush" cx="75" cy="74" r="4"/>
    ${MOUTH[mood] || MOUTH.tranquilo}`;

  const HAIR = {
    corto: c => `<path fill="${c}" d="M35 64c-2-20 10-32 25-32s28 10 25 32c-4-10-12-15-22-15-12 0-22 5-28 15z"/>`,
    largo: c => `<path fill="${c}" d="M34 92V62c0-20 11-31 26-31s26 11 26 31v30h-8V62c-6-8-14-12-24-12-6 0-12 3-14 8v34z"/>`,
    mono: c => `<path fill="${c}" d="M35 64c-2-20 10-32 25-32s28 10 25 32c-4-10-12-15-22-15-12 0-22 5-28 15z"/><circle fill="${c}" cx="60" cy="30" r="9"/>`,
    calvo: c => `<path fill="${c}" d="M36 66c-1-6 0-10 2-12M84 66c1-6 0-10-2-12" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`,
    rizos: c => `<g fill="${c}"><circle cx="42" cy="50" r="10"/><circle cx="54" cy="40" r="11"/><circle cx="68" cy="40" r="11"/><circle cx="79" cy="51" r="10"/><circle cx="36" cy="62" r="7"/><circle cx="84" cy="63" r="7"/></g>`
  };

  const EXTRA = {
    delantal: '<path class="sa-apron" d="M47 104h26v36H47z"/><path class="sa-apron-s" d="M47 104l-6-8M73 104l6-8"/><rect class="sa-apron-p" x="53" y="118" width="14" height="9" rx="2"/>',
    gorra: '<path class="sa-cap" d="M36 54c2-14 12-22 24-22s22 8 24 22z"/><path class="sa-cap" d="M78 52h18c2 0 2 4 0 4H80z"/>',
    caja: '<g transform="translate(62 104)"><rect class="il-k" width="40" height="30" rx="3"/><rect class="il-k2" x="17" width="6" height="30" opacity=".7"/></g><circle class="sa-skin-hand" cx="64" cy="122" r="6"/><circle class="sa-skin-hand" cx="100" cy="122" r="6"/>',
    bolsa: '<g transform="translate(84 106)"><path class="il-k" d="M2 8h22l-2 26H4z"/><path class="sa-strap" d="M7 9c0-8 12-8 12 0"/></g>',
    gafas: '<g class="sa-glasses"><circle cx="51" cy="66" r="7"/><circle cx="69" cy="66" r="7"/><path d="M58 66h4"/></g>',
    corbata: '<path class="sa-tie" d="M57 98h6l3 6-6 20-6-20z"/>',
    brazos: '<path class="sa-arms" d="M36 120c10-6 38-6 48 0" />'
  };

  /** Persona: {skin, hair, hairStyle, shirt, extras:[], mood} */
  function person(o = {}) {
    const skin = o.skin || SKINS[0], hc = o.hair || HAIRS[0];
    return `<g class="sa-person">
      ${o.hairStyle === 'largo' ? HAIR.largo(hc) : ''}
      <path fill="${o.shirt || SHIRTS[0]}" d="M28 140c0-30 13-44 32-44s32 14 32 44z"/>
      <rect fill="${skin}" x="53" y="82" width="14" height="16" rx="5"/>
      <circle fill="${skin}" cx="60" cy="64" r="24"/>
      <circle fill="${skin}" cx="36" cy="67" r="5"/><circle fill="${skin}" cx="84" cy="67" r="5"/>
      ${o.hairStyle && o.hairStyle !== 'largo' ? HAIR[o.hairStyle](hc) : o.hairStyle === 'largo' ? '<path fill="' + hc + '" d="M37 60c2-16 12-25 23-25s21 9 23 25c-6-8-14-11-23-11s-17 3-23 11z"/>' : HAIR.corto(hc)}
      ${face(o.mood)}
      ${(o.extras || []).map(e => EXTRA[e] || '').join('')}
    </g>`.replace(/sa-skin-hand"/g, `sa-skin-hand" fill="${skin}"`);
  }

  /* Personajes-objeto con cara */
  const objFace = (cx, cy, mood, s = 1) => `<g transform="translate(${cx - 60 * s} ${cy - 70 * s}) scale(${s})">${face(mood).replace(/<circle class="sa-blush"[^>]*>/g, '')}</g>`;
  const OBJECTS = {
    dolar: mood => `<circle class="sa-coin-r" cx="60" cy="74" r="44"/><circle class="sa-coin" cx="60" cy="70" r="44"/><circle class="sa-coin-in" cx="60" cy="70" r="35"/>
      <text class="sa-coin-t" x="60" y="56" text-anchor="middle">US$</text>${objFace(60, 84, mood, .8)}`,
    precio: mood => `<path class="sa-tag" d="M20 50l26-26h52a8 8 0 0 1 8 8v76a8 8 0 0 1-8 8H46L20 90z"/><circle class="sa-tag-h" cx="38" cy="70" r="6"/>
      <path class="sa-strap" d="M38 70C24 70 10 50 18 30"/>${objFace(74, 74, mood, .75)}`,
    camion: mood => `<rect class="il-b" x="4" y="50" width="70" height="56" rx="8"/><path class="il-bs" d="M74 64h22l18 20v22H74z"/><path class="il-c" d="M80 70h14l11 13H80z"/>
      <circle class="il-ink" cx="26" cy="110" r="12"/><circle class="il-c" cx="26" cy="110" r="5"/><circle class="il-ink" cx="94" cy="110" r="12"/><circle class="il-c" cx="94" cy="110" r="5"/>
      ${objFace(39, 80, mood, .6)}`,
    arriendo: mood => `<path class="il-k2" d="M10 64 60 22l50 42z"/><rect class="il-c2" x="20" y="60" width="80" height="62" rx="4"/><rect class="il-k" x="50" y="94" width="20" height="28" rx="2"/>
      ${objFace(60, 76, mood, .6)}`,
    clima: mood => `<path class="sa-cloud" d="M28 88a20 20 0 0 1 4-40 28 28 0 0 1 54-4 22 22 0 0 1 8 44z"/>
      <path class="sa-rain" d="M36 98l-5 12M58 98l-5 12M80 98l-5 12"/>${objFace(60, 66, mood, .6)}`
  };
  const PEOPLE = {
    cliente: { skin: SKINS[2], hair: HAIRS[1], hairStyle: 'largo', shirt: 'var(--c3)', extras: ['bolsa'] },
    proveedor: { skin: SKINS[3], hair: HAIRS[2], hairStyle: 'corto', shirt: 'var(--c2)', extras: ['gorra', 'caja'] },
    competidor: { skin: SKINS[4], hair: HAIRS[3], hairStyle: 'mono', shirt: 'var(--c5)', extras: ['gafas', 'corbata'] },
    duenio: { skin: SKINS[1], hair: HAIRS[0], hairStyle: 'rizos', shirt: 'var(--brand)', extras: ['delantal'] },
    asesor: { skin: SKINS[5], hair: HAIRS[5], hairStyle: 'calvo', shirt: 'var(--c6)', extras: ['gafas'] }
  };

  /** Personaje suelto: char ∈ cliente|proveedor|competidor|duenio|asesor|dolar|precio|camion|arriendo|clima */
  function character(char, mood = 'tranquilo', label = '') {
    const inner = OBJECTS[char] ? OBJECTS[char](mood) : person({ ...(PEOPLE[char] || PEOPLE.cliente), mood });
    return `<svg class="sa-char sa-${char}" viewBox="0 0 120 140" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label || char}"><ellipse class="il-g" cx="60" cy="136" rx="42" ry="5"/>${inner}</svg>`;
  }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : 0));
  const mini = (x, y, s, i, mood) => `<g class="sa-walk" style="animation-delay:${(i * 0.23).toFixed(2)}s" transform="translate(${x} ${y}) scale(${s})">${person({ skin: SKINS[i % 6], hair: HAIRS[(i + 2) % 6], hairStyle: ['corto', 'largo', 'rizos', 'mono', 'calvo'][i % 5], shirt: SHIRTS[i % 6], extras: i % 2 ? ['bolsa'] : [], mood })}</g>`;

  /**
   * Escena completa a partir de PP.scen.scene(): {mood, customers, truck, dollar, tag, rent, supplier, piggy}.
   * Devuelve una cadena SVG (viewBox 720×330).
   */
  let stageId = 0;
  function stage(d = {}) {
    const clipId = `sa-pclip-${++stageId}`;
    const mood = d.mood || 'tranquilo';
    const n = Math.round(clamp(d.customers, 0, 8));
    const custMood = (d.tag || 0) > 0.25 ? 'preocupado' : 'feliz';
    const truck = clamp(d.truck, -1, 1), dollar = clamp(d.dollar, -1, 1), tag = clamp(d.tag, -1, 1), rent = clamp(d.rent, -1, 1), piggy = clamp(d.piggy, 0, 1);
    const sky = { feliz: 'sa-sky-sun', tranquilo: 'sa-sky', preocupado: 'sa-sky-grey', apuros: 'sa-sky-storm' }[mood] || 'sa-sky';
    const supplier = clamp(d.supplier, -1, 1);
    let people = '';
    for (let i = 0; i < n; i++) people += mini(312 + i * 36, 168 + (i % 2) * 8, 0.62, i, custMood);
    const arrow = (x, y, v) => Math.abs(v) > 0.03 ? `<path class="${v > 0 ? 'sa-arrow-up' : 'sa-arrow-dn'}" d="${v > 0 ? `M${x} ${y + 24}V${y}m-8 8 8-8 8 8` : `M${x} ${y}v24m-8-8 8 8 8-8`}"/>` : '';
    const coinY = 120 - dollar * 70;
    const smoke = truck > 0.1 ? `<g class="sa-smoke"><circle cx="572" cy="226" r="${8 + truck * 10}"/><circle cx="552" cy="212" r="${6 + truck * 8}"/><circle cx="536" cy="198" r="${4 + truck * 6}"/></g>` : '';
    /* Letrero de gastos fijos (arriendo, nómina, servicios) colgado sobre el local */
    const rentStones = `<g class="sa-note" transform="translate(148 22)"><path class="sa-strap" d="M10 0v14M60 0v14"/><rect class="il-c" y="14" width="70" height="40" rx="5"/><path class="il-k2" d="M12 44l12-11 12 11v6H12z"/><rect class="il-k" x="20" y="44" width="8" height="6"/>${arrow(54, 20, rent)}</g>`;
    return `<svg class="sa-stage" viewBox="0 0 720 330" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Escena del negocio">
      <rect class="${sky}" width="720" height="330" rx="22"/>
      ${mood === 'feliz' ? '<g class="sa-sun"><circle cx="660" cy="56" r="26"/></g>' : ''}
      ${mood === 'apuros' || mood === 'preocupado' ? `<g class="sa-cloudy" transform="translate(-230 18)"><path class="sa-cloud" d="M600 82a16 16 0 0 1 3-32 22 22 0 0 1 43-3 17 17 0 0 1 6 35z"/>${mood === 'apuros' ? '<path class="sa-rain" d="M612 92l-4 10M630 92l-4 10M648 92l-4 10"/>' : ''}</g>` : ''}
      <path class="sa-hill" d="M0 250c120-40 260-40 380-10s230 20 340-20v110H0z"/>
      <rect class="sa-ground" y="262" width="720" height="68"/>
      <path class="sa-road" d="M0 296h720" />
      <!-- Tienda -->
      <g class="sa-shop">
        <rect class="il-c2" x="30" y="92" width="190" height="170" rx="6"/>
        <path class="il-b" d="M20 70h210l-10 34H30z"/>
        <path class="sa-awning" d="M30 104c0 12 18 12 18 0 0 12 18 12 18 0 0 12 18 12 18 0 0 12 18 12 18 0 0 12 18 12 18 0 0 12 18 12 18 0 0 12 18 12 18 0 0 12 18 12 18 0 0 12 18 12 18 0 0 12 18 12 18 0"/>
        <rect class="il-k" x="44" y="130" width="70" height="132" rx="4"/>
        <rect class="sa-window" x="128" y="130" width="78" height="60" rx="4"/>
        ${rentStones}
        <g transform="translate(36 132) scale(.72)">${person({ ...PEOPLE.duenio, mood })}</g>
      </g>
      <!-- Etiqueta de precio -->
      <g class="sa-swing" transform="translate(150 196) rotate(${(-tag * 14).toFixed(1)})"><path class="sa-tag" d="M0 0l14-14h40a5 5 0 0 1 5 5v36a5 5 0 0 1-5 5H14L0 18z" transform="scale(${(1 + tag * 0.35).toFixed(2)})"/><text class="sa-tag-t" x="34" y="12" text-anchor="middle">$</text></g>
      <!-- Proveedor con su caja -->
      <g class="sa-supplier" transform="translate(226 176) scale(.6)">${person({ ...PEOPLE.proveedor, mood: supplier > 0.15 ? 'tranquilo' : 'feliz' })}</g>
      ${arrow(300, 150, supplier)}
      <!-- Clientes -->
      <g class="sa-queue">${people}</g>
      <!-- Dólar flotante -->
      <g class="sa-float" transform="translate(470 ${coinY.toFixed(0)}) scale(.5)">${OBJECTS.dolar(dollar > 0.2 ? 'apuros' : dollar < -0.2 ? 'feliz' : 'tranquilo')}</g>
      ${dollar > 0.05 ? `<path class="sa-arrow-up" d="M500 ${coinY + 6}v-30m-10 10 10-10 10 10"/>` : dollar < -0.05 ? `<path class="sa-arrow-dn" d="M500 ${coinY + 60}v30m-10-10 10 10 10-10"/>` : ''}
      <!-- Camión -->
      ${smoke}
      <g class="sa-truck" transform="translate(${(600 - truck * 8).toFixed(0)} 196) scale(${(0.9 + Math.max(0, truck) * 0.25).toFixed(2)})">${OBJECTS.camion(truck > 0.2 ? 'preocupado' : 'feliz')}</g>
      <!-- Alcancía -->
      <g class="sa-piggy" transform="translate(300 34) scale(.9)">
        <ellipse class="sa-pig" cx="40" cy="38" rx="38" ry="30"/><circle class="sa-pig" cx="76" cy="34" r="10"/><path class="sa-pig" d="M22 12l6-12 10 10M8 60h12v10H8zM58 60h12v10H58z"/>
        <clipPath id="${clipId}"><ellipse cx="40" cy="38" rx="34" ry="26"/></clipPath>
        <rect class="sa-pig-fill" clip-path="url(#${clipId})" x="0" y="${(64 - piggy * 52).toFixed(0)}" width="80" height="60"/>
        <circle class="il-ink" cx="60" cy="28" r="2.6"/><rect class="sa-slot" x="32" y="8" width="18" height="4" rx="2"/>
        ${piggy <= 0 ? '<path class="sa-crack" d="M30 20l6 10-6 8 8 10"/>' : ''}
      </g>
    </svg>`;
  }

  /** Puntos tocables de la escena (coordenadas del viewBox 720×330) para cada variable. */
  function hotspots(d = {}) {
    const dollar = clamp(d.dollar, -1, 1);
    return { sales: [430, 190], price: [182, 200], usd: [495, 140 - dollar * 70], freight: [655, 238], cost: [262, 214], fixed: [183, 52] };
  }

  /** Alcancía suelta con nivel 0..1 (o rota si hay pérdida). */
  function piggyBank(level, broken = false) {
    const id = 'sa-pg-' + (++stageId);
    const l = clamp(level, 0, 1);
    return `<svg class="sa-piggybank" viewBox="0 0 100 86" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse class="il-g" cx="50" cy="82" rx="36" ry="4"/>
      <ellipse class="sa-pig" cx="48" cy="44" rx="40" ry="31"/><circle class="sa-pig" cx="86" cy="40" r="10"/><path class="sa-pig" d="M28 17l6-13 11 11M14 66h13v12H14zM62 66h13v12H62z"/>
      <clipPath id="${id}"><ellipse cx="48" cy="44" rx="35" ry="26"/></clipPath>
      <rect class="sa-pig-fill" clip-path="url(#${id})" x="0" y="${(70 - l * 52).toFixed(1)}" width="100" height="60"/>
      <circle class="il-ink" cx="68" cy="34" r="2.8"/><rect class="sa-slot" x="38" y="13" width="20" height="4" rx="2"/>
      ${broken ? '<path class="sa-crack" d="M40 22l7 11-7 9 9 12-5 8"/>' : ''}
    </svg>`;
  }

  window.PPScene = { character, stage, person, hotspots, piggyBank, SKINS, HAIRS };
})();
