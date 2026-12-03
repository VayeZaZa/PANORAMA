/* Panorama · equipo, invitaciones, tareas y biblioteca. */
(function () {
  'use strict';
  const { h, btn, fmt } = PP;
  const roles = {
    owner: ['Dueño', 'Administra la empresa, sus miembros y sus permisos.'],
    admin: ['Admin', 'Gestiona editores y lectores, e invita al equipo.'],
    editor: ['Editor', 'Edita datos, crea tareas y sube archivos.'],
    lector: ['Lector', 'Consulta datos y actualiza las tareas que le asignan.']
  };
  const statuses = [['pendiente', 'Pendiente'], ['en_curso', 'En curso'], ['hecha', 'Hecha']];
  const tabs = ['Personas', 'Invitar', 'Tareas', 'Archivos'];
  const maxBytes = 20 * 1024 * 1024;
  const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

  const card = (...children) => h('section', { class: 'eq-card' }, children);
  const actions = (...children) => h('div', { class: 'eq-actions' }, children);
  const muted = text => h('p', { class: 'eq-muted' }, text);
  const heading = text => h('h3', null, text);
  const art = (html, cls) => h('div', { class: cls, html, 'aria-hidden': 'true' });
  const empty = (message, action) => card(h('div', { class: 'eq-empty' },
    art(window.PPScene?.character('asesor', 'tranquilo'), 'eq-guide'), muted(message), action));
  const label = (name, control) => h('label', { class: 'eq-field' }, name, control);
  const select = (options, value) => h('select', null,
    options.map(([id, text]) => h('option', { value: id, selected: id === value }, text)));
  const roleOptions = admin => (admin ? ['lector', 'editor', 'admin'] : ['lector', 'editor'])
    .map(id => [id, roles[id][0]]);
  const memberName = member => member?.profile?.name || 'Integrante';
  const date = value => fmt.dateShort(value.slice(0, 10));

  function avatar(member, mini = false) {
    const initials = memberName(member).trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
    const cls = mini ? 'eq-avatar eq-avatar-mini' : 'eq-avatar';
    return member?.profile?.avatar
      ? art(PP.juego.avatarSvg(member.profile.avatar, mini ? 28 : 88), cls)
      : h('span', { class: cls, 'aria-hidden': 'true' }, initials);
  }

  function error(err) {
    PP.toast(err?.message || 'No se pudo completar la acción.', 'bad');
  }

  function submit(form, work) {
    let busy = false;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (busy) return;
      const button = form.querySelector('button[type=submit]');
      busy = true;
      if (button) button.disabled = true;
      try { await work(event); } catch (err) { error(err); }
      finally {
        busy = false;
        if (button) button.disabled = false;
      }
    });
    return form;
  }

  function button(text, work, kind = 'soft', icon) {
    return btn(text, async event => {
      const control = event.currentTarget;
      control.disabled = true;
      try { await work(event); } catch (err) { error(err); }
      finally { control.disabled = false; }
    }, kind, icon);
  }

  const submitButton = text => h('button', { type: 'submit', class: 'btn primary' }, text);
  const form = (...controls) => h('form', { class: 'eq-form' }, controls);
  const confirm = (message, ok) => PP.confirm(message, { danger: true, ok });

  function editDialog(title, fields, saveText, save) {
    PP.modal({
      title,
      body: close => submit(form(fields, actions(
        btn('Cancelar', close, 'ghost'), submitButton(saveText))), async () => {
        await save();
        close();
      })
    });
  }

  function joinCard(net) {
    const code = h('input', { required: true, maxlength: 9, autocapitalize: 'characters', spellcheck: 'false' });
    return card(heading('¿Te invitaron?'),
      submit(form(label('Código', code), submitButton('Unirme')), async () => {
        const value = code.value.trim().toUpperCase();
        if (!value) throw new Error('Escribe el código de invitación.');
        await net.joinWithCode(value);
        PP.toast('Ya haces parte del equipo.');
        location.hash = '#/equipo';
        PP.boot();
      }));
  }

  function people(ctx, members) {
    const points = members.reduce((total, member) => total + (Number(member.profile?.points) || 0), 0);
    const level = PP.juego.nivel(points);
    const cards = members.map(member => {
      const self = member.user_id === ctx.userId;
      const name = memberName(member);
      const manageable = ctx.net.can('gestionar_miembros') && member.role !== 'owner' &&
        (ctx.role === 'owner' || member.role !== 'admin');
      const menu = manageable && h('details', { class: 'eq-menu' },
        h('summary', null, 'Gestionar'),
        actions(button('Editar rol y cargo', () => {
          const role = select(roleOptions(ctx.role === 'owner'), member.role);
          const cargo = h('input', { value: member.cargo || '', maxlength: 60 });
          editDialog('Editar integrante', [label('Rol', role), label('Cargo', cargo)], 'Guardar', async () => {
            await ctx.net.setMember(member.user_id, { role: role.value, cargo: cargo.value.trim() || null });
            ctx.refresh();
          });
        }, 'ghost', 'edit'), !self && button('Quitar', async () => {
          if (!await confirm('¿Quitar a ' + name + ' del equipo?', 'Quitar')) return;
          await ctx.net.removeMember(member.user_id);
          ctx.refresh();
        }, 'danger', 'trash')));
      return card(h('div', { class: 'eq-person' }, avatar(member), heading(name),
        (member.cargo || member.profile?.cargo) && muted(member.cargo || member.profile.cargo),
        actions(h('span', { class: 'eq-chip' }, roles[member.role]?.[0] || member.role),
          h('span', { class: 'eq-chip' }, PP.juego.nivel(Number(member.profile?.points) || 0).nombre)),
        !self && button('Mensaje directo', async () => {
          const id = await ctx.net.startDirect(member.user_id);
          location.hash = '#/chat?c=' + encodeURIComponent(id);
        }, 'soft', 'chat'), menu));
    });
    return [
      card(h('div', { class: 'eq-level' }, art(PP.juego.nivelArt(level.id), 'eq-level-art'),
        h('div', { class: 'eq-level-info' }, muted('Nivel del equipo'), heading(level.nombre),
          h('progress', { max: 100, value: level.pct, 'aria-label': 'Progreso del nivel del equipo' }),
          muted(fmt.num(points, 0) + ' puntos' + (level.siguiente ? ' · Siguiente nivel: ' + level.siguiente.nombre : ''))),
        h('div', { class: 'eq-count' }, h('strong', { class: 'num' }, members.length),
          members.length === 1 ? ' integrante' : ' integrantes'))),
      members.length ? h('div', { class: 'eq-grid' }, cards) : empty('Todavía no hay integrantes.'),
      ctx.role !== 'owner' && actions(button('Salir del equipo', async () => {
        if (!await confirm('¿Quieres salir de este equipo?', 'Salir')) return;
        await ctx.net.leave();
        ctx.refresh();
      }, 'danger', 'logout'))
    ];
  }

  async function copy(value, message) {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
    } else {
      const input = h('textarea', { class: 'eq-copy', value, readonly: true });
      const focused = document.activeElement;
      document.body.append(input);
      input.select();
      try {
        if (!document.execCommand('copy')) throw new Error('No se pudo copiar.');
      } finally {
        input.remove();
        focused?.focus();
      }
    }
    PP.toast(message);
  }

  function invites(ctx, codes) {
    const join = joinCard(ctx.net);
    const legend = card(heading('Roles'), h('ul', { class: 'eq-roles' },
      Object.values(roles).map(([name, description]) => h('li', null, h('strong', null, name), ' · ', description))));
    if (!ctx.net.can('invitar')) return [empty('Tu rol no permite invitar a otras personas.'), join, legend];

    const active = codes.filter(item => !item.revoked && item.uses < item.max_uses &&
      new Date(item.expires_at).getTime() > Date.now());
    const code = active.find(item => item.code === ctx.lastCode)?.code || active[0]?.code;
    const message = code && 'Únete a ' + ctx.company.name + ' en Panorama con el código ' + code;
    const role = select(roleOptions(ctx.net.can('invitar_admin')), 'lector');
    const cargo = h('input', { maxlength: 60 });
    const days = select([['1', '1 día'], ['7', '7 días'], ['30', '30 días']], '7');
    const uses = h('input', { type: 'number', min: 1, max: 100, value: 10, required: true });

    return [
      code && card(h('div', { class: 'eq-feature' }, heading('Código de invitación'),
        h('strong', { class: 'eq-code' }, code),
        actions(button('Copiar código', () => copy(code, 'Código copiado.')),
          button('Copiar mensaje', () => copy(message, 'Mensaje copiado.')),
          typeof navigator.share === 'function' && button('Compartir', async () => {
            try { await navigator.share({ text: message }); }
            catch (err) { if (err.name !== 'AbortError') throw err; }
          }, 'primary')))),
      join,
      card(heading('Crear código'), submit(form(label('Rol', role), label('Cargo (opcional)', cargo),
        label('Vence en', days), label('Usos máx.', uses), submitButton('Crear código')), async () => {
        const created = await ctx.net.createInvite({
          role: role.value, cargo: cargo.value.trim() || null, days: Number(days.value), maxUses: Number(uses.value)
        });
        ctx.setCode(created);
        ctx.refresh();
      })),
      active.length ? card(heading('Códigos activos'), h('ul', { class: 'eq-list' }, active.map(item =>
        h('li', { class: 'eq-list-row' }, h('div', null, h('strong', { class: 'eq-code-small' }, item.code),
          muted(roles[item.role]?.[0] + ' · ' + item.uses + '/' + item.max_uses + ' usos · Vence ' + date(item.expires_at))),
          button('Revocar', async () => {
            if (!await confirm('¿Revocar el código ' + item.code + '?', 'Revocar')) return;
            await ctx.net.revokeInvite(item.code);
            ctx.refresh();
          }, 'danger'))))) : empty('No hay códigos activos.'),
      legend
    ];
  }

  function taskBoard(ctx, members, tasks) {
    const canCreate = ctx.net.can('crear_tarea');
    const memberById = new Map(members.map(member => [member.user_id, member]));
    const create = canCreate && button('Crear tarea', () => {
      const title = h('input', { required: true, maxlength: 140 });
      const detail = h('textarea', { maxlength: 1000, rows: 3 });
      const assignee = select([['', 'Sin asignar'], ...members.map(member => [member.user_id, memberName(member)])], '');
      const due = h('input', { type: 'date' });
      editDialog('Crear tarea', [label('Título', title), label('Detalle', detail), label('Responsable', assignee),
        label('Fecha límite', due)], 'Crear tarea', async () => {
        if (!title.value.trim()) throw new Error('Escribe el título de la tarea.');
        await ctx.net.createTask({
          title: title.value.trim(), detail: detail.value.trim() || null,
          assignee: assignee.value || null, due: due.value || null
        });
        ctx.refresh();
      });
    }, 'primary', 'plus');

    const columns = statuses.map(([status, title], index) => {
      const column = tasks.filter(task => task.status === status);
      return h('section', { class: 'eq-column' },
        h('div', { class: 'eq-column-head' }, heading(title), h('span', { class: 'eq-chip num' }, column.length)),
        column.map(task => {
          const member = memberById.get(task.assignee);
          const overdue = task.due && task.due < PP.today() && status !== 'hecha';
          const move = (offset, arrow) => {
            const target = statuses[index + offset];
            if (!target) return null;
            const control = button(arrow, async event => {
              const row = event.currentTarget.closest('.eq-task');
              const controls = [...row.querySelectorAll('button')];
              controls.forEach(item => { item.disabled = true; });
              try {
                await ctx.net.updateTask(task.id, { status: target[0] });
                if (target[0] === 'hecha') {
                  ctx.markDone(task.id);
                  PP.toast('+5 puntos');
                }
                ctx.refresh();
              } finally {
                controls.forEach(item => { item.disabled = false; });
              }
            }, 'soft');
            control.setAttribute('aria-label', 'Mover a ' + target[1]);
            return control;
          };
          return h('article', { class: 'eq-task' + (ctx.doneId === task.id ? ' eq-task-done' : '') },
            h('h4', null, task.title), task.detail && muted(task.detail),
            h('div', { class: 'eq-responsible' }, member && avatar(member, true),
              member ? memberName(member) : task.assignee ? 'Integrante' : 'Sin asignar'),
            task.due && h('time', { datetime: task.due, class: overdue ? 'eq-overdue' : 'eq-muted' },
              (overdue ? 'Vencida · ' : 'Fecha límite · ') + date(task.due)),
            (canCreate || task.assignee === ctx.userId) && actions(move(-1, '‹'), move(1, '›')));
        }), !column.length && muted('Sin tareas'));
    });
    return [create && actions(create), h('div', { class: 'eq-board' }, columns),
      !tasks.length && empty('Todavía no hay tareas.')];
  }

  function captureReport(generate) {
    let captured;
    const exp = PP.exp;
    const download = exp.download;
    const createObjectURL = URL.createObjectURL;
    const blobs = new Map();
    exp.download = (name, blob) => { captured = { name, blob }; };

    // Los exportadores actuales llaman a download dentro de su propio cierre.
    // Captura el Blob y cancela el clic de ese enlace durante la llamada síncrona.
    URL.createObjectURL = function (blob) {
      const url = createObjectURL.call(this, blob);
      blobs.set(url, blob);
      return url;
    };
    const intercept = event => {
      const link = event.target;
      if (link instanceof HTMLAnchorElement && link.download && blobs.has(link.href)) {
        event.preventDefault();
        exp.download(link.download, blobs.get(link.href));
        link.remove();
      }
    };
    document.addEventListener('click', intercept, true);
    try { generate(); }
    finally {
      document.removeEventListener('click', intercept, true);
      URL.createObjectURL = createObjectURL;
      exp.download = download;
    }
    if (!captured) throw new Error('No se pudo generar el archivo.');
    return captured;
  }

  function fileType(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    if (/^xlsx?$/.test(ext)) return ['sheet', 'Excel'];
    if (ext === 'pdf') return ['notebook', 'PDF'];
    if (/^docx?$/.test(ext)) return ['file', 'Word'];
    if (file.mime?.startsWith('image/') || /^(png|jpe?g|webp|gif|svg|avif|bmp|heic)$/.test(ext)) return ['eye', 'Imagen'];
    return ['file', 'Archivo'];
  }

  function fileSize(size) {
    if (size >= 1024 * 1024) return fmt.num(size / (1024 * 1024), 1) + ' MB';
    if (size >= 1024) return fmt.num(size / 1024, 1) + ' KB';
    return fmt.num(size, 0) + ' B';
  }

  function library(ctx, files, profiles) {
    let uploading = false;
    async function upload(getFile, kind) {
      if (uploading) return;
      uploading = true;
      try {
        const { blob, name } = getFile();
        if (blob.size > maxBytes) throw new Error('El archivo supera el máximo de 20 MB.');
        await ctx.net.upload(blob, { companyLibrary: true, name, kind });
        PP.toast('Archivo subido.');
        ctx.refresh();
      } finally { uploading = false; }
    }

    const input = h('input', { type: 'file', onchange: async event => {
      const control = event.currentTarget;
      const file = control.files[0];
      if (!file) return;
      control.disabled = true;
      try { await upload(() => ({ blob: file, name: file.name }), 'archivo'); }
      catch (err) { error(err); }
      finally { control.value = ''; control.disabled = false; }
    } });
    return [
      ctx.net.can('subir_biblioteca') && card(heading('Subir a la biblioteca'), label('Archivo (máx. 20 MB)', input),
        actions(button('Subir informe de Panorama (Word)', () => upload(() => captureReport(PP.reports.wordReport), 'informe'), 'soft', 'file'),
          button('Subir Excel de Panorama', () => upload(() => captureReport(PP.reports.excelAll), 'excel'), 'soft', 'sheet'))),
      files.length ? card(heading('Biblioteca de la empresa'), h('ul', { class: 'eq-list' }, files.map(file => {
        const [icon, type] = fileType(file);
        const uploader = profiles.get(file.uploaded_by)?.name || 'Integrante';
        const canDelete = file.uploaded_by === ctx.userId || ['owner', 'admin'].includes(ctx.role);
        return h('li', { class: 'eq-list-row' },
          h('div', { class: 'eq-file' }, h('span', { class: 'eq-file-icon' }, PP.icon(icon)),
            h('div', null, h('strong', null, file.name),
              muted([type, fileSize(file.size), uploader, file.created_at && date(file.created_at)].filter(Boolean).join(' · ')))),
          actions(button('Abrir', async () => {
            const tab = window.open('about:blank', '_blank');
            if (tab) tab.opener = null;
            try {
              const url = await ctx.net.fileUrl(file.path);
              if (tab) tab.location.replace(url);
              else window.location.assign(url);
            } catch (err) { tab?.close(); throw err; }
          }, 'soft', 'link'), canDelete && button('Borrar', async () => {
            if (!await confirm('¿Borrar ' + file.name + ' de la biblioteca?', 'Borrar')) return;
            await ctx.net.deleteFile(file.id);
            ctx.refresh();
          }, 'danger', 'trash')));
      }))) : empty('Todavía no hay archivos en la biblioteca.')
    ];
  }

  function render(el) {
    PP.reports?.prefetch?.(); // tareas y equipo listos por si se sube el Excel
    const root = h('div', { class: 'eq-root' });
    const nav = h('div', { class: 'eq-tabs', role: 'group', 'aria-label': 'Secciones de Equipo' });
    const panel = h('div', { class: 'eq-panel' });
    root.append(nav, panel);
    el.append(root);

    let tab = 0, version = 0, lastCode, doneId;
    const net = PP.net;
    const buttons = tabs.map((title, index) => h('button', {
      type: 'button', onclick: () => { if (tab !== index) { tab = index; refresh(); } }
    }, title));
    nav.append(...buttons);

    async function refresh() {
      const ticket = ++version;
      const currentTab = tab;
      const company = PP.co();
      const user = PP.state.user;
      const current = () => ticket === version && root.parentNode === el;
      const display = (...content) => {
        if (current()) PP.clear(panel).append(...content.flat().filter(Boolean));
      };
      buttons.forEach((control, index) => control.setAttribute('aria-pressed', String(index === tab)));
      if (!PP.cloud?.enabled() || !user?.cloud) {
        display(empty('Conecta tu cuenta en la nube para usar la red', btn('Ir a Ajustes', () => {
          location.hash = '#/ajustes';
        }, 'primary', 'settings')));
        return;
      }
      if (!net) {
        display(empty('El servicio de equipo no está disponible.'));
        return;
      }

      const canJoin = currentTab === 1 || !uuid.test(company?.id || '');
      display(h('p', { class: 'eq-muted', role: 'status' }, 'Cargando…'), canJoin && joinCard(net));
      try {
        const role = uuid.test(company?.id || '') ? await net.myRole(company.id) : null;
        if (!current()) return;
        if (!role) {
          display(empty('Únete a una empresa en la nube para usar tu equipo.'), joinCard(net));
          return;
        }
        const ctx = {
          net, role, company, userId: user.id, refresh, lastCode, doneId,
          setCode: code => { lastCode = code; },
          markDone: id => { doneId = id; }
        };
        if (currentTab === 0) display(people(ctx, await net.members(company.id)));
        if (currentTab === 1) display(invites(ctx, net.can('invitar') ? await net.invites() : []));
        if (currentTab === 2) {
          const [members, tasks] = await Promise.all([net.members(company.id), net.tasks()]);
          display(taskBoard(ctx, members, tasks));
          if (current() && ctx.doneId === doneId) doneId = null;
        }
        if (currentTab === 3) {
          const files = await net.library();
          const ids = [...new Set(files.map(file => file.uploaded_by).filter(Boolean))];
          const profiles = ids.length ? await net.profiles(ids) : new Map();
          display(library(ctx, files, profiles));
        }
      } catch (err) {
        display(empty(err?.message || 'No se pudo cargar esta sección.', btn('Reintentar', refresh, 'soft', 'refresh')),
          canJoin && joinCard(net));
      }
    }

    refresh();
  }

  PP.register({ id: 'equipo', always: true, title: 'Equipo', icon: 'users', group: 'red', order: 1, desc: 'Tu gente, roles y tareas', render });

  // «Unirme con código» vive en la pantalla de inicio (PP.onboarding.start).
})();
