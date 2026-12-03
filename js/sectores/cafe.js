/* Sector Café: caficultores, cooperativas, trilla y exportación. */
PP.sector({
  id: 'cafe', nombre: 'Café', tamano: 'grande', ilustracion: 'cafe-rama',
  descripcion: 'Caficultores, cooperativas, trilla y exportación',
  preguntas: [
    { id: 'rol', texto: '¿Qué haces en el café?', tipo: 'una', opciones: ['Cultivo y vendo', 'Cooperativa', 'Trilladora', 'Exporto', 'Compro café'] },
    { id: 'zona', texto: '¿En qué departamento está tu operación?', tipo: 'departamento' },
    { id: 'compras', texto: '¿Qué compras más seguido?', tipo: 'varias', opciones: ['Fertilizantes', 'Sacos y empaques', 'Maquinaria y repuestos', 'Combustible', 'Transporte de carga'] }
  ],
  // Equivalencias usadas en el sector cafetero colombiano: carga = 125 kg, arroba = 12,5 kg, saco de exportación = 70 kg.
  unidades: [['kg', 1], ['carga', 125], ['arroba', 12.5], ['saco', 70]],
  panelHoy: ['trm', 'precio_cafe', 'clima_zona', 'festivos'],
  escenarios: ['dolar_vs_carga', 'lluvias_rendimiento', 'todo_junto_o_partes'],
  recursos: ['fnc', 'rues', 'transportadoras']
});
