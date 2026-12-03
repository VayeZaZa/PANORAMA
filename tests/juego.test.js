const assert = require('node:assert/strict');
const { test } = require('node:test');

globalThis.PP = {};
require('../js/net.js');
const { nivel, insignias, misiones } = globalThis.PP.juego;

test('nivel aplica los umbrales y calcula el progreso dentro de cada tramo', () => {
  const thresholds = [
    [0, 'semilla', 'Semilla'],
    [50, 'brote', 'Brote'],
    [150, 'planta', 'Planta'],
    [400, 'arbol', 'Árbol'],
    [1000, 'bosque', 'Bosque']
  ];
  for (const [i, [min, id, nombre]] of thresholds.entries()) {
    const next = thresholds[i + 1];
    assert.deepEqual(nivel(min), {
      id, nombre, min,
      siguiente: next ? { nombre: next[2], min: next[0] } : null,
      pct: next ? 0 : 100
    });
    if (next) {
      assert.equal(nivel(next[0] - 1).id, id);
      assert.equal(nivel((min + next[0]) / 2).pct, 50);
    }
  }
  assert.deepEqual(nivel(-1), nivel(0));
  assert.deepEqual(nivel(2000), nivel(1000));
});

test('cada insignia tiene un umbral independiente', () => {
  const thresholds = [
    ['members', 2, 'Primer equipo'],
    ['connections', 3, 'Conector'],
    ['comments', 5, 'Buen vecino'],
    ['posts', 5, 'Voz de la red'],
    ['tasksDone', 10, 'Manos a la obra'],
    ['files', 5, 'Archivista'],
    ['invites', 3, 'Anfitrión']
  ];
  assert.equal(insignias({}).length, thresholds.length);
  for (const [field, min, nombre] of thresholds) {
    assert.ok(insignias({ [field]: min - 1 }).every(badge => !badge.lograda));
    const earned = insignias({ [field]: min }).filter(badge => badge.lograda);
    assert.equal(earned.length, 1);
    assert.equal(earned[0].nombre, nombre);
    assert.ok(earned[0].id && earned[0].desc && earned[0].icon);
  }
});

test('misiones devuelve las siete rutas, recompensas y estados de avance', () => {
  const pending = misiones({}, null, null);
  assert.deepEqual(pending.map(m => [m.titulo, m.puntos, m.ir]), [
    ['Completa tu perfil', 15, '#/perfil'],
    ['Invita a tu equipo', 20, '#/equipo'],
    ['Haz visible tu empresa en la red', 0, '#/red'],
    ['Conecta con una empresa', 15, '#/red'],
    ['Publica en el muro', 5, '#/red'],
    ['Comparte un informe', 3, '#/equipo'],
    ['Completa una tarea', 5, '#/equipo']
  ]);
  assert.equal(new Set(pending.map(m => m.id)).size, 7);
  assert.ok(pending.every(m => m.hecha === false));
  const profile = { name: 'Ana', cargo: 'Editora', bio: 'Mi perfil', avatar: { skin: 0 } };
  const stats = { invites: 1, connections: 1, posts: 1, files: 1, tasksDone: 1 };
  assert.ok(misiones(stats, profile, { visible: true }).every(m => m.hecha === true));
  assert.equal(misiones(stats, { ...profile, avatar: null }, { visible: false })[0].hecha, false);
});
