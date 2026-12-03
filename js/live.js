/* Panorama Pro · datos públicos en vivo con respaldo local.
   TRM: Superfinanciera vía Datos Abiertos Colombia · Café y cacao: FMI y Federación Nacional de Cafeteros · Indicadores: Banco Mundial · Clima: Open-Meteo · Otras monedas: open.er-api.com */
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

  /* ---------- Precios de café y cacao ----------
     Referencia internacional: FMI, Primary Commodity Prices (mensual, permite consulta desde la app).
       Café: «Other Mild Arabicas» (el café suave colombiano) en centavos de dólar por libra.
       Cacao: en dólares por tonelada. Se convierten a pesos por kilo con la TRM del día.
     Precio interno del café: Federación Nacional de Cafeteros (por carga de 125 kg de pergamino seco). Su sitio no
       deja leerlo desde un navegador, así que se lee con el puente de Windows (desktop/preload.js) o con la lectura
       nativa del celular (Capacitor). En la versión web se muestra el enlace oficial. */
  const IMF = {
    cafe: { id: 'PCOFFOTM', name: 'Café arábigo suave (Other Milds)', unit: 'centavos de US$ por libra', toUsdKg: v => (v / 100) * 2.20462 },
    cacao: { id: 'PCOCO', name: 'Cacao en grano', unit: 'US$ por tonelada', toUsdKg: v => v / 1000 }
  };
  async function getText(url, ms = 20000) {
    const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), ms);
    try { const r = await fetch(url, { signal: ctrl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.text(); }
    finally { clearTimeout(t); }
  }
  function commodity(key) {
    const m = IMF[key];
    const from = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 7);
    const endpoint = `https://api.imf.org/external/sdmx/2.1/data/IMF.RES,PCPS,9.0.0/G001.${m.id}.USD.M?startPeriod=${from}`;
    const data = cached('precio-' + key, 24, async () => {
      const xml = await getText(endpoint);
      const points = [...xml.matchAll(/TIME_PERIOD="(\d{4})-M(\d{2})"\s+OBS_VALUE="([\d.]+)"/g)]
        .map(([, y, mo, v]) => ({ date: y + '-' + mo, value: Number(v) })).filter(p => Number.isFinite(p.value) && p.value > 0)
        .sort((a, b) => (a.date < b.date ? -1 : 1));
      if (!points.length) throw new Error('vacío');
      return { points, source: 'FMI · Primary Commodity Prices' };
    }, null);
    return { ...data, ...m, source: 'FMI · precios internacionales', endpoint, kind: 'oficial' };
  }
  /** Precio internacional convertido a pesos por kilo con la TRM del día (NaN si falta algún dato). */
  function commodityCopKg(key) {
    const c = commodity(key), last = c.points.at(-1), t = trmNow();
    return last && Number.isFinite(t) ? IMF[key].toUsdKg(last.value) * t : NaN;
  }

  const FNC_URL = 'https://federaciondecafeteros.org/wp/';
  async function readOfficialPage(url) {
    if (window.panoramaNative?.leerPagina) return window.panoramaNative.leerPagina(url); // Windows
    const http = window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins?.CapacitorHttp;
    if (http) { const r = await http.get({ url, responseType: 'text' }); if (r.status >= 400) throw new Error('HTTP ' + r.status); return String(r.data); } // celular
    return getText(url); // navegador: normalmente lo bloquea el sitio (CORS) y se muestra el enlace
  }
  function cafeInterno() {
    const data = cached('precio-fnc', 6, async () => {
      const html = await readOfficialPage(FNC_URL);
      const m = html.match(/Precio interno de referencia:?\s*\$\s*([\d.]{5,})/i);
      const value = m ? Number(m[1].replace(/\./g, '')) : NaN;
      // Validación de sentido común: una carga de 125 kg vale entre $300.000 y $10.000.000.
      if (!(value > 3e5 && value < 1e7)) throw new Error('No se encontró el precio');
      return { points: [{ date: PP.today(), value }], source: 'Federación Nacional de Cafeteros' };
    }, null);
    return { ...data, source: 'Federación Nacional de Cafeteros', endpoint: FNC_URL, unit: 'por carga de 125 kg de café pergamino seco', kind: 'oficial' };
  }

  function refreshAll() { Object.keys(cache).forEach(k => { if (!cache[k].busy) refreshKeys.add(k); }); trm(); fx(); }

  PP.live = { citation, trm, trmNow, fx, wb, WB, weather, commodity, commodityCopKg, cafeInterno, IMF, refreshAll, on: fn => listeners.add(fn), off: fn => listeners.delete(fn) };
})();
