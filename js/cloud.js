/* Panorama Pro · sincronización con Supabase. */
(function () {
  'use strict';
  const { LS } = PP;
  const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  const timers = new Map();
  const uploads = new Map();
  const badges = new Set();
  const labels = {
    ok: 'Guardado',
    sync: 'Sincronizando…',
    offline: 'Sin conexión: se guardará al volver',
    local: 'Solo en este equipo'
  };
  let instance, clientConfig, started = false, failed = false, active = 0;
  let lastStatus = 'local';
  let migrationSource;

  function cfg() {
    const config = LS.get('pp:cloudcfg', null) ?? {
      url: PP.config?.supabaseUrl, key: PP.config?.supabaseAnonKey
    };
    return { url: String(config.url ?? '').trim(), key: String(config.key ?? '').trim() };
  }

  function enabled() {
    const { url, key } = cfg();
    return Boolean(url && key);
  }

  function setCfg({ url, key }) {
    const saved = LS.set('pp:cloudcfg', { url, key });
    if (saved) notify();
    return saved;
  }

  function client() {
    if (!enabled()) return null;
    const config = cfg();
    if (!instance || config.url !== clientConfig.url || config.key !== clientConfig.key) {
      instance = window.supabase.createClient(config.url, config.key, { auth: { persistSession: true } });
      clientConfig = config;
      failed = false;
    }
    return instance;
  }

  const sync = id => LS.get('pp:sync:' + id, null);
  const dirtyIds = () => (PP.state.user?.companies ?? []).filter(id => uuid.test(id) && sync(id)?.dirty);
  const connectedUser = () => enabled() && PP.state.user?.cloud ? PP.state.user : null;
  const errorText = error => [error?.code, error?.name, error?.message, error?.details].join(' ').toLowerCase();
  const offline = error => navigator.onLine === false ||
    /fetch|network|offline|load failed|econn|timed? ?out/.test(errorText(error));

  function status() {
    if (!connectedUser()) return 'local';
    if (failed || navigator.onLine === false) return 'offline';
    return active || dirtyIds().length ? 'sync' : 'ok';
  }

  function notify() {
    const value = status();
    if (value === lastStatus) return;
    lastStatus = value;
    for (const ref of badges) {
      const element = ref.deref();
      if (element) { element.textContent = labels[value]; element.dataset.s = value; }
      else badges.delete(ref);
    }
    document.dispatchEvent(new CustomEvent('pp:cloud', { detail: value }));
  }

  function badge() {
    // Se guarda en silencio: la etiqueta solo se ve si no hay conexión.
    const element = PP.h('span', { class: 'cloud-badge', role: 'status', 'data-s': status() }, labels[status()]);
    badges.add(new WeakRef(element));
    return element;
  }

  async function remote(request) {
    active++;
    notify();
    try {
      const { data, error } = await request();
      if (error) throw error;
      failed = false;
      return data;
    } catch (error) {
      failed = offline(error);
      throw error;
    } finally {
      active--;
      notify();
    }
  }

  function errMsg(error) {
    const message = errorText(error);
    if (/already.{0,20}(registered|exists)|user_already_exists|email_exists/.test(message)) return 'Ya existe una cuenta con ese correo.';
    if (/weak_password|password.{0,30}(weak|characters|length)/.test(message)) return 'La contraseña debe tener al menos 8 caracteres.';
    if (/email_not_confirmed|email not confirmed/.test(message)) return 'Confirma tu correo antes de ingresar.';
    if (/invalid_credentials|invalid login credentials/.test(message)) return 'Correo o contraseña incorrectos.';
    if (offline(error)) return 'No hay conexión. Intenta de nuevo cuando vuelva.';
    return 'No pudimos completar la solicitud. Intenta de nuevo.';
  }

  function saveMirror(user) {
    const users = PP.auth.users();
    LS.set('pp:users', [...users.filter(item => item.id !== user.id), user]);
    PP.state.user = user;
  }

  function mirror(authUser) {
    const previous = PP.auth.users().find(user => user.id === authUser.id);
    const session = LS.get('pp:session', null);
    const user = {
      id: authUser.id, name: authUser.user_metadata?.name || previous?.name || authUser.email,
      email: authUser.email, cloud: true, companies: previous?.companies ?? [], avatar: previous?.avatar ?? null
    };
    const companyId = (session?.userId === user.id && session.companyId) || previous?.lastCompany || null;
    const current = PP.state.user;
    if (current && !current.cloud) migrationSource = { localId: current.id, cloudId: user.id };
    if (current?.id !== user.id) PP.state.company = PP.state.data = null;
    if (companyId) user.lastCompany = companyId;
    saveMirror(user);
    LS.set('pp:session', { userId: user.id, companyId });
    notify();
    return user;
  }

  function storeRow({ id, info, data, version }) {
    return LS.set('pp:co:' + id, { ...info, id }) &&
      LS.set('pp:data:' + id, data) &&
      LS.set('pp:sync:' + id, { version, dirty: false });
  }

  function refresh(id) {
    if (PP.state.company?.id === id && PP.company.open(id)) PP.render?.();
  }

  async function pull() {
    const user = connectedUser();
    if (!user) return [];
    const api = client();
    const rows = await remote(() => api.from('companies').select('id,info,data,version'));
    if (connectedUser()?.id !== user.id || client() !== api) return [];
    const current = PP.state.user;
    const ids = new Set(rows.map(row => row.id));
    const openId = PP.state.company?.id;
    let reload = false;
    for (const row of rows) {
      const local = LS.get('pp:co:' + row.id, null);
      const saved = sync(row.id);
      if ((!local || (!saved?.dirty && !(saved?.version > row.version))) &&
          storeRow(row) && row.id === openId) reload = true;
    }
    for (const id of current.companies) {
      if (!uuid.test(id) || sync(id)?.dirty) ids.add(id);
    }
    current.companies = [...ids];
    if (!ids.has(current.lastCompany)) current.lastCompany = current.companies[0] ?? null;
    saveMirror(current);
    LS.set('pp:session', { userId: current.id, companyId: current.lastCompany });
    if (reload) refresh(openId);
    else if (openId && !ids.has(openId)) {
      PP.state.company = PP.state.data = null;
      PP.boot?.();
    }
    notify();
    return rows;
  }

  async function auth(method, credentials) {
    const api = client();
    const result = await remote(() => api.auth[method](credentials));
    if (result.session) {
      mirror(result.session.user);
      await pull().catch(() => {});
      retry();
    }
    return result;
  }

  const signUp = ({ name, email, password }) => auth('signUp', {
    email: email.trim(), password, options: { data: { name: name.trim() } }
  });
  const signIn = ({ email, password }) => auth('signInWithPassword', { email: email.trim(), password });
  const resetPassword = email => remote(() => client().auth.resetPasswordForEmail(email.trim()));

  async function test() {
    if (!enabled()) return false;
    try {
      await remote(() => client().from('sector_profiles').select('id').limit(1));
      return true;
    } catch (_) { return false; }
  }

  const localLogout = PP.auth.logout;
  /* Cerrar sesión SIEMPRE funciona en este equipo: si el servidor no responde o la sesión ya venció,
     igual se borra la sesión local (y la guardada por Supabase) y se vuelve a la pantalla de ingreso. */
  async function signOut() {
    const api = client();
    try { if (api) await remote(() => api.auth.signOut({ scope: 'local' })); }
    catch (error) { console.warn('Cierre de sesión remoto falló; se cierra igual en este equipo.', error); }
    try { Object.keys(localStorage).filter(k => /^sb-.*-auth-token$/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (_) {}
    migrationSource = null;
    localLogout.call(PP.auth);
    notify();
  }

  function snapshot(id) {
    return { co: LS.get('pp:co:' + id, null), data: LS.get('pp:data:' + id, null) };
  }

  function markDirty(id, version = sync(id)?.version ?? null) {
    if (!connectedUser() || !uuid.test(id)) return;
    if (!LS.set('pp:sync:' + id, { version, dirty: true, change: crypto.randomUUID() })) return;
    clearTimeout(timers.get(id));
    timers.set(id, setTimeout(() => {
      timers.delete(id);
      push(id).catch(() => {});
    }, 2000));
    notify();
  }

  async function insert(api, id, co, data, owner) {
    try {
      await remote(() => api.from('companies').insert({ id, info: co, data }));
      return { version: 1, created: true };
    } catch (error) {
      if (error.code !== '23505') throw error;
      const row = await remote(() => api.from('companies').select('owner,version').eq('id', id).single());
      if (row.owner !== owner) throw error;
      return { version: row.version, created: false };
    }
  }

  async function upload(id, user) {
    const pending = sync(id);
    if (!pending?.dirty) return;
    const { co, data } = snapshot(id);
    if (!co || !data) return;
    const api = client();
    const stillCurrent = () => connectedUser()?.id === user.id && client() === api;
    let version, created;
    try {
      if (pending.version == null) {
        ({ version, created } = await insert(api, id, co, data, user.id));
      } else {
        version = await remote(() => api.rpc('save_company', { p_id: id, p_info: co, p_data: data, p_version: pending.version }));
      }
    } catch (error) {
      if (!errorText(error).includes('conflicto')) throw error;
      const row = await remote(() => api.from('companies').select('id,info,data,version').eq('id', id).single());
      if (!stillCurrent()) return;
      if (LS.set('pp:conflict:' + id, { ...snapshot(id), at: new Date().toISOString() }) && storeRow(row)) {
        refresh(id);
        PP.toast('La empresa cambió en la nube. Puedes recuperar tu copia desde Ajustes.');
      }
      return;
    }
    if (!stillCurrent()) return;
    const latest = sync(id);
    if (!latest) return;
    if (latest.change !== pending.change || created === false) {
      markDirty(id, version);
    } else {
      LS.set('pp:sync:' + id, { version, dirty: false });
    }
  }

  function push(id) {
    const user = connectedUser();
    if (!user?.companies.includes(id) || !uuid.test(id)) return Promise.resolve();
    if (uploads.has(id)) return uploads.get(id);
    const task = upload(id, user).finally(() => {
      uploads.delete(id);
      notify();
    });
    uploads.set(id, task);
    return task;
  }

  function retry() {
    if (!connectedUser() || navigator.onLine === false) return;
    const ids = dirtyIds().filter(id => !timers.has(id));
    if (ids.length) ids.forEach(id => push(id).catch(() => {}));
    else if (failed) pull().catch(() => {});
    notify();
  }

  function conflicts() {
    return (PP.state.user?.companies ?? []).flatMap(id => {
      const copy = LS.get('pp:conflict:' + id, null);
      return copy ? [{ ...copy, id }] : [];
    });
  }

  function restoreConflict(id) {
    const copy = conflicts().find(item => item.id === id);
    if (!connectedUser() || !copy) return false;
    if (!LS.set('pp:co:' + id, copy.co) || !LS.set('pp:data:' + id, copy.data)) return false;
    markDirty(id);
    if (!sync(id)?.dirty) return false;
    LS.del('pp:conflict:' + id);
    refresh(id);
    return true;
  }

  async function uploadLocal() {
    const user = PP.state.user;
    if (!user || !enabled()) return [];
    const api = client();
    const { session } = await remote(() => api.auth.getSession());
    if (!session) throw new Error('Ingresa a tu cuenta en la nube para subir tus empresas.');
    const source = user.cloud && migrationSource?.cloudId === user.id
      ? PP.auth.users().find(item => item.id === migrationSource.localId) ?? user
      : user;
    const uploaded = [];
    for (const oldId of source.companies.filter(id => !uuid.test(id))) {
      if (PP.state.user?.id !== user.id || client() !== api) break;
      const { co, data } = snapshot(oldId);
      if (!co || !data) continue;
      const key = 'pp:migration:' + session.user.id + ':' + oldId;
      const id = LS.get(key, null) ?? crypto.randomUUID();
      const info = { ...co, id, owner: session.user.id };
      if (!LS.set(key, id)) break;
      const { version, created } = await insert(api, id, info, data, session.user.id);
      if (PP.state.user?.id !== user.id || client() !== api) break;
      const row = created ? { id, info, data, version }
        : await remote(() => api.from('companies').select('id,info,data,version').eq('id', id).single());
      if (PP.state.user?.id !== user.id || client() !== api || !storeRow(row)) break;
      const current = PP.state.user;
      const replaceId = account => {
        account.companies = [...new Set([...account.companies.map(value => value === oldId ? id : value), id])];
        if (account.lastCompany === oldId) account.lastCompany = id;
      };
      replaceId(current);
      if (source.id !== current.id) {
        replaceId(source);
        LS.set('pp:users', PP.auth.users().map(item => item.id === source.id ? source : item));
      }
      PP.auth.saveUser(current);
      if (PP.state.company?.id === oldId) PP.company.open(id);
      uploaded.push(id);
    }
    return uploaded;
  }

  const createCompany = PP.company.create;
  PP.company.create = function (info) {
    if (!connectedUser()) return createCompany.call(this, info);
    const company = createCompany.call(this, { ...info, id: crypto.randomUUID() });
    markDirty(company.id);
    clearTimeout(timers.get(company.id));
    timers.delete(company.id);
    push(company.id).catch(() => {});
    return company;
  };

  const saveCompany = PP.company.save;
  PP.company.save = function (patch) {
    const result = saveCompany.call(this, patch);
    markDirty(PP.state.company?.id);
    return result;
  };

  PP.auth.logout = function () {
    if (!connectedUser()) return localLogout.call(this);
    return signOut().catch(error => { console.error('Error al cerrar sesión', error); localLogout.call(PP.auth); });
  };

  async function init() {
    if (!started) {
      started = true;
      document.addEventListener('pp:data', () => markDirty(PP.state.company?.id));
      window.addEventListener('online', retry);
      window.addEventListener('offline', notify);
      setInterval(retry, 60000);
    }
    if (!enabled()) return;
    try {
      const { session } = await remote(() => client().auth.getSession());
      if (session) {
        mirror(session.user);
        await pull();
      }
    } catch (_) {
      // La copia local queda disponible mientras vuelve la conexión.
    }
    retry();
  }

  PP.cloud = {
    cfg, enabled, setCfg, client, signUp, signIn, signOut, resetPassword, test, errMsg,
    pull, push, restoreConflict, conflicts, uploadLocal, status, badge, init
  };
})();
