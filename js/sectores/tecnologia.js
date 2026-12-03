/* Tecnología: software, hardware y soporte. */
PP.sector({
  id: 'tecnologia', nombre: 'Tecnología', tamano: 'normal', ilustracion: 'tecnologia-portatil',
  descripcion: 'Software, equipos y soporte',
  preguntas: [
    { id: 'tipo', texto: '¿Qué haces en tecnología?', tipo: 'varias', opciones: ['Desarrollo de software', 'Venta de equipos', 'Soporte técnico', 'Telecomunicaciones'] },
    { id: 'compras', texto: '¿Qué compras más seguido?', tipo: 'varias', opciones: ['Equipos importados', 'Licencias', 'Repuestos', 'Servicios en la nube'] }
  ],
  unidades: [['und', null], ['licencia', null], ['hora', null]],
  panelHoy: ['trm', 'inflacion', 'festivos'],
  escenarios: ['dolar', 'todo_junto_o_partes', 'ventas'],
  recursos: ['rues', 'dian', 'procolombia']
});
