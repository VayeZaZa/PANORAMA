/* Comercio y retail: tiendas, mayoristas, importadores, tienda en línea. */
PP.sector({
  id: 'comercio', nombre: 'Comercio y retail', tamano: 'normal', ilustracion: 'comercio-tienda',
  descripcion: 'Tiendas, mayoristas e importadores',
  preguntas: [
    { id: 'tipo', texto: '¿Cómo vendes?', tipo: 'varias', opciones: ['Tienda física', 'Al por mayor', 'Por internet', 'Importo y distribuyo'] },
    { id: 'productos', texto: '¿Qué tipo de productos vendes?', tipo: 'varias', opciones: ['Ropa y calzado', 'Hogar', 'Tecnología', 'Alimentos y bebidas', 'Ferretería', 'Papelería'] },
    { id: 'compras', texto: '¿Qué compras más seguido?', tipo: 'varias', opciones: ['Mercancía para vender', 'Empaques y bolsas', 'Transporte', 'Importaciones'] }
  ],
  unidades: [['und', null], ['caja', null], ['paquete', null]],
  panelHoy: ['trm', 'festivos', 'clima_zona', 'inflacion'],
  escenarios: ['todo_junto_o_partes', 'dolar', 'ventas'],
  recursos: ['rues', 'dian', 'transportadoras']
});
