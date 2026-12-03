/* Servicios profesionales: consultoría, salud, educación, turismo. */
PP.sector({
  id: 'servicios', nombre: 'Servicios profesionales', tamano: 'normal', ilustracion: 'servicios-maletin',
  descripcion: 'Consultoría, salud, educación y turismo',
  preguntas: [
    { id: 'tipo', texto: '¿Qué servicio ofreces?', tipo: 'una', opciones: ['Consultoría', 'Salud', 'Educación', 'Turismo y hoteles', 'Contabilidad y legal', 'Otro servicio'] },
    { id: 'compras', texto: '¿Qué compras más seguido?', tipo: 'varias', opciones: ['Equipos', 'Papelería', 'Software', 'Transporte', 'Insumos'] }
  ],
  unidades: [['hora', null], ['servicio', null], ['und', null]],
  panelHoy: ['trm', 'inflacion', 'festivos'],
  escenarios: ['ventas', 'dolar', 'todo_junto_o_partes'],
  recursos: ['rues', 'dian']
});
