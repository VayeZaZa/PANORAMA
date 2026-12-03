/* Transporte y logística: mensajería, bodegas y flota. */
PP.sector({
  id: 'logistica', nombre: 'Transporte y logística', tamano: 'normal', ilustracion: 'logistica-camion',
  descripcion: 'Mensajería, bodegas y flota',
  preguntas: [
    { id: 'tipo', texto: '¿Qué haces en transporte?', tipo: 'varias', opciones: ['Carga por carretera', 'Mensajería', 'Bodegaje', 'Transporte refrigerado', 'Mudanzas'] },
    { id: 'flota', texto: '¿Con qué vehículos trabajas?', tipo: 'varias', opciones: ['Motos', 'Furgones', 'Camiones sencillos', 'Tractomulas', 'Contrato terceros'] },
    { id: 'compras', texto: '¿Qué compras más seguido?', tipo: 'varias', opciones: ['Combustible', 'Llantas', 'Repuestos', 'Seguros', 'Peajes'] }
  ],
  unidades: [['kg', 1], ['tonelada', 1000], ['m³', null], ['viaje', null]],
  panelHoy: ['combustible', 'festivos', 'clima_zona', 'trm'],
  escenarios: ['flete', 'todo_junto_o_partes', 'ventas'],
  recursos: ['rndc', 'rues', 'dian']
});
