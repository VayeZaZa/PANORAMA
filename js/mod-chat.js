/* Pregunta que responde: «¿Qué pasa con mi equipo?»
   Chat interno de la empresa: solo para las personas invitadas con el código. Mensajes y archivos. */
(function () {
  'use strict';
  const { h, icon, btn } = PP;
  const sections = { equipo: 'Mi equipo', directo: 'Mensajes directos' }; // Chat interno: canales del equipo y mensajes entre dos personas.
  const pageSize = 50;
  const maxSize = 20 * 1024 * 1024;
  const dayFormat = new Intl.DateTimeFormat('es-CO', { dateStyle: 'long' });
  const timeFormat = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit' });
  const tell = error => PP.toast(error.message, 'bad');
  const titleOf = conv => conv.display?.title || conv.title || sections[conv.kind];
  const route = id => '#/chat?c=' + encodeURIComponent(id);

  function avatar(name, art, logo) {
    const initials = (name || '').trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
    const node = h('span', { class: 'ch-avatar', 'aria-hidden': 'true' }, initials);
    if (art) node.innerHTML = PP.juego.avatarSvg(art, 40);
    if (logo) {
      try {
        const url = new URL(logo, location.href);
        if (['https:', 'http:', 'blob:'].includes(url.protocol) || /^data:image\/(png|jpeg|webp|gif);base64,/i.test(logo)) {
          const img = h('img', { src: url.href, alt: '', onerror: () => img.remove() });
          node.append(img);
        }
      } catch { /* El avatar conserva las iniciales. */ }
    }
    return node;
  }

  function empty(text, offline = false) {
    return h('div', { class: 'ch-empty' },
      offline ? h('div', { class: 'ch-art', 'aria-hidden': 'true', html: window.PPScene?.character('asesor', 'tranquilo') }) : icon('chat'),
      h('p', null, text),
      offline ? h('a', { class: 'btn primary', href: '#/ajustes' }, 'Ir a Ajustes') : null);
  }

  function captureReport(method) {
    const download = PP.exp.download;
    const createObjectURL = URL.createObjectURL;
    const click = HTMLAnchorElement.prototype.click;
    const blobs = new Map();
    let result;
    const capture = (name, blob) => { result = { name, blob }; };
    try {
      PP.exp.download = capture;
      // Los exportadores actuales llaman a download por cierre léxico.
      URL.createObjectURL = function (blob) {
        const url = createObjectURL.call(URL, blob);
        blobs.set(url, blob);
        return url;
      };
      HTMLAnchorElement.prototype.click = function () {
        if (this.download && blobs.has(this.href)) capture(this.download, blobs.get(this.href));
        else click.call(this);
      };
      PP.reports[method]();
    } finally {
      HTMLAnchorElement.prototype.click = click;
      URL.createObjectURL = createObjectURL;
      PP.exp.download = download;
    }
    if (!(result?.blob instanceof Blob)) throw new Error('No se pudo generar el archivo.');
    return result;
  }

  function fileCard(file) {
    const mime = file.mime || '';
    const type = /spreadsheet|excel/.test(mime) ? 'sheet'
      : mime.startsWith('image/') ? 'eye'
        : /^(audio|video)\//.test(mime) ? 'phone' : 'file';
    const size = file.size >= 1048576 ? PP.fmt.num(file.size / 1048576, 1) + ' MB'
      : file.size >= 1024 ? PP.fmt.num(file.size / 1024, 1) + ' KB' : file.size + ' B';
    return h('div', { class: 'ch-file' }, icon(type),
      h('div', null, h('strong', null, file.name), h('small', null, size)),
      btn('Abrir', async () => {
        const tab = window.open('about:blank', '_blank');
        if (tab) tab.opener = null;
        try {
          const url = await PP.net.fileUrl(file.path);
          if (tab) tab.location.replace(url);
          else location.assign(url);
        } catch (error) {
          tab?.close();
          tell(error);
        }
      }, 'ghost'));
  }

  function composer(convId, onSent) {
    const input = h('textarea', { rows: 1, maxlength: 4000, 'aria-label': 'Mensaje' });
    const resize = () => {
      input.style.height = 'auto';
      input.style.height = Math.min(input.scrollHeight + 2, 132) + 'px';
    };
    input.addEventListener('input', resize);
    const picker = h('input', { type: 'file', hidden: true });
    const attach = btn('Adjuntar', () => picker.click(), 'ghost', 'upload');
    const send = h('button', { type: 'submit', class: 'btn primary' }, icon('arrow'), 'Enviar');
    const summary = h('summary', { class: 'btn ghost' }, icon('file'), 'Compartir de Panorama');
    const share = h('details', { class: 'ch-share' }, summary);
    let busy = false;
    let pendingFile = null;

    async function submit(getFile) {
      if (busy) return;
      const body = input.value.trim();
      if (!body && !getFile && !pendingFile) return;
      busy = true;
      input.disabled = attach.disabled = send.disabled = true;
      share.open = false;
      form.setAttribute('aria-busy', 'true');
      try {
        if (getFile) {
          const { blob, name, kind } = getFile();
          if (blob.size > maxSize) throw new Error('El archivo supera el límite de 20 MB.');
          if (pendingFile) throw new Error('Envía primero el archivo pendiente.');
          pendingFile = await PP.net.upload(blob, { convId, name, kind });
        }
        const message = await PP.net.send(convId, { body, file: pendingFile });
        pendingFile = null;
        input.value = '';
        resize();
        onSent(message);
      } catch (error) {
        tell(error);
      } finally {
        busy = false;
        input.disabled = attach.disabled = send.disabled = false;
        form.removeAttribute('aria-busy');
        pending.hidden = !pendingFile;
        pending.textContent = pendingFile ? 'Adjunto pendiente: ' + pendingFile.name : '';
      }
    }

    const exports = [['Informe Word', 'wordReport', 'informe'], ['Excel completo', 'excelAll', 'excel']];
    share.append(h('div', { class: 'ch-share-options' }, exports.map(([label, method, kind]) =>
      btn(label, () => submit(() => ({ ...captureReport(method), kind })), 'ghost'))));
    picker.addEventListener('change', () => {
      const blob = picker.files[0];
      picker.value = '';
      if (blob) submit(() => ({ blob, name: blob.name, kind: 'archivo' }));
    });
    const pending = h('small', { class: 'ch-pending', hidden: true, role: 'status' });
    const form = h('form', { class: 'ch-compose', onsubmit: event => { event.preventDefault(); submit(); } },
      pending, input, picker, h('div', { class: 'ch-compose-actions' }, attach, share, send));
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        submit();
      }
    });
    return form;
  }

  function conversation(root, conv, onRead) {
    const user = PP.state.user;
    const title = titleOf(conv);
    const participants = h('small', { class: 'ch-participants' });
    const history = h('div', { class: 'ch-history', tabindex: 0, 'aria-label': 'Mensajes' });
    const log = h('div', { role: 'log', 'aria-label': 'Conversación', 'aria-relevant': 'additions' });
    const status = h('div', { class: 'ch-status', role: 'status' });
    const messages = new Map();
    const profiles = new Map();
    let cursor;
    let ready = false;
    let loading = false;
    let more = true;
    let readQueue = Promise.resolve();

    function draw() {
      const sorted = [...messages.values()].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id.localeCompare(b.id));
      let previousDay;
      let previousAuthor;
      let group;
      PP.clear(log);
      for (const msg of sorted) {
        const date = new Date(msg.created_at);
        const day = dayFormat.format(date);
        const mine = msg.author === user.id;
        if (day !== previousDay) {
          log.append(h('div', { class: 'ch-day' }, day));
          previousDay = day;
          previousAuthor = null;
        }
        if (msg.author !== previousAuthor) {
          const profile = profiles.get(msg.author);
          const name = mine ? 'Tú' : profile?.name || 'Participante';
          group = h('div', { class: 'ch-group' + (mine ? ' ch-mine' : '') },
            avatar(name, profile?.avatar), h('div', { class: 'ch-bubbles' }, h('strong', { class: 'ch-author' }, name)));
          log.append(group);
          group = group.lastElementChild;
          previousAuthor = msg.author;
        }
        group.append(h('div', { class: 'ch-bubble' },
          msg.body ? h('div', { class: 'ch-body' }, msg.body) : null,
          msg.file ? fileCard(msg.file) : null,
          h('time', { datetime: msg.created_at }, timeFormat.format(date))));
      }
      if (ready && !sorted.length) log.append(empty('Aún no hay mensajes.'));
    }

    async function add(rows, position) {
      for (const row of rows) messages.set(row.id, row);
      const ids = [...new Set(rows.map(row => row.author).filter(id => id && !profiles.has(id)))];
      if (ids.length) {
        try {
          for (const [id, profile] of await PP.net.profiles(ids)) profiles.set(id, profile);
        } catch (error) { if (root.isConnected) tell(error); }
      }
      if (!root.isConnected) return;
      const top = history.scrollTop;
      const height = log.offsetHeight;
      draw();
      if (position === 'bottom') history.scrollTop = history.scrollHeight;
      if (position === 'prepend') history.scrollTop = top + log.offsetHeight - height;
    }

    async function load(older = false) {
      if (loading || (older && (!cursor || !more))) return;
      loading = true;
      status.textContent = older ? 'Cargando mensajes anteriores…' : 'Cargando mensajes…';
      try {
        const rows = await PP.net.messages(conv.id, { before: older ? cursor : undefined, limit: pageSize });
        cursor = rows[0]?.created_at || cursor;
        more = rows.length === pageSize;
        ready = true;
        await add(rows, older ? 'prepend' : 'bottom');
        status.replaceChildren();
      } catch (error) {
        status.replaceChildren(h('span', null, error.message), btn('Reintentar', () => load(older), 'ghost'));
      } finally {
        loading = false;
      }
    }

    function markRead(message) {
      readQueue = readQueue.then(async () => {
        if (!root.isConnected) return;
        await PP.net.markRead(conv.id);
        if (root.isConnected) onRead(message);
      }).catch(error => { if (root.isConnected) tell(error); });
    }

    function receive(message) {
      if (!root.isConnected) return;
      const atBottom = history.scrollHeight - history.scrollTop - history.clientHeight < 64;
      if (!messages.has(message.id)) add([message], atBottom || message.author === user.id ? 'bottom' : 'keep');
      markRead(message);
    }

    history.append(status, log);
    history.addEventListener('scroll', () => { if (history.scrollTop < 48) load(true); });
    root.append(h('header', { class: 'ch-header' },
      h('a', { class: 'ch-back btn ghost', href: '#/chat' }, icon('back'), 'Volver'),
      avatar(title, conv.display?.avatar, conv.display?.logo),
      h('div', null, h('h2', null, title), participants)), history,
      composer(conv.id, async message => {
        if (!root.isConnected) return;
        if (message?.id) receive(message);
        else {
          try {
            const rows = await PP.net.messages(conv.id, { limit: pageSize });
            await add(rows, 'bottom');
            if (root.isConnected) markRead(rows.at(-1));
          } catch (error) { if (root.isConnected) tell(error); }
        }
      }));

    participants.textContent = conv.kind === 'equipo' ? PP.co().name : [conv.kind === 'directo' ? 'Tú' : PP.co().name, title].join(' · ');
    if (conv.kind === 'equipo') {
      PP.net.members().then(members => {
        const names = members.map(member => member.profile?.name).filter(Boolean);
        if (names.length) {
          participants.textContent = names.join(', ');
          participants.title = participants.textContent;
        }
      }).catch(error => { if (root.isConnected) tell(error); });
    }
    const observer = new MutationObserver(() => {
      if (!root.isConnected) {
        observer.disconnect();
        stop?.();
      }
    });
    let stop;
    observer.observe(document.body, { childList: true, subtree: true });
    Promise.resolve(PP.net.subscribe(conv.id, receive)).then(unsubscribe => {
      if (root.isConnected) stop = unsubscribe;
      else unsubscribe?.();
    }).catch(error => { if (root.isConnected) tell(error); });
    markRead();
    load();
  }

  PP.register({
    id: 'chat', always: true, title: 'Chat', icon: 'chat', group: 'red', order: 3, desc: 'Mensajes rápidos y archivos',
    async render(el) {
      if (!PP.cloud?.enabled() || !PP.state.user?.cloud) {
        el.append(empty('Para chatear con tu equipo, entra con tu cuenta (correo y contraseña).', true));
        if (PP.cloud?.enabled()) el.append(btn('Conectar mi cuenta', () => PP.onboarding.auth('login', true), 'primary'));
        return;
      }
      // Una empresa creada sin conexión solo existe en este equipo: hay que subirla antes de usar el chat.
      if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(PP.co()?.id || '')) {
        el.append(empty('Esta empresa está guardada solo en este equipo. Súbela a la nube para chatear con tu equipo e invitar personas.'));
        const up = btn('Subir empresa a la nube', async () => {
          up.disabled = true; up.textContent = 'Subiendo…';
          try { await PP.cloud.uploadLocal(); PP.toast('Empresa subida a la nube'); PP.boot(); }
          catch (e) { up.disabled = false; up.textContent = 'Subir empresa a la nube'; PP.toast(PP.cloud.errMsg ? PP.cloud.errMsg(e) : 'No pudimos subir la empresa. Revisa tu conexión.'); }
        }, 'primary');
        el.append(up);
        return;
      }
      PP.reports?.prefetch?.(); // tareas y equipo listos por si se comparte el Excel en el chat
      const selected = new URLSearchParams(location.hash.split('?')[1]).get('c');
      const list = h('aside', { class: 'ch-list', 'aria-label': 'Conversaciones' });
      const pane = h('section', { class: 'ch-pane' });
      // Tema del sector: marco de cabecera y colores (si la imagen no existe, el chat se ve normal).
      const marco = PP.tema ? PP.tema.of(PP.co()).marcoChat : '';
      const layout = h('div', { class: 'ch-layout' + (marco ? ' ch-sector' : ''), style: marco ? { '--ch-marco': 'url("' + PP.tema.abs(marco) + '")' } : null }, list, pane);
      el.append(layout);
      list.append(h('p', { class: 'ch-status', role: 'status' }, 'Cargando conversaciones…'));
      let rows;

      function createChannel() {
        const input = h('input', { required: true, maxlength: 60 });
        PP.modal({ title: 'Nuevo canal', body: close => {
          const submit = h('button', { class: 'btn primary', type: 'submit' }, 'Crear canal');
          return h('form', { class: 'ch-channel', onsubmit: async event => {
            event.preventDefault();
            const title = input.value.trim();
            if (!title || submit.disabled) return;
            submit.disabled = true;
            try {
              const result = await PP.net.createChannel(title);
              close();
              if (!el.isConnected) return;
              const id = typeof result === 'string' ? result : result?.id;
              if (id) location.hash = route(id);
              else PP.render();
            } catch (error) { tell(error); }
            finally { submit.disabled = false; }
          } }, h('label', null, 'Nombre del canal', input), submit);
        } });
      }

      /* Nuevo mensaje directo: elige a alguien de tu equipo. */
      async function newDirect() {
        let people;
        try { people = (await PP.net.members()).filter(m => m.user_id !== PP.state.user?.id); } catch (error) { return tell(error); }
        if (!people.length) return PP.modal({ title: 'Mensaje directo', body: h('p', { class: 'muted' }, 'Todavía no hay más personas en tu equipo. Invítalas en Equipo → Invitar con tu código.'), actions: [{ label: 'Ir a invitar', kind: 'primary', onClick: () => PP.go('equipo') }, { label: 'Cerrar', kind: 'ghost' }] });
        const m = PP.modal({ title: 'Mensaje directo', body: h('div', { class: 'ch-people' }, people.map(person => {
          const name = person.profile?.name || 'Integrante';
          return h('button', { type: 'button', class: 'ch-item', onclick: async () => {
            try { const id = await PP.net.startDirect(person.user_id); m.close(); location.hash = route(id); }
            catch (error) { tell(error); }
          } }, avatar(name, person.profile?.avatar), h('strong', null, name), h('span', { class: 'ch-item-meta' }, person.cargo || person.profile?.cargo || ''));
        })) });
      }

      function drawList() {
        PP.clear(list).append(h('h2', { class: 'ch-list-title' }, 'Conversaciones'));
        for (const [kind, label] of Object.entries(sections)) {
          const items = rows.filter(row => row.kind === kind);
          list.append(h('section', { class: 'ch-section' },
            h('div', { class: 'ch-section-head' }, h('h3', null, label),
              kind === 'equipo' && PP.net.can('crear_canal') ? btn('Nuevo canal', createChannel, 'ghost', 'plus') : kind === 'directo' ? btn('Nuevo', newDirect, 'ghost', 'plus') : null),
            items.length ? items.map(row => {
              const title = titleOf(row);
              return h('a', { class: 'ch-item', href: route(row.id), 'aria-current': selected === row.id ? 'page' : null },
                avatar(title, row.display?.avatar, row.display?.logo), h('strong', null, title),
                h('span', { class: 'ch-item-meta' },
                  row.last_message_at ? h('time', { datetime: row.last_message_at }, timeFormat.format(new Date(row.last_message_at))) : null,
                  row.unread ? h('span', { class: 'ch-badge', 'aria-label': typeof row.unread === 'number' ? row.unread + ' sin leer' : 'Sin leer' },
                    typeof row.unread === 'number' ? row.unread : null) : null));
            }) : h('p', { class: 'ch-list-empty' }, 'Sin conversaciones')));
        }
      }

      try {
        const [result] = await Promise.all([PP.net.conversations(), PP.net.myRole()]);
        if (!el.isConnected) return;
        rows = result;
        drawList();
        // Abre en General por defecto (nunca un panel vacío).
        const conv = rows.find(row => row.id === selected && row.kind in sections) || (!selected ? rows.find(row => row.kind === 'equipo' && /general/i.test(row.title || row.display?.title || '')) || rows.find(row => row.kind === 'equipo') : null);
        if (conv) {
          layout.classList.add('ch-layout-open');
          conversation(pane, conv, message => {
            conv.unread = 0;
            if (message && Date.parse(message.created_at) > Date.parse(conv.last_message_at)) {
              conv.last_message_at = message.created_at;
              rows.sort((a, b) => Date.parse(b.last_message_at) - Date.parse(a.last_message_at));
            }
            drawList();
          });
        } else pane.append(empty(selected ? 'Esta conversación no está disponible.' : 'Elige una conversación.'));
        if (selected && !conv) list.prepend(h('p', { class: 'ch-status ch-unavailable', role: 'status' }, 'Esta conversación no está disponible.'));
      } catch (error) {
        if (el.isConnected) list.replaceChildren(h('p', { class: 'ch-status', role: 'status' }, error.message),
          btn('Reintentar', () => PP.render(), 'ghost'));
      }
    }
  });
})();
