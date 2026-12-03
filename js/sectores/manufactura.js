/* Manufactura e industria: fábricas, talleres y transformación. */
PP.sector({
  id: 'manufactura', nombre: 'Manufactura e industria', tamano: 'normal', ilustracion: 'manufactura-engranaje',
  descripcion: 'Fábricas, talleres y transformación',
  preguntas: [
    { id: 'tipo', texto: '¿Qué fabricas?', tipo: 'varias', opciones: ['Textiles y confección', 'Muebles', 'Plásticos', 'Metalmecánica', 'Alimentos procesados', 'Químicos'] },
    { id: 'compras', texto: '¿Qué compras más seguido?', tipo: 'varias', opciones: ['Materia prima', 'Repuestos', 'Empaques', 'Energía y combustible', 'Transporte'] }
  ],
  unidades: [['und', null], ['kg', 1], ['tonelada', 1000]],
  panelHoy: ['trm', 'inflacion', 'festivos', 'clima_zona'],
  escenarios: ['todo_junto_o_partes', 'dolar', 'flete'],
  recursos: ['rues', 'dian', 'transportadoras']
});
