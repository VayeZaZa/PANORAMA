/* Panorama · ilustraciones de línea propias por sector (trazo oscuro + rellenos planos).
   Una distinta por sector: nunca el mismo dibujo para dos actividades. viewBox 0 0 120 120. */
(function () {
  'use strict';
  const S = 'stroke="#1B2B25" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"';
  const svg = body => `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
  PP.ILUSTRACIONES = {
    // Rama de café con hojas y cerezas
    'cafe-rama': svg(`<path ${S} fill="none" d="M18 100 C40 80 62 62 100 22"/>
      <path ${S} fill="#2F7D4F" d="M44 76 C30 74 22 62 24 50 C36 52 46 62 44 76Z"/><path ${S} fill="#8AD6C2" d="M66 56 C70 42 82 34 96 36 C94 50 82 58 66 56Z"/>
      <path ${S} fill="#2F7D4F" d="M78 42 C70 30 72 18 80 10 C88 20 88 32 78 42Z"/>
      <circle ${S} fill="#B3402F" cx="52" cy="80" r="6"/><circle ${S} fill="#B3402F" cx="62" cy="74" r="6"/><circle ${S} fill="#C98A1B" cx="56" cy="90" r="5.5"/><circle ${S} fill="#B3402F" cx="84" cy="52" r="5.5"/>`),
    // Mazorca de cacao abierta con semillas
    'cacao-mazorca': svg(`<path ${S} fill="#C98A1B" d="M60 12 C84 20 92 50 86 76 C80 100 66 110 60 110 C54 110 40 100 34 76 C28 50 36 20 60 12Z"/>
      <path ${S} fill="none" d="M60 14 V108 M46 22 C40 50 42 84 52 106 M74 22 C80 50 78 84 68 106"/>
      <path ${S} fill="#2F7D4F" d="M60 12 C58 6 62 2 68 4"/><ellipse ${S} fill="#EDE7D8" cx="100" cy="92" rx="7" ry="10"/><ellipse ${S} fill="#EDE7D8" cx="18" cy="94" rx="6" ry="9"/>`),
    // Racimo de plátano con hoja (agro en general)
    'agro-platano': svg(`<path ${S} fill="#8AD6C2" d="M22 30 C46 10 82 14 100 30 C80 34 52 40 22 30Z"/><path ${S} fill="none" d="M60 22 V40"/>
      <path ${S} fill="#C98A1B" d="M44 48 C38 70 46 92 64 100 C58 84 56 64 60 48Z"/><path ${S} fill="#C98A1B" d="M60 48 C60 70 70 90 88 94 C78 80 74 62 74 48Z"/>
      <path ${S} fill="#C98A1B" d="M74 48 C80 64 92 76 104 76 C96 64 90 54 88 46Z"/><path ${S} fill="#2F7D4F" d="M56 40 H80 V50 H56Z"/>`),
    // Toldo de tienda de barrio (comercio)
    'comercio-tienda': svg(`<path ${S} fill="#EDE7D8" d="M20 54 H100 V104 H20Z"/><path ${S} fill="#2C5B72" d="M14 34 H106 L100 54 H20Z"/>
      <path ${S} fill="#8AD6C2" d="M30 34 L28 54 M46 34 L45 54 M62 34 V54 M78 34 L79 54 M94 34 L96 54"/>
      <path ${S} fill="#FBF8F1" d="M30 66 H58 V88 H30Z"/><path ${S} fill="#C98A1B" d="M70 66 H90 V104 H70Z"/><circle fill="#1B2B25" cx="86" cy="86" r="2"/>`),
    // Engranaje y llave (manufactura)
    'manufactura-engranaje': svg(`<path ${S} fill="#8AD6C2" d="M60 22 l7 2 3 10 9 4 9-5 6 6-5 9 4 9 10 3 2 7-2 7-10 3-4 9 5 9-6 6-9-5-9 4-3 10-7 2-7-2-3-10-9-4-9 5-6-6 5-9-4-9-10-3-2-7 2-7 10-3 4-9-5-9 6-6 9 5 9-4 3-10Z"/>
      <circle ${S} fill="#EDE7D8" cx="60" cy="60" r="13"/><path ${S} fill="#C98A1B" d="M88 98 L104 114 M84 92 a8 8 0 1 0 8 -8"/>`),
    // Olla humeante (alimentos)
    'alimentos-olla': svg(`<path ${S} fill="none" d="M44 30 C40 22 48 18 44 10 M60 30 C56 22 64 18 60 10 M76 30 C72 22 80 18 76 10"/>
      <path ${S} fill="#2C5B72" d="M24 46 H96 V60 C96 86 80 100 60 100 C40 100 24 86 24 60Z"/><path ${S} fill="#EDE7D8" d="M18 46 H102"/>
      <path ${S} fill="none" d="M14 56 H24 M96 56 H106"/><path ${S} fill="#8AD6C2" d="M38 64 C46 70 74 70 82 64"/>`),
    // Maletín con documento (servicios profesionales)
    'servicios-maletin': svg(`<path ${S} fill="#C98A1B" d="M18 42 H102 V96 H18Z"/><path ${S} fill="none" d="M46 42 V32 H74 V42"/><path ${S} fill="none" d="M18 62 H102"/>
      <path ${S} fill="#EDE7D8" d="M52 56 H68 V68 H52Z"/><path ${S} fill="#FBF8F1" d="M70 16 H96 V40 H70Z"/><path ${S} fill="none" d="M76 24 H90 M76 31 H86"/>`),
    // Portátil con código (tecnología)
    'tecnologia-portatil': svg(`<path ${S} fill="#2C5B72" d="M26 28 H94 V78 H26Z"/><path ${S} fill="#EDE7D8" d="M14 78 H106 L98 92 H22Z"/>
      <path stroke="#8AD6C2" stroke-width="3.2" stroke-linecap="round" fill="none" d="M42 46 L34 54 L42 62 M78 46 L86 54 L78 62 M64 42 L56 66"/>`),
    // Casco y ladrillos (construcción)
    'construccion-casco': svg(`<path ${S} fill="#C98A1B" d="M14 104 H54 V90 H14Z M54 104 H94 V90 H54Z M34 90 H74 V76 H34Z"/>
      <path ${S} fill="#F2C46B" d="M50 56 C50 34 66 24 80 24 C96 24 108 36 108 56Z"/><path ${S} fill="#F2C46B" d="M44 56 H112 V62 H44Z"/><path ${S} fill="none" d="M78 24 V40"/>`),
    // Camión de estacas (transporte y logística)
    'logistica-camion': svg(`<path ${S} fill="#2C5B72" d="M10 44 H74 V84 H10Z"/><path ${S} fill="none" d="M22 44 V84 M34 44 V84 M46 44 V84 M58 44 V84"/>
      <path ${S} fill="#8AD6C2" d="M74 56 H96 L108 70 V84 H74Z"/><path ${S} fill="#FBF8F1" d="M80 60 H94 L100 70 H80Z"/>
      <circle ${S} fill="#1B2B25" cx="30" cy="88" r="9"/><circle ${S} fill="#1B2B25" cx="90" cy="88" r="9"/><circle fill="#EDE7D8" cx="30" cy="88" r="3"/><circle fill="#EDE7D8" cx="90" cy="88" r="3"/>`),
    // Balanza de plaza (otro sector / genérico)
    'otro-balanza': svg(`<path ${S} fill="none" d="M60 20 V96 M30 34 H90"/><path ${S} fill="#EDE7D8" d="M40 100 H80 L74 92 H46Z"/>
      <path ${S} fill="#8AD6C2" d="M16 62 H44 C44 72 38 76 30 76 C22 76 16 72 16 62Z"/><path ${S} fill="#C98A1B" d="M76 62 H104 C104 72 98 76 90 76 C82 76 76 72 76 62Z"/>
      <path ${S} fill="none" d="M30 34 L16 62 M30 34 L44 62 M90 34 L76 62 M90 34 L104 62"/><circle ${S} fill="#2C5B72" cx="60" cy="18" r="5"/>`),
    // Camioncito para el progreso
    'progreso-camion': svg(`<path ${S} fill="#2C5B72" d="M8 50 H74 V86 H8Z"/><path ${S} fill="#8AD6C2" d="M74 60 H98 L112 76 V86 H74Z"/><circle ${S} fill="#1B2B25" cx="30" cy="90" r="9"/><circle ${S} fill="#1B2B25" cx="94" cy="90" r="9"/>`)
  };
})();
