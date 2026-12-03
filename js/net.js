(function (PP) {
  'use strict';

  const roleCache = new Map();
  const profileCache = new Map();
  let cacheUser, cacheClient, subscriptionId = 0;

  function session() {
    const user = PP.state?.user;
    const api = user?.cloud && PP.cloud?.client();
    if (user?.id !== cacheUser || api !== cacheClient) {
      roleCache.clear();
      profileCache.clear();
      cacheUser = user?.id;
      cacheClient = api;
    }
    return api;
  }

  function client() {
    const api = session();
    if (!api) throw new Error('Conecta tu cuenta en la nube para usar la red.');
    return api;
  }

  const company = () => PP.co()?.id;
  const user = () => PP.state?.user?.id;
  const table = name => client().from(name);
  const rpc = (name, args) => data(client().rpc(name, args));
  const scope = (query, id = company()) => {
    if (!id) throw new Error('Selecciona una empresa.');
    return query.eq('company_id', id);
  };
  const pick = (object, keys) => Object.fromEntries(keys.filter(key => object[key] !== undefined)
    .map(key => [key, object[key]]));
  const index = (rows, key) => new Map(rows.map(row => [row[key], row]));

  function netError(error) {
    const message = String(error.message || error).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (message.includes('sin permiso')) return new Error('Tu rol no permite esta acción.');
    if (message.includes('codigo invalido')) return new Error('El código no existe, venció o ya se usó.');
    if (message.includes('sin sesion')) return new Error('Conecta tu cuenta en la nube para usar la red.');
    if (error.code === '42501' || /row.level security|permission denied/.test(message) || String(error.status || error.statusCode) === '403') {
      return new Error('No tienes acceso a esto.');
    }
    if (/fetch|network|offline|failed to load|load failed|econn|sin conexion/.test(message) || error.status === 0) {
      return new Error('Sin conexión.');
    }
    return new Error('No pudimos completar la acción.', { cause: error });
  }

  async function result(query) {
    let response;
    try {
      response = await query;
    } catch (error) {
      throw netError(error);
    }
    if (response.error) throw netError(response.error);
    return response;
  }

  async function data(query) {
    return (await result(query)).data;
  }

  async function pullCompanies() {
    try {
      await PP.cloud.pull();
    } catch (error) {
      throw netError(error);
    }
  }

  // RLS can silently hide mutation targets. Require a returned row for single-row changes.
  async function changed(query) {
    const row = await data(query.select().maybeSingle());
    if (!row) throw new Error('No tienes acceso a esto.');
    return row;
  }

  const managers = ['owner', 'admin'];
  const writers = [...managers, 'editor'];
  const permissions = new Map([
    ['invitar', managers], ['invitar_admin', ['owner']], ['gestionar_miembros', managers],
    ['editar_datos', writers], ['publicar', writers], ['crear_canal', managers],
    ['crear_tarea', writers], ['subir_biblioteca', writers], ['conectar', managers],
    ['moderar_empresa', managers]
  ]);
  const profileFields = 'id,name,avatar,cargo,bio,city,skills,points,bonus_claimed';
  const memberProfileFields = ['id', 'name', 'avatar', 'cargo', 'points'];

  async function profiles(ids) {
    const api = client();
    const uid = user();
    const unique = [...new Set(ids.filter(Boolean))];
    const missing = unique.filter(id => !profileCache.has(id));
    const cached = new Map(unique.filter(id => profileCache.has(id)).map(id => [id, profileCache.get(id)]));
    if (missing.length) {
      const rows = await data(api.from('profiles').select(profileFields).in('id', missing));
      for (const row of rows) {
        cached.set(row.id, row);
        if (session() === api && user() === uid) profileCache.set(row.id, row);
      }
    }
    return cached;
  }

  async function profile(id) {
    return (await profiles([id])).get(id) ?? null;
  }

  async function me() {
    const api = client();
    const uid = user();
    const row = await data(api.from('profiles').select(profileFields).eq('id', uid).maybeSingle());
    if (row && session() === api && user() === uid) profileCache.set(uid, row);
    return row;
  }

  async function companyProfiles(ids) {
    const unique = [...new Set(ids.filter(Boolean))];
    if (!unique.length) return new Map();
    return index(await data(table('company_profiles').select('*').in('company_id', unique)), 'company_id');
  }

  const otherCompany = (row, id) => row.from_company === id ? row.to_company : row.from_company;
  const connectionQuery = id => table('company_connections').select('*')
    .or(`from_company.eq.${id},to_company.eq.${id}`);

  function subscribeMessages(onMessage, filter) {
    const api = client();
    const change = { event: 'INSERT', schema: 'public', table: 'messages' };
    if (filter) change.filter = filter;
    // Realtime aplica RLS con el token: hay que entregarlo ANTES de suscribirse (verificado contra Supabase real).
    let channel = null, closed = false;
    api.auth.getSession().then(({ data }) => {
      if (closed) return;
      if (data?.session) api.realtime.setAuth(data.session.access_token);
      channel = api.channel('red-mensajes-' + ++subscriptionId)
        .on('postgres_changes', change, payload => onMessage(payload.new)).subscribe();
    });
    return () => { closed = true; if (channel) api.removeChannel(channel); };
  }

  PP.net = {
    async myRole(companyId = company()) {
      const api = session();
      const uid = user();
      if (!api || !companyId) return null;
      const row = await data(api.from('company_members').select('role')
        .eq('company_id', companyId).eq('user_id', uid).maybeSingle());
      const role = row?.role ?? null;
      if (session() === api && user() === uid) roleCache.set(companyId, role);
      return role;
    },

    can(action, role) {
      session();
      return permissions.get(action)?.includes(role === undefined ? roleCache.get(company()) : role) ?? false;
    },

    async members(companyId = company()) {
      const rows = await data(scope(table('company_members').select('user_id,role,cargo,joined_at'), companyId)
        .order('joined_at'));
      const people = await profiles(rows.map(row => row.user_id));
      return rows.map(row => {
        const person = people.get(row.user_id);
        return { ...row, profile: person ? pick(person, memberProfileFields) : null };
      });
    },

    async setMember(userId, { role, cargo }) {
      const id = company();
      const row = await changed(scope(table('company_members').update(pick({ role, cargo }, ['role', 'cargo'])), id)
        .eq('user_id', userId));
      if (userId === user()) roleCache.set(id, row.role);
    },

    async removeMember(userId) {
      const id = company();
      await changed(scope(table('company_members').delete(), id).eq('user_id', userId));
      if (userId === user()) roleCache.delete(id);
    },

    async leave() {
      await PP.net.removeMember(user());
      await pullCompanies();
    },

    async createInvite({ role, days = 7, maxUses = 10, cargo = null }) {
      const id = company();
      if (!id) throw new Error('Selecciona una empresa.');
      return rpc('create_invite', { p_company: id, p_role: role, p_days: days, p_max_uses: maxUses, p_cargo: cargo });
    },

    async invites() {
      return data(scope(table('company_invites').select('code,role,cargo,expires_at,uses,max_uses,revoked'))
        .order('created_at', { ascending: false }));
    },

    async revokeInvite(code) {
      await changed(scope(table('company_invites').update({ revoked: true })).eq('code', code));
    },

    async joinWithCode(code) {
      const id = await rpc('join_with_code', { p_code: code });
      roleCache.delete(id);
      profileCache.delete(user());
      await pullCompanies();
      if (PP.company.open(id) === false) throw new Error('No pudimos abrir la empresa.');
      return id;
    },

    me,
    profile,
    profiles,

    async updateMe(patch) {
      const uid = user();
      const row = await changed(table('profiles').update(pick(patch, ['name', 'avatar', 'cargo', 'bio', 'city', 'skills']))
        .eq('id', uid));
      profileCache.delete(uid);
      return pick(row, profileFields.split(','));
    },

    async claimProfileBonus() {
      const uid = user();
      const claimed = await rpc('claim_profile_bonus');
      profileCache.delete(uid);
      return claimed;
    },

    async companyProfile(companyId = company()) {
      if (!companyId) return null;
      return data(scope(table('company_profiles').select('*'), companyId).maybeSingle());
    },

    async updateCompanyProfile(patch) {
      return changed(scope(table('company_profiles').update(pick(patch,
        ['name', 'sector', 'city', 'description', 'looking_for', 'offers', 'visible']))));
    },

    async directory({ q, sector, city } = {}) {
      const id = company();
      const term = q?.trim().toLowerCase();
      let query = table('company_profiles').select('*').eq('visible', true).order('name');
      if (id) query = query.neq('company_id', id);
      if (sector) query = query.eq('sector', sector);
      if (city?.trim()) query = query.ilike('city', '%' + city.trim() + '%');
      const [rows, links] = await Promise.all([data(query), id ? data(connectionQuery(id)) : []]);
      const statuses = new Map(links.map(row => [otherCompany(row, id), row.status]));
      return rows.filter(row => !term || [row.name, row.description, row.sector, row.city, ...(row.looking_for ?? []), ...(row.offers ?? [])]
        .some(value => value?.toLowerCase().includes(term)))
        .map(row => ({ ...row, connection: statuses.get(row.company_id) ?? null }));
    },

    async connections() {
      const id = company();
      if (!id) return [];
      const rows = await data(connectionQuery(id).order('created_at', { ascending: false }));
      const companies = await companyProfiles(rows.map(row => otherCompany(row, id)));
      return rows.map(row => ({
        ...pick(row, ['id', 'status', 'message', 'created_at']),
        other: companies.get(otherCompany(row, id)) ?? null,
        incoming: row.to_company === id
      }));
    },

    async requestConnection(toCompany, message) {
      await data(table('company_connections').insert({ from_company: company(), to_company: toCompany, message }));
    },

    async respond(id, status) {
      await changed(table('company_connections').update({ status }).eq('id', id));
    },

    async disconnect(id) {
      await changed(table('company_connections').delete().eq('id', id));
    },

    async feed({ kind, limit = 30, before } = {}) {
      const uid = user();
      let query = table('posts').select('*').eq('hidden', false).order('created_at', { ascending: false }).limit(limit);
      if (kind) query = query.eq('kind', kind);
      if (before) query = query.lt('created_at', before);
      const rows = await data(query);
      const ids = rows.map(row => row.id);
      if (!ids.length) return [];
      const [companies, authors, reactions, comments] = await Promise.all([
        companyProfiles(rows.map(row => row.company_id)),
        profiles(rows.map(row => row.author)),
        data(table('post_reactions').select('post_id,user_id,kind').in('post_id', ids)),
        data(table('post_comments').select('post_id').in('post_id', ids))
      ]);
      const posts = rows.map(row => {
        const cp = companies.get(row.company_id);
        return {
          ...row,
          company: { name: cp?.name ?? 'Empresa', logo: cp?.logo ?? null },
          author: authors.get(row.author) ?? null,
          reactions: { apoyo: 0, util: 0, idea: 0 },
          mine: new Set(),
          comments: 0
        };
      });
      const byId = index(posts, 'id');
      for (const reaction of reactions) {
        const post = byId.get(reaction.post_id);
        post.reactions[reaction.kind]++;
        if (reaction.user_id === uid) post.mine.add(reaction.kind);
      }
      for (const comment of comments) byId.get(comment.post_id).comments++;
      return posts;
    },

    async post({ kind, body, visibility }) {
      const uid = user();
      await data(table('posts').insert({ company_id: company(), kind, body, visibility }));
      profileCache.delete(uid);
    },

    async deletePost(id) {
      await changed(table('posts').delete().eq('id', id));
    },

    async react(postId, kind) {
      const uid = user();
      const own = query => query.eq('post_id', postId).eq('user_id', uid).eq('kind', kind);
      const existing = await data(own(table('post_reactions').select('post_id')).maybeSingle());
      if (existing) await data(own(table('post_reactions').delete()));
      else await data(table('post_reactions').insert({ post_id: postId, kind }));
    },

    async comments(postId) {
      return data(table('post_comments').select('*').eq('post_id', postId).order('created_at'));
    },

    async comment(postId, body) {
      const uid = user();
      await data(table('post_comments').insert({ post_id: postId, body }));
      profileCache.delete(uid);
    },

    async report(target_kind, target_id, reason) {
      await data(table('reports').insert({ target_kind, target_id, reason }));
    },

    async conversations() {
      const id = company();
      const uid = user();
      let query = table('conversations').select('id,kind,title,company_a,company_b,last_message_at,created_at')
        .order('last_message_at', { ascending: false });
      query = id ? query.or(`kind.eq.directo,company_a.eq.${id},company_b.eq.${id}`) : query.eq('kind', 'directo');
      const rows = await data(query);
      if (!rows.length) return [];
      const directs = rows.filter(row => row.kind === 'directo').map(row => row.id);
      const other = row => row.company_a === id ? row.company_b : row.company_a;
      const [reads, participants, companies] = await Promise.all([
        data(table('conversation_reads').select('conversation_id,last_read_at').eq('user_id', uid)
          .in('conversation_id', rows.map(row => row.id))),
        directs.length ? data(table('conversation_participants').select('conversation_id,user_id')
          .in('conversation_id', directs).neq('user_id', uid)) : [],
        companyProfiles(rows.filter(row => row.kind === 'empresas').map(other))
      ]);
      const people = await profiles(participants.map(row => row.user_id));
      const lastRead = index(reads, 'conversation_id');
      const directById = index(participants, 'conversation_id');
      return rows.map(row => {
        let display = { title: row.title ?? 'Canal del equipo' };
        if (row.kind === 'empresas') {
          const cp = companies.get(other(row));
          display = { title: cp?.name ?? 'Empresa', logo: cp?.logo ?? null };
        } else if (row.kind === 'directo') {
          const person = people.get(directById.get(row.id)?.user_id);
          display = { title: person?.name ?? 'Mensaje directo', avatar: person?.avatar ?? null };
        }
        const { created_at, ...conversation } = row;
        const readAt = lastRead.get(row.id)?.last_read_at ?? created_at;
        const unread = Date.parse(row.last_message_at) > Date.parse(readAt) ? 1 : 0;
        return { ...conversation, unread, display };
      });
    },

    async messages(convId, { before, limit = 50 } = {}) {
      let query = table('messages').select('*').eq('conversation_id', convId)
        .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(limit);
      if (before) query = query.lt('created_at', before);
      return (await data(query)).reverse();
    },

    async send(convId, { body = null, file = null }) {
      const sent = await changed(table('messages').insert({ conversation_id: convId, body, file }));
      // Lo que yo escribo no cuenta como «sin leer».
      await PP.net.markRead(convId).catch(() => {});
      return sent;
    },

    async markRead(convId) {
      const row = await data(table('conversations').select('last_message_at').eq('id', convId).maybeSingle());
      if (!row) throw new Error('No tienes acceso a esto.');
      await data(table('conversation_reads').upsert({
        conversation_id: convId, user_id: user(), last_read_at: row.last_message_at
      }, { onConflict: 'conversation_id,user_id' }));
    },

    async startDirect(userId) {
      return rpc('start_direct', { p_other: userId });
    },

    async createChannel(title) {
      return changed(table('conversations').insert({ kind: 'equipo', company_a: company(), title }));
    },

    async subscribe(convId, onMessage) {
      return subscribeMessages(onMessage, 'conversation_id=eq.' + convId);
    },

    async subscribeAll(onAny) {
      return subscribeMessages(onAny);
    },

    async upload(file, { companyLibrary = false, convId, name, kind = 'archivo' } = {}) {
      if (file.size > 20 * 1024 * 1024) throw new Error('El archivo supera los 20 MB.');
      const api = client();
      const uid = user();
      const id = companyLibrary ? company() : convId;
      if (!id) throw new Error(companyLibrary ? 'Selecciona una empresa.' : 'Selecciona una conversación.');
      const safeName = String(name || file.name || 'archivo').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase().replace(/[^a-z0-9.-]+/g, '-').replace(/^[.-]+|[.-]+$/g, '').slice(0, 160) || 'archivo';
      // getRandomValues also works on local HTTP origins.
      const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
      bytes[6] = (bytes[6] & 15) | 64;
      bytes[8] = (bytes[8] & 63) | 128;
      const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
      const uuid = hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
      const path = (companyLibrary ? 'empresa/' : 'chat/') + id + '/' + uuid + '-' + safeName;
      const metadata = { path, name: safeName, size: file.size, mime: file.type || 'application/octet-stream' };
      const bucket = api.storage.from('archivos');
      await data(bucket.upload(path, file, { contentType: metadata.mime }));
      try {
        await data(api.from('files').insert({
          ...metadata, kind, company_id: companyLibrary ? id : null, conversation_id: companyLibrary ? null : id
        }));
      } catch (error) {
        // A failed network response can leave the insert committed.
        if (error.message !== 'Sin conexión.') await data(bucket.remove([path])).catch(() => {});
        throw error;
      }
      profileCache.delete(uid);
      return metadata;
    },

    async library() {
      return data(scope(table('files').select('*')).order('created_at', { ascending: false }));
    },

    async fileUrl(path) {
      return (await data(client().storage.from('archivos').createSignedUrl(path, 3600))).signedUrl;
    },

    async deleteFile(id) {
      const api = client();
      const file = await changed(api.from('files').delete().eq('id', id));
      await data(api.storage.from('archivos').remove([file.path]));
    },

    async tasks() {
      return data(scope(table('tasks').select('*')).order('created_at', { ascending: false }));
    },

    async createTask({ title, detail, assignee, due }) {
      return changed(table('tasks').insert({ company_id: company(), title, detail, assignee: assignee || null, due: due || null }));
    },

    async updateTask(id, patch) {
      const fields = pick(patch, ['title', 'detail', 'assignee', 'due', 'status']);
      if (fields.assignee === '') fields.assignee = null;
      if (fields.due === '') fields.due = null;
      const row = await changed(table('tasks').update(fields).eq('id', id));
      profileCache.delete(row.assignee || user());
      return row;
    },

    async deleteTask(id) {
      await changed(table('tasks').delete().eq('id', id));
    },

    async activity({ mine = true } = {}) {
      let query = table('activity').select('*').order('created_at', { ascending: false }).order('id', { ascending: false }).limit(50);
      query = mine ? query.eq('user_id', user()) : scope(query);
      return data(query);
    },

    async stats() {
      const uid = user();
      const id = company();
      const count = async query => (await result(query)).count ?? 0;
      const head = name => table(name).select('*', { count: 'exact', head: true });
      const [person, posts, comments, connections, invites, tasksDone, files, members] = await Promise.all([
        me(),
        count(head('posts').eq('author', uid)),
        count(head('post_comments').eq('author', uid)),
        id ? count(head('company_connections').or(`from_company.eq.${id},to_company.eq.${id}`).eq('status', 'aceptada')) : 0,
        count(head('activity').eq('user_id', uid).eq('action', 'invitar')),
        count(head('activity').eq('user_id', uid).eq('action', 'completar_tarea')),
        count(head('files').eq('uploaded_by', uid)),
        id ? count(scope(head('company_members'), id)) : 0
      ]);
      return { points: person?.points ?? 0, posts, comments, connections, invites, tasksDone, files, members };
    },

    async isPlatformAdmin() {
      return rpc('is_platform_admin');
    },

    async adminStats() {
      return rpc('admin_stats');
    },

    async reports() {
      return data(table('reports').select('*').order('created_at', { ascending: false }));
    },

    async resolveReport(id, status) {
      await changed(table('reports').update({ status }).eq('id', id));
    },

    async hidePost(id, hidden) {
      await rpc('admin_hide_post', { p_id: id, p_hidden: hidden });
    }
  };

  const levels = [
    ['semilla', 'Semilla', 0, 'var(--accent)', '<ellipse cx="32" cy="44" rx="8" ry="5" transform="rotate(-25 32 44)"/>'],
    ['brote', 'Brote', 50, 'var(--brand)', '<path d="M32 51V34m0 6q-12 0-14-11 12 0 14 11Zm0-6q1-11 13-13-1 11-13 13Z"/>'],
    ['planta', 'Planta', 150, 'var(--brand)', '<path d="M32 51V22m0 20Q17 42 15 30q14 0 17 12Zm0-8q2-12 15-12-2 12-15 12Zm0-9q-9-6-6-15 10 5 6 15Z"/>'],
    ['arbol', 'Árbol', 400, 'var(--accent)', '<path d="M32 51V36m0 6 8-7M21 36a8 8 0 0 1-4-15 10 10 0 0 1 19-5 10 10 0 0 1 10 7 7 7 0 0 1-4 13Z"/>'],
    ['bosque', 'Bosque', 1000, 'var(--brand)', '<path d="M14 50V37m18 13V37m18 13V37M5 37l9-18 9 18Zm15 0 12-25 12 25Zm21 0 9-18 9 18Z"/>']
  ];
  const badges = [
    ['primer_equipo', 'Primer equipo', 'Ten al menos 2 personas en tu equipo.', 'members', 2, 'users'],
    ['conector', 'Conector', 'Conecta con 3 empresas.', 'connections', 3, 'globe'],
    ['buen_vecino', 'Buen vecino', 'Escribe 5 comentarios.', 'comments', 5, 'chat'],
    ['voz_de_la_red', 'Voz de la red', 'Haz 5 publicaciones en el muro.', 'posts', 5, 'edit'],
    ['manos_a_la_obra', 'Manos a la obra', 'Completa 10 tareas.', 'tasksDone', 10, 'check'],
    ['archivista', 'Archivista', 'Comparte 5 archivos.', 'files', 5, 'file'],
    ['anfitrion', 'Anfitrión', 'Logra que 3 personas se unan con tus códigos.', 'invites', 3, 'user']
  ];

  PP.juego = {
    nivel(points) {
      const total = Math.max(0, Number(points) || 0);
      const nextIndex = levels.findIndex(level => level[2] > total);
      const [id, nombre, min] = levels[nextIndex === -1 ? levels.length - 1 : nextIndex - 1];
      const next = levels[nextIndex];
      const siguiente = next ? { nombre: next[1], min: next[2] } : null;
      const pct = next ? 100 * (total - min) / (next[2] - min) : 100;
      return { id, nombre, min, siguiente, pct };
    },

    nivelArt(id) {
      const [, , , color, plant] = levels.find(level => level[0] === id) || levels[0];
      return `<svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><g fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${plant}<path d="M7 53h50" stroke="var(--accent)"/></g></svg>`;
    },

    insignias(stats = {}) {
      return badges.map(([id, nombre, desc, field, threshold, icon]) => ({
        id, nombre, desc, lograda: (stats[field] ?? 0) >= threshold, icon
      }));
    },

    misiones(stats = {}, profile, companyProfile) {
      const complete = profile?.bonus_claimed || (profile?.name && profile.cargo && profile.bio && profile.avatar);
      return [
        ['perfil_completo', 'Completa tu perfil', 15, complete, 'perfil'],
        ['invitar', 'Invita a tu equipo', 20, stats.invites > 0, 'equipo'],
        ['empresa_visible', 'Haz visible tu empresa en la red', 0, companyProfile?.visible, 'red'],
        ['conectar', 'Conecta con una empresa', 15, stats.connections > 0, 'red'],
        ['publicar', 'Publica en el muro', 5, stats.posts > 0, 'red'],
        ['compartir_archivo', 'Comparte un informe', 3, stats.files > 0, 'equipo'],
        ['completar_tarea', 'Completa una tarea', 5, stats.tasksDone > 0, 'equipo']
      ].map(([id, titulo, puntos, hecha, route]) => ({ id, titulo, puntos, hecha: Boolean(hecha), ir: '#/' + route }));
    },

    avatarSvg(avatar, size = 48) {
      const scene = globalThis.PPScene;
      const styles = ['corto', 'largo', 'mono', 'calvo', 'rizos'];
      const shirts = ['var(--c3)', 'var(--c2)', 'var(--c4)', 'var(--c5)', 'var(--c6)', 'var(--c1)'];
      const dimension = Number(size) > 0 && Number.isFinite(Number(size)) ? Number(size) : 48;
      const nuevo = PP.perfil?.art(avatar, dimension);
      if (nuevo) return nuevo;
      let art;
      if (avatar && typeof avatar === 'object' && scene?.person) {
        const color = (palette, index) => Number.isInteger(index) ? palette[index] : undefined;
        art = scene.person({
          skin: color(scene.SKINS, avatar.skin),
          hair: color(scene.HAIRS, avatar.hair),
          hairStyle: styles.includes(avatar.hairStyle) ? avatar.hairStyle : 'corto',
          shirt: color(shirts, avatar.shirt),
          extras: Array.isArray(avatar.extras)
            ? avatar.extras.filter(extra => ['delantal', 'gorra', 'caja', 'bolsa', 'gafas', 'corbata', 'brazos'].includes(extra))
            : []
        });
      } else {
        const name = typeof avatar === 'string' ? avatar : 'Sin avatar';
        const initials = (name || '').trim().split(/\s+/).slice(0, 2)
          .map(word => word.match(/\p{L}|\p{N}/u)?.[0] ?? '').join('').toUpperCase() || '?';
        art = `<circle cx="60" cy="70" r="55" fill="var(--brand)"/><text x="60" y="70" dy=".35em" font-size="44" text-anchor="middle" fill="var(--card)">${initials}</text>`;
      }
      return `<svg viewBox="0 0 120 140" width="${dimension}" height="${dimension}" aria-hidden="true">${art}</svg>`;
    },

    roles: {
      owner: { label: 'Dueño', desc: 'Administra la empresa y todos los roles del equipo.' },
      admin: { label: 'Admin', desc: 'Gestiona el equipo, los canales y las conexiones.' },
      editor: { label: 'Editor', desc: 'Edita datos, publica, crea tareas y sube archivos.' },
      lector: { label: 'Lector', desc: 'Consulta datos, conversa y actualiza sus tareas asignadas.' }
    }
  };
})(globalThis.PP);
