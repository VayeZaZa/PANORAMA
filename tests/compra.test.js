'use strict';

const assert = require('node:assert/strict');

globalThis.window = globalThis;
globalThis.PP = {
  db: () => ({}),
  live: { trmNow: () => 4000 },
  geo: { roadKm: () => 300 },
  fmt: { num: x => String(x) }
};
require('../js/compra-engine.js');

const { precioUnitario, costoOferta, ranking, puntoCambio, avisoEscala, frase } = PP.compra;
const oferta = {
  moneda: 'COP',
  escalas: [{ desde: 100, precio: 1000 }, { desde: 500, precio: 900 }],
  origen: 'bogota', iva: 19, pesoUnitKg: 0.5, volUnitM3: 0.004, entregaDias: 2
};
const local = { destino: 'bogota' };

// 400 unidades usan el primer tramo. Para llegar a 500 faltan 100 unidades.
assert.deepEqual(precioUnitario(oferta, 400), {
  precio: 1000, tramo: { desde: 100, precio: 1000 }, siguiente: { desde: 500, precio: 900 }
});
const compra = costoOferta(oferta, 400, local);
assert.equal(compra.precioUnit, 1000);
assert.equal(compra.producto, 400000);
assert.deepEqual(avisoEscala(compra), { faltan: 100, ahorroPorUnidad: 100, precioNuevo: 900 });
assert.equal(precioUnitario(oferta, 99), null);
assert.equal(costoOferta(oferta, 99, local).ok, false);
assert.equal(avisoEscala(costoOferta(oferta, 500, local)), null);

// 2 USD × 4.000 COP/USD = 8.000 COP por unidad. Por 100 son 800.000 COP.
const ofertaUSD = { ...oferta, moneda: 'USD', escalas: [{ desde: 1, precio: 2 }] };
const usd = costoOferta(ofertaUSD, 100, local);
assert.equal(usd.trm, 4000);
assert.equal(usd.precioUnitCop, 8000);
assert.equal(usd.producto, 800000);
assert.equal(costoOferta(ofertaUSD, 100, { ...local, trm: 4100 }).producto, 820000);

const tarifa = { mode: 'kg', perKg: 500, min: 20000, factor: 250, seguro: 1, days: 3, cities: [] };
const ruta = { destino: 'medellin', tarifas: [tarifa] };
const envio = costoOferta(oferta, 400, ruta);
// Peso real 200 kg. Peso volumétrico 1,6 m³ × 250 = 400 kg.
assert.equal(envio.flete.pesoCobradoKg, 400);
assert.equal(envio.flete.valor, 200000);
assert.equal(costoOferta(oferta, 400, { ...ruta, tarifas: [{ ...tarifa, factor: 0 }] }).flete.pesoCobradoKg, 200);
// 400.000 + 200.000 + 4.000 + 76.000 = 680.000. Dividido entre 400 da 1.700.
assert.equal(envio.seguro, 4000);
assert.equal(envio.impuestos, 76000);
assert.equal(envio.total, 680000);
assert.equal(envio.porUnidad, 1700);
assert.equal(envio.dias, 5);
assert.equal(envio.incompleto, false);

// Una tarifa que solo cubre un extremo deja el total en mercancía más IVA.
const sinTarifa = costoOferta(oferta, 400, { ...ruta, tarifas: [{ ...tarifa, cities: ['medellin'] }] });
assert.equal(sinTarifa.flete.valor, null);
assert.equal(sinTarifa.flete.texto, 'Sin tarifa publicada para esta ruta');
assert.equal(sinTarifa.incompleto, true);
assert.equal(sinTarifa.total, 476000);
const sinIVA = costoOferta({ ...oferta, iva: null }, 400, local);
assert.equal(sinIVA.flete.valor, 0);
assert.equal(sinIVA.ivaNoDefinido, true);
assert.equal(sinIVA.impuestos, 0);
assert.equal(sinIVA.incompleto, true);

// 300 km × 100 = 30.000. La tarifa fija de 25.000 queda en 28.000 por el mínimo.
const porKm = { mode: 'km', perKm: 100, cities: ['bogota', 'medellin'] };
const fija = { mode: 'fijo', fixed: 25000, min: 28000, cities: [] };
assert.equal(costoOferta(oferta, 400, { ...ruta, tarifas: [porKm] }).flete.valor, 30000);
assert.equal(costoOferta(oferta, 400, { ...ruta, tarifas: [porKm, fija] }).flete.valor, 28000);

const a = { ...oferta, nombre: 'A', entregaDias: 5, escalas: [{ desde: 1, precio: 1000 }] };
const b = { ...oferta, nombre: 'B', entregaDias: 2, escalas: [{ desde: 1, precio: 1100 }, { desde: 300, precio: 800 }] };
const descartada = { ...a, minimo: 200 };
// Con 100 unidades, A gana en costo y B gana en tiempo.
const baratos = ranking([descartada, b, a], 100, local, 'barato');
assert.deepEqual(baratos.map(r => r.oferta), [a, b, descartada]);
assert.deepEqual(baratos.map(r => r.rank), [1, 2, 3]);
// Puntaje de A (barato): costo 1×0,6 + tiempo 1/(1+3/7)=0,7×0,15 + calificación 3/5=0,6×0,15 + plazo 0 = 0,795
assert.ok(Math.abs(baratos[0].puntaje - 0.795) < 1e-9);
assert.equal(ranking([a, b], 100, local, 'rapido')[0].oferta, b);
assert.equal(frase(baratos[0], baratos[1]), 'A es 9 % más barata en total, pero tarda 3 días más');

// En 299 el precio de B sigue en 1.100. En 300 pasa a 800 y supera a A.
assert.deepEqual(puntoCambio([a, b], local, 'barato', 1, 400, 1), { cantidad: 300, de: 'A', a: 'B' });
assert.equal(puntoCambio([a, b], local, 'barato', 1, 299, 1), null);

// Fechas del calendario de la especificación. Pascua cae el 5 de abril en 2026.
const fechas = PP.festivos(2026).map(festivo => festivo.fecha);
assert.deepEqual(fechas, [
  '2026-01-01', '2026-01-12', '2026-03-23', '2026-04-02', '2026-04-03', '2026-05-01',
  '2026-05-18', '2026-06-08', '2026-06-15', '2026-06-29', '2026-07-20', '2026-08-07',
  '2026-08-17', '2026-10-12', '2026-11-02', '2026-11-16', '2026-12-08', '2026-12-25'
]);
assert.deepEqual(PP.proximosFestivos(3, '2026-12-25').map(festivo => festivo.fecha),
  ['2026-12-25', '2027-01-01', '2027-01-11']);

console.log('Pruebas de compra y festivos correctas.');

// Caso real de la app (verificable a mano): una opción más cara Y más lenta nunca puede quedar primera.
{
  const caras = [
    { nombre: 'Montebello', moneda: 'COP', escalas: [{ desde: 1, precio: 16050 }], entregaDias: 9, pagoDias: 30, origen: 'bogota' },
    { nombre: 'Sabana', moneda: 'COP', escalas: [{ desde: 1, precio: 15232 }], entregaDias: 3, pagoDias: 0, origen: 'bogota' }
  ];
  for (const prioridad of ['barato', 'rapido', 'confiable', 'equilibrado']) {
    const top = ranking(caras, 500, { trm: 4000, destino: 'bogota', tarifas: [] }, prioridad)[0];
    assert.equal(top.oferta.nombre, 'Sabana', 'Una opción dominada quedó primera con prioridad ' + prioridad);
  }
  console.log('Regla de sentido común (más cara y más lenta nunca gana): correcta.');
}
