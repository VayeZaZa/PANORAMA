/* Agro en general: flores, banano, palma, ganadería, frutas. */
PP.sector({
  id: 'agro', nombre: 'Agro en general', tamano: 'grande', ilustracion: 'agro-platano',
  descripcion: 'Flores, banano, palma, ganadería y frutas',
  preguntas: [
    { id: 'cultivo', texto: '¿Qué produces?', tipo: 'varias', opciones: ['Flores', 'Banano o plátano', 'Palma', 'Ganadería', 'Frutas', 'Hortalizas'] },
    { id: 'zona', texto: '¿En qué departamento está tu operación?', tipo: 'departamento' },
    { id: 'compras', texto: '¿Qué compras más seguido?', tipo: 'varias', opciones: ['Fertilizantes', 'Semillas', 'Alimento para animales', 'Empaques', 'Transporte de carga'] }
  ],
  unidades: [['kg', 1], ['arroba', 12.5], ['bulto', 50], ['tonelada', 1000]],
  panelHoy: ['trm', 'clima_zona', 'festivos', 'inflacion'],
  escenarios: ['dolar', 'flete', 'todo_junto_o_partes'],
  recursos: ['ica', 'rues', 'procolombia']
});
