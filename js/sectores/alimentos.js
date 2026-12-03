/* Alimentos y restaurantes: cocinas, panaderías, catering. */
PP.sector({
  id: 'alimentos', nombre: 'Alimentos y restaurantes', tamano: 'normal', ilustracion: 'alimentos-olla',
  descripcion: 'Cocinas, panaderías y catering',
  preguntas: [
    { id: 'tipo', texto: '¿Qué tipo de negocio tienes?', tipo: 'una', opciones: ['Restaurante', 'Panadería', 'Catering', 'Comidas rápidas', 'Procesador de alimentos'] },
    { id: 'compras', texto: '¿Qué compras más seguido?', tipo: 'varias', opciones: ['Harinas y granos', 'Carnes', 'Aceites', 'Frutas y verduras', 'Empaques para domicilio'] }
  ],
  unidades: [['kg', 1], ['bulto', 50], ['und', null], ['litro', null]],
  panelHoy: ['inflacion', 'festivos', 'clima_zona', 'trm'],
  escenarios: ['todo_junto_o_partes', 'ventas', 'flete'],
  recursos: ['invima', 'rues', 'dian']
});
