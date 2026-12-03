// Pruebas del lector de cotizaciones con mensajes como los que llegan por WhatsApp o correo.
const assert = require('node:assert');
globalThis.PP = { today: () => '2026-12-01' };
const { leer, numero } = require('../js/leer-cotizacion.js');

assert.equal(numero('12.500'), 12500);
assert.equal(numero('1.250.000'), 1250000);
assert.equal(numero('2,6', true), 2.6);
assert.equal(numero('2.6', true), 2.6);

// 1) WhatsApp típico con escalas, mínimo, entrega, pago y vigencia
const w = leer(`Buenas tardes, le comparto la cotización de camiseta básica de algodón
Textiles Montebello SAS
100 a 299 und: $14.500 c/u
300 a 799 und: $13.200 c/u
desde 800 und $12.100 c/u
Pedido mínimo 100 unidades
Entrega en 6 días hábiles
Pago a 30 días
Precios + IVA. Válida hasta 31/12/2026`);
assert.equal(w.proveedor, 'Textiles Montebello SAS');
assert.equal(w.producto, 'camiseta básica de algodón');
assert.deepEqual(w.escalas, [{ desde: 100, precio: 14500 }, { desde: 300, precio: 13200 }, { desde: 800, precio: 12100 }]);
assert.equal(w.unidad, 'und');
assert.equal(w.minimo, 100);
assert.equal(w.entregaDias, 6);
assert.equal(w.pagoDias, 30);
assert.equal(w.vigencia, '2026-12-31');
assert.equal(w.iva, null);
assert.ok(w.condiciones.includes('Precios + IVA (tarifa no indicada)'));
assert.deepEqual(w.faltan, []);

// 2) Correo corto en dólares con IVA incluido y vigencia en días
const c = leer(`Producto: Cajas de cartón corrugado 40x30x30
500 cajas a USD 0,85
Mínimo 500 cajas. Despacho 10 días. De contado. IVA incluido.
Precios válidos por 15 días
Atentamente, Empaques del Pacífico`);
assert.equal(c.producto, 'Cajas de cartón corrugado 40x30x30');
assert.deepEqual(c.escalas, [{ desde: 500, precio: 0.85 }]);
assert.equal(c.moneda, 'USD');
assert.equal(c.unidad, 'caja');
assert.equal(c.minimo, 500);
assert.equal(c.entregaDias, 10);
assert.equal(c.pagoDias, 0);
assert.equal(c.iva, 0);
assert.equal(c.vigencia, '2026-12-16');
assert.equal(c.proveedor, 'Empaques del Pacífico');

// 3) Mensaje incompleto: lo que no viene queda en «faltan», no se inventa
const p = leer('hola, el bulto de fertilizante le queda en $168.000', { producto: 'Fertilizante NPK' });
assert.deepEqual(p.escalas, [{ desde: 1, precio: 168000 }]);
assert.equal(p.producto, 'Fertilizante NPK');
assert.ok(p.faltan.includes('Proveedor'));
assert.ok(p.faltan.includes('Tiempo de entrega'));
assert.ok(p.faltan.includes('Vigencia'));
assert.equal(p.entregaDias, null);

console.log('Lector de cotizaciones: 3 mensajes reconocidos correctamente.');
