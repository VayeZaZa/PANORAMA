/* Panorama · registro de sectores. Cada sector vive en su propio archivo (js/sectores/<id>.js)
   y se agrega con PP.sector({...}). Agregar un sector nuevo = crear un archivo y cargarlo en index.html.
   Lo que define cada sector: preguntas del paso 3, unidades (con su equivalencia en kg cuando aplica),
   datos de «Hoy en Colombia», escenarios sugeridos, recursos oficiales e ilustración. */
(function () {
  'use strict';
  PP.paisajes = { bosque: 'Bosque', lavanda: 'Lavanda', laguna: 'Laguna', glaciar: 'Glaciar', anochecer: 'Anochecer', fresa: 'Fresa', atardecer: 'Atardecer', volcan: 'Volcán' };
  PP.entorno = empresa => {
    if (Object.hasOwn(PP.paisajes, empresa.paisaje)) return empresa.paisaje;
    return ({ cafe: 'atardecer', cacao: 'bosque', agro: 'laguna', comercio: 'atardecer', manufactura: 'volcan', alimentos: 'fresa', servicios: 'lavanda', tecnologia: 'anochecer', construccion: 'atardecer', logistica: 'glaciar' })[empresa.sector] || 'lavanda';
  };
  PP.fondoEntorno = empresa => 'url("assets/entornos/' + PP.entorno(empresa) + '.jpg")';
  PP.SECTOR_CFG = {};
  PP.sector = cfg => { PP.SECTOR_CFG[cfg.id] = cfg; return cfg; };
  PP.sectorCfg = id => PP.SECTOR_CFG[id] || PP.SECTOR_CFG.otro;

  // Qué muestra cada dato de «Hoy en Colombia» (la fuente se cita donde se muestra).
  PP.PANEL_HOY = {
    trm: 'Dólar del día (TRM)', clima_zona: 'Clima de tu zona', festivos: 'Próximos festivos',
    precio_cafe: 'Precio interno del café', precio_cacao: 'Precio del cacao', combustible: 'Precio del combustible', inflacion: 'Inflación'
  };
  // Escenarios del laboratorio (id de plantilla en mod-lab.js) con su pregunta.
  PP.ESCENARIOS_SECTOR = {
    todo_junto_o_partes: ['volumen', '¿Compro todo junto o por partes?'],
    dolar: ['dolar', '¿Y si cambia el dólar?'],
    flete: ['flete', '¿Y si sube el flete o cambio de ruta?'],
    ventas: ['ventas', '¿Y si vendo menos de lo esperado?'],
    dolar_vs_carga: ['cafe', 'Dólar, precio de la carga y cosecha'],
    lluvias_rendimiento: ['cafe', '¿Y si la cosecha rinde menos por lluvias?'],
    cacao_forma: ['cacao', '¿Vendo en baba, seco o transformado?']
  };
  // Recursos oficiales (enlaces verificados).
  PP.RECURSOS = {
    fnc: ['Federación Nacional de Cafeteros', 'https://federaciondecafeteros.org/wp/estadisticas-cafeteras/'],
    fedecacao: ['Fedecacao', 'https://www.fedecacao.com.co/'],
    rues: ['RUES · verificar empresas', 'https://www.rues.org.co/'],
    dian: ['DIAN', 'https://www.dian.gov.co/'],
    ica: ['ICA', 'https://www.ica.gov.co/'],
    invima: ['INVIMA', 'https://www.invima.gov.co/'],
    rndc: ['RNDC · Ministerio de Transporte', 'https://rndc.mintransporte.gov.co/'],
    procolombia: ['ProColombia', 'https://procolombia.co/'],
    transportadoras: ['Transportadoras nacionales', '#/envios']
  };
})();
