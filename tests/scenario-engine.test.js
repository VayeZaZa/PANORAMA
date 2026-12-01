'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const base = { units: 100, price: 50, cost: 20, usdShare: 25, ship: 5, fixed: 1001, trm: 4000 };
const data = { scenarios: [{
  id: 'anterior', date: '2025-12-01', model: { base, scen: [
    { name: 'Temporada alta', sales: 20 }, { name: 'Flete alto', freight: 10 }
  ] }
}] };
let writes = 0;
const PP = {
  clamp: (v, min, max) => Math.min(max, Math.max(min, v)),
  db: () => data, uid: () => 'segundo', save: () => writes++
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/scenario-engine.js'), 'utf8'), { PP });
const { evaluate, combine, scene, tornado, store } = PP.scen;
assert.deepEqual({ ...evaluate(base, {}) }, {
  units: 100, price: 50, unitCost: 20, revenue: 5000, cogs: 2000,
  freight: 500, fixed: 1001, profit: 1499, margin: 1499 / 5000 * 100
});
assert.deepEqual({ ...combine(['diciembre', 'paro'], { sales: 190, price: -90 }) },
  { sales: 200, price: -80, usd: 0, freight: 30, fixed: 0, cost: 0 });
const today = scene(base, {});
assert.equal(today.customers, 4);
assert.equal(today.breakEvenUnits, 41);
assert.equal(today.piggy, 0.5);
const loss = scene(base, { price: -60, freight: 10 });
assert.equal(loss.mood, 'apuros');
assert.equal(loss.breakEvenUnits, Infinity);
assert.equal(loss.tips[0].char, 'precio');
assert.equal(tornado(base)[0].key, 'price');

const [first, second] = store.list();
assert.equal(first.id, 'anterior');
assert.equal(second.name, 'Flete alto');
assert.equal(second.manual.freight, 10);
assert.equal(second.events.length, 0);
assert.equal(second.date, '2025-12-01');
second.base.price = 0;
assert.equal(store.list()[1].base.price, 50);
assert.equal(writes, 1);
const zero = { units: 0, price: 0, cost: 0, usdShare: 0, ship: 0, fixed: 0, trm: 4000, empty: true };
data.products = [];
let avgExpense = NaN;
Object.assign(PP, {
  co: () => ({ sector: 'comercio' }), live: { trmNow: () => 4000 },
  metrics: { finance: () => ({ avgExpense }) },
  demo: { base: () => { assert.equal(data.demo, true); return { ...base }; } },
  sum: (items, f) => items.reduce((sum, item) => sum + f(item), 0)
});
assert.deepEqual({ ...PP.scen.baseFromData() }, zero);
avgExpense = 850;
assert.deepEqual({ ...PP.scen.baseFromData() }, { ...zero, fixed: 850 });
data.products = [{ price: 30, monthlySales: 2, cost: 9 }, { price: 60, monthlySales: 1 }, { price: 900, monthlySales: 0 }];
assert.deepEqual({ ...PP.scen.baseFromData() }, { ...zero, units: 3, price: 40, cost: 6, fixed: 832, empty: false });
data.demo = true;
data.products = [];
avgExpense = NaN;
assert.deepEqual({ ...PP.scen.baseFromData() }, { ...base, empty: false });
console.log('Pruebas del motor de escenarios aprobadas.');
