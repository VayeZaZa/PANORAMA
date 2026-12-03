/* Otro sector: preguntas generales; el nombre lo escribe la persona. */
PP.sector({
  id: 'otro', nombre: 'Otro sector', tamano: 'texto', ilustracion: 'otro-balanza',
  descripcion: 'Escríbelo y adaptamos lo demás',
  preguntas: [
    { id: 'compras', texto: '¿Qué compras más seguido?', tipo: 'texto' },
    { id: 'vende', texto: '¿Qué vendes o qué servicio prestas?', tipo: 'texto' }
  ],
  unidades: [['und', null], ['kg', 1]],
  panelHoy: ['trm', 'festivos', 'clima_zona'],
  escenarios: ['todo_junto_o_partes', 'dolar', 'ventas'],
  recursos: ['rues', 'dian']
});
