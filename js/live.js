/* Panorama Pro · datos públicos en vivo con respaldo local.
   TRM: Superfinanciera vía Datos Abiertos Colombia · Indicadores: Banco Mundial · Clima: Open-Meteo · Otras monedas: open.er-api.com */
(function () {
  'use strict';
  const LS = PP.LS, INIT = window.PULSO_INITIAL_DATA || {};
  const listeners = new Set();
  const cache = {};
  const retryAfter = {};
  const refreshKeys = new Set();

  async function getJSON(url, ms = 15000) {
    const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), ms);
    try {
      const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }
  /** Entrega datos en caché de inmediato y refresca en segundo plano si están viejos. */
  function cached(key, ttlH, loader, fallback) {
    if (!cache[key]) {
      const saved = LS.get('pp:live:' + key, null);
      cache[key] = saved ? { ...saved, status: 'cache' } : fallback ? { ...fallback(), status: 'respaldo' } : { points: [], status: 'vacío' };
    }
    const c = cache[key];
    const stale = !c.fetchedAt || Date.now() - Date.parse(c.fetchedAt) > ttlH * 3600e3;
    if ((refreshKeys.has(key) || (stale && !(retryAfter[key] > Date.now()))) && !c.busy) {
      refreshKeys.delete(key);
      c.busy = true;
      loader().then(d => {
        cache[key] = { ...d, fetchedAt: new Date().toISOString(), status: 'en vivo' };
        LS.set('pp:live:' + key, cache[key]);
      }).catch(() => {
        retryAfter[key] = Date.now() + 60000;
        c.status = c.points?.length ? (c.fetchedAt ? 'cache' : 'respaldo') : 'sin conexión';
      })
        .finally(() => { (cache[key] || c).busy = false; listeners.forEach(fn => fn(key)); });
    }
    return cache[key];
  }

  function citation(data) {
    const stamp = PP.stamp(data.checked || data.fetchedAt);
    const date = stamp ? (data.status === 'en vivo' ? 'consultado ' : 'dato guardado del ') + stamp : 'fecha de consulta sin confirmar';
    return PP.source({ name: data.source, url: data.endpoint, date: data.date ? 'tasa publicada ' + PP.stamp(data.date) + ' · ' + date : date, kind: data.kind || 'oficial' });
  }

  /* ---------- TRM ---------- */
  function trm() {
    const endpoint = 'https://www.datos.gov.co/resource/32sa-8pi3.json?$limit=400&$order=vigenciadesde%20DESC';
    const data = cached('trm', 4, async () => {
      const rows = await getJSON(endpoint);
      const points = rows.map(r => ({ date: String(r.vigenciadesde || '').slice(0, 10), value: Number(r.valor) }))
        .filter(p => /^\d{4}-\d{2}-\d{2}$/.test(p.date) && Number.isFinite(p.value) && p.value > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
      if (points.length < 5) throw new Error('vacío');
      return { points, source: 'Superintendencia Financiera · datos.gov.co' };
    }, () => ({ points: (INIT.economico?.points || []).slice(), checked: INIT.economico?.checked, endpoint: INIT.economico?.endpoint }));
    let sourceUrl = endpoint;
    if (data.points.length) {
      const first = data.points[0].date, last = data.points.at(-1).date;
      const query = new URLSearchParams({ $where: "vigenciadesde between '" + first + "' and '" + last + "'", $order: 'vigenciadesde DESC' });
      sourceUrl = endpoint.split('?')[0] + '?' + query;
    }
    return { ...data, source: 'Superintendencia Financiera', endpoint: sourceUrl };
  }
  const trmNow = () => { const p = trm().points; return p.length ? p[p.length - 1].value : NaN; };

  /* ---------- Otras monedas (referencia de mercado) ---------- */
  function fx() {
    const data = cached('fx', 12, async () => {
      const d = await getJSON('https://open.er-api.com/v6/latest/USD');
      if (d.result !== 'success' || !Number.isFinite(d.rates?.COP) || d.rates.COP <= 0) throw new Error('fx');
      return { rates: d.rates, date: d.time_last_update_utc, points: [1] };
    }, () => ({ rates: null, points: [] }));
    return { ...data, source: 'ExchangeRate-API · referencia de mercado', endpoint: 'https://open.er-api.com/v6/latest/USD', kind: 'estimado' };
  }

  /* ---------- Banco Mundial (Colombia) ---------- */
  const WB = {
    politico: { id: 'NE.CON.GOVT.ZS', name: 'Gasto de consumo del gobierno', unit: '% del PIB', init: 'politico' },
    social: { id: 'SL.UEM.TOTL.ZS', name: 'Desempleo', unit: '% fuerza laboral', init: 'social', invert: true },
    tecnologico: { id: 'IT.NET.USER.ZS', name: 'Uso de internet', unit: '% población', init: 'tecnologico' },
    legal: { id: 'IC.GOV.DURS.ZS', name: 'Tiempo dedicado a regulación', unit: '% tiempo directivo', init: 'legal', invert: true },
    crecimiento: { id: 'NY.GDP.MKTP.KD.ZG', name: 'Crecimiento del PIB', unit: '% anual' },
    inflacion: { id: 'FP.CPI.TOTL.ZG', name: 'Inflación', unit: '% anual', invert: true }
  };
  function wb(key) {
    const m = WB[key];
    const endpoint = `https://api.worldbank.org/v2/country/COL/indicator/${m.id}?format=json&mrnev=12&per_page=100`;
    const data = cached('wb-' + key, 72, async () => {
      const d = await getJSON(endpoint);
      const points = (d[1] || []).filter(r => Number.isFinite(r.value) && /^\d{4}$/.test(r.date)).map(r => ({ date: r.date, value: +r.value })).sort((a, b) => (a.date < b.date ? -1 : 1));
      if (!points.length) throw new Error('vacío');
      return { points, source: 'Banco Mundial' };
    }, m.init ? () => ({ points: (INIT[m.init]?.points || []).slice(), checked: INIT[m.init]?.checked }) : null);
    const range = data.points.length ? data.points[0].date + ':' + data.points.at(-1).date : '';
    return { ...data, source: 'Banco Mundial', endpoint: range ? endpoint.replace('mrnev=12', 'date=' + range) : endpoint };
  }

  /* ---------- Clima (7 días) ---------- */
  function weather(city) {
    if (!city) return { points: [], status: 'vacío' };
    const endpoint = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&daily=precipitation_sum,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=7&timezone=America%2FBogota`;
    const data = cached('wx-' + city.id, 3, async () => {
      const d = await getJSON(endpoint);
      const points = d.daily.time.map((t, i) => ({ date: t, value: d.daily.precipitation_sum[i], tmax: d.daily.temperature_2m_max?.[i], tmin: d.daily.temperature_2m_min?.[i], prob: d.daily.precipitation_probability_max?.[i] })).filter(p => Number.isFinite(p.value));
      if (!points.length) throw new Error('Pronóstico vacío');
      return { points, source: 'Open-Meteo' };
    }, () => {
      const w = (window.PULSO_WEATHER_DATA || {})[city.id];
      return { points: w ? w.points.map(p => ({ ...p })) : [], checked: w?.checked, endpoint: w?.endpoint };
    });
    const today = PP.today(), end = PP.addDays(today, 6);
    return { ...data, source: 'Open-Meteo', endpoint: data.endpoint || endpoint, kind: 'estimado', points: data.points.filter(p => p.date >= today && p.date <= end && Number.isFinite(p.value)) };
  }

  function refreshAll() { Object.keys(cache).forEach(k => { if (!cache[k].busy) refreshKeys.add(k); }); trm(); fx(); }

  PP.live = { citation, trm, trmNow, fx, wb, WB, weather, refreshAll, on: fn => listeners.add(fn), off: fn => listeners.delete(fn) };
})();
