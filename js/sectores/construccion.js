/* Construcción: obras, materiales y ferretería. */
PP.sector({
  id: 'construccion', nombre: 'Construcción', tamano: 'normal', ilustracion: 'construccion-casco',
  descripcion: 'Obras, materiales y ferretería',
  preguntas: [
    { id: 'tipo', texto: '¿Qué haces en construcción?', tipo: 'una', opciones: ['Construyo obras', 'Vendo materiales', 'Ferretería', 'Remodelaciones', 'Alquilo maquinaria'] },
    { id: 'compras', texto: '¿Qué compras más seguido?', tipo: 'varias', opciones: ['Cemento', 'Acero y varilla', 'Bloque y ladrillo', 'Herramientas', 'Transporte de materiales'] }
  ],
  // Bulto de cemento en Colombia = 50 kg.
  unidades: [['bulto', 50], ['und', null], ['m³', null], ['tonelada', 1000]],
  panelHoy: ['trm', 'clima_zona', 'festivos', 'inflacion'],
  escenarios: ['todo_junto_o_partes', 'flete', 'dolar'],
  recursos: ['rues', 'dian', 'transportadoras']
});
