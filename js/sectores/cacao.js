/* Sector Cacao: productores, centros de acopio y chocolatería. */
PP.sector({
  id: 'cacao', nombre: 'Cacao', tamano: 'grande', ilustracion: 'cacao-mazorca',
  descripcion: 'Productores, centros de acopio y chocolatería',
  preguntas: [
    { id: 'rol', texto: '¿Qué haces con el cacao?', tipo: 'una', opciones: ['Cultivo y vendo', 'Centro de acopio', 'Fermento y seco', 'Hago chocolate', 'Exporto'] },
    { id: 'forma', texto: '¿Cómo vendes tu cacao?', tipo: 'varias', opciones: ['En baba', 'Seco', 'Transformado (pasta, chocolate)'] },
    { id: 'compras', texto: '¿Qué compras más seguido?', tipo: 'varias', opciones: ['Fertilizantes', 'Costales', 'Herramientas', 'Transporte de carga', 'Insumos de chocolatería'] }
  ],
  unidades: [['kg', 1], ['arroba', 12.5], ['tonelada', 1000]],
  panelHoy: ['trm', 'precio_cacao', 'clima_zona', 'festivos'],
  escenarios: ['cacao_forma', 'dolar', 'todo_junto_o_partes'],
  recursos: ['fedecacao', 'rues', 'ica']
});
