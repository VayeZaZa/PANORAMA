(function () {
  'use strict';

  const EMBED = {
    comercio: { nombre: 'Comercio y distribución', modulos: ['envios', 'proveedores', 'inventario', 'finanzas', 'divisas'] },
    manufactura: { nombre: 'Manufactura e industria', modulos: ['proveedores', 'inventario', 'divisas', 'escenarios', 'riesgos'] },
    agro: { nombre: 'Agro y café', modulos: ['envios', 'divisas', 'riesgos', 'entorno', 'finanzas'] },
    alimentos: { nombre: 'Alimentos y restaurantes', modulos: ['proveedores', 'inventario', 'finanzas'] },
    servicios: { nombre: 'Servicios profesionales', modulos: ['finanzas', 'decisiones', 'escenarios'] },
    tecnologia: { nombre: 'Tecnología', modulos: ['finanzas', 'escenarios', 'decisiones'] },
    construccion: { nombre: 'Construcción', modulos: ['finanzas', 'escenarios', 'decisiones'] },
    logistica: { nombre: 'Transporte y logística', modulos: ['envios', 'finanzas', 'riesgos'] },
    otro: { nombre: 'Otro sector', modulos: ['finanzas', 'escenarios', 'decisiones'] }
  };
  // Perfiles incluidos en la app (js/sectores/datos.js); la nube los actualiza cuando hay sesión.
  let profiles = { ...EMBED, ...(PP.SECTORES_DATOS || {}) };
  let loading, loadedFor;

  async function readProfiles() {
    const next = { ...EMBED, ...(PP.SECTORES_DATOS || {}) };
    if (!PP.SECTORES_DATOS) {
      try {
        const response = await fetch('data/sectores.json');
        if (response.ok) Object.assign(next, (await response.json()).sectores);
      } catch {
        // El navegador puede bloquear lecturas locales en file://.
      }
    }

    try {
      if (PP.cloud?.enabled() && PP.state.user?.cloud) {
        const { data, error } = await PP.cloud.client().from('sector_profiles').select('id,data');
        if (!error && Array.isArray(data)) {
          for (const row of data) {
            if (typeof row.id === 'string' && row.data && typeof row.data === 'object' && !Array.isArray(row.data)) {
              Object.defineProperty(next, row.id, {
                value: { ...(Object.hasOwn(next, row.id) ? next[row.id] : {}), ...row.data },
                enumerable: true,
                configurable: true,
                writable: true
              });
            }
          }
        }
      }
    } catch {
      // Keep the local profiles when the cloud is unavailable.
    }
    profiles = next;
    return profiles;
  }

  // Se vuelve a leer al cambiar de usuario, para traer los perfiles de la nube después de entrar.
  function load() {
    const who = PP.state.user?.cloud ? PP.state.user.id : 'local';
    if (!loading || loadedFor !== who) { loadedFor = who; loading = readProfiles(); }
    return loading;
  }

  function forSector(id) {
    return Object.hasOwn(profiles, id) ? profiles[id] : profiles.comercio;
  }

  function current() {
    const company = PP.co();
    const profile = forSector(company?.sector);
    const custom = company?.custom;
    const result = { ...profile };
    for (const key of ['modulos', 'indicadores']) {
      if (Array.isArray(custom?.[key])) {
        result[key] = (profile[key] || []).filter((item) => custom[key].includes(item.id ?? item));
      }
    }
    return result;
  }

  const missing = (message) => ({ missing: message });
  const result = (value, fmt) => ({ value, fmt });
  const sum = (rows, field) => rows.reduce((total, row) => total + row[field], 0);
  const hasNumbers = (rows, ...fields) => rows.every((row) =>
    fields.every((field) => Number.isFinite(row[field])));
  const hasDates = (rows) => rows.every((row) => /^\d{4}-\d{2}-\d{2}$/.test(row.date));

  function calc(id) {
    const indicator = current().indicadores?.find((entry) => entry.id === id);
    const db = PP.db() || {};
    const { products, transactions, shipments, suppliers, risks } = db;
    const now = new Date();
    const month = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    const today = month + '-' + String(now.getDate()).padStart(2, '0');
    const inMonth = (row) => row.date.startsWith(month + '-');

    switch (indicator?.calc ?? id) {
      case 'margen_bruto': {
        if (!products?.length || !hasNumbers(products, 'price', 'cost')) {
          return missing('Registra productos con precio y costo.');
        }
        const price = sum(products, 'price');
        if (price <= 0) return missing('La suma de precios debe ser mayor que cero.');
        return result(100 * (price - sum(products, 'cost')) / price, 'pct');
      }
      case 'productos_bajo_minimo':
      {
        const withMin = (products || []).filter((row) => Number.isFinite(row.stock) && Number.isFinite(row.minStock));
        if (!withMin.length) return missing('Registra productos con existencias y stock mínimo.');
        return result(withMin.filter((row) => row.stock <= row.minStock).length, 'num');
      }
      case 'rotacion_inventario': {
        // Rotación mensual al costo = ventas del mes (unidades × costo) / inventario actual (stock × costo).
        const rows = (products || []).filter((row) => [row.monthlySales, row.stock, row.cost].every(Number.isFinite));
        const stockValue = rows.reduce((t, row) => t + row.stock * row.cost, 0);
        if (!rows.length || stockValue <= 0) return missing('Registra productos con costo, stock y ventas por mes.');
        return result(rows.reduce((t, row) => t + row.monthlySales * row.cost, 0) / stockValue, 'num');
      }
      case 'ventas_mes':
      case 'gasto_mes':
      case 'ganancia_mes':
      case 'dias_caja': {
        if (!transactions?.length || !hasDates(transactions)) {
          return missing('Registra movimientos con fecha.');
        }
        const metric = indicator?.calc ?? id;
        const rows = metric === 'dias_caja'
          ? transactions.filter((row) => row.date <= today)
          : transactions.filter(inMonth);
        const relevant = rows.filter((row) =>
          (metric !== 'ventas_mes' || row.type === 'ingreso') &&
          (metric !== 'gasto_mes' || row.type === 'gasto'));
        if (!hasNumbers(relevant, 'amount') ||
            relevant.some((row) => row.type !== 'ingreso' && row.type !== 'gasto')) {
          return missing('Completa el tipo y el importe de los movimientos.');
        }
        const income = relevant.filter((row) => row.type === 'ingreso');
        const expenses = relevant.filter((row) => row.type === 'gasto');
        const net = sum(income, 'amount') - sum(expenses, 'amount');
        if (metric === 'ventas_mes') return result(sum(income, 'amount'), 'money');
        if (metric === 'gasto_mes') return result(sum(expenses, 'amount'), 'money');
        if (metric === 'ganancia_mes') return result(net, 'money');
        // Caja real que anota la persona en Dinero; gasto diario = promedio de los últimos 90 días.
        const balance = db.cash?.balance;
        if (!Number.isFinite(balance)) return missing('Anota tu dinero disponible hoy en Dinero.');
        const since = new Date(now.getTime() - 90 * 864e5).toISOString().slice(0, 10);
        const recent = expenses.filter((row) => row.date >= since);
        const daily = sum(recent, 'amount') / 90;
        if (daily <= 0) return missing('Registra los gastos de los últimos 3 meses.');
        return result(Math.max(0, balance) / daily, 'days');
      }
      case 'envios_mes':
      case 'costo_envio_promedio': {
        if (!shipments?.length || !hasDates(shipments)) return missing('Registra envíos con fecha.');
        const rows = shipments.filter(inMonth);
        if ((indicator?.calc ?? id) === 'envios_mes') return result(rows.length, 'num');
        if (!rows.length || !hasNumbers(rows, 'total')) {
          return missing('Registra envíos del mes con su costo.');
        }
        return result(sum(rows, 'total') / rows.length, 'money');
      }
      case 'proveedores_verificados':
        if (!suppliers?.length) return missing('Registra proveedores para consultar sus verificaciones.');
        return result(suppliers.filter((row) => row.verifiedAt).length, 'num');
      case 'riesgos_altos': {
        // Mismo criterio que Riesgos: prioridad = probabilidad × impacto; Alto ≥ 10, Crítico ≥ 15.
        const open = (risks || []).filter((row) => row.status !== 'cerrado');
        if (!open.length) return missing('Registra riesgos abiertos con probabilidad e impacto.');
        if (!hasNumbers(open, 'prob', 'impact')) return missing('Completa la probabilidad e impacto de los riesgos.');
        return result(open.filter((row) => row.prob * row.impact >= 10).length, 'num');
      }
      default:
        return missing('El indicador solicitado no está disponible.');
    }
  }

  PP.kb = { load, forSector, current, calc };
})();
