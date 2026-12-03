/* Panorama · mi perfil: foto desde la galería o archivos, o un avatar tierno de su sector (js/avatares.js).
   El avatar se guarda como { tipo: 'foto', src } o { tipo: 'sticker', id } en el usuario y, con cuenta en línea, en profiles.avatar. */
(function () {
  'use strict';
  const { h, icon } = PP;
  const FOTO = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  let clipN = 0;

  /* Recorta al centro en cuadrado y la reduce a 256 px: una foto del celular queda en ~25 KB. */
  function readPhoto(file, size = 256) {
    return new Promise((res, rej) => {
      if (!file || !/^image\//.test(file.type)) return rej(new Error('Elige una imagen (JPG, PNG o WEBP).'));
      if (file.size > 15 * 1024 * 1024) return rej(new Error('La imagen supera 15 MB.'));
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const side = Math.min(img.width, img.height), cv = document.createElement('canvas');
        cv.width = cv.height = size;
        cv.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
        URL.revokeObjectURL(url);
        res(cv.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('No pudimos leer esa imagen.')); };
      img.src = url;
    });
  }

  /** SVG (texto) del avatar nuevo, o null si no es de este tipo. */
  function art(avatar, size = 48) {
    if (!avatar || typeof avatar !== 'object') return null;
    if (avatar.tipo === 'foto' && FOTO.test(avatar.src || '')) {
      const id = 'pf-clip-' + (++clipN);
      return `<svg viewBox="0 0 120 120" width="${size}" height="${size}" aria-hidden="true"><clipPath id="${id}"><circle cx="60" cy="60" r="60"/></clipPath><image href="${avatar.src}" width="120" height="120" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/></svg>`;
    }
    if (avatar.tipo === 'sticker') {
      const a = PP.avatarById?.(avatar.id);
      return a ? a.svg.replace('<svg ', `<svg width="${size}" height="${size}" aria-hidden="true" `) : null;
    }
    return null;
  }

  /** Nodo con el avatar de la persona (foto, sticker o iniciales). */
  function el(user, size = 42) {
    const html = art(user?.avatar, size);
    return html ? h('span', { class: 'pf-art', 'aria-hidden': 'true', html }) : h('span', { 'aria-hidden': 'true' }, PP.initials(user?.name || ''));
  }

  /* Con cuenta en línea, trae el avatar guardado en la nube si en este equipo no hay uno. */
  async function sync() {
    const u = PP.state.user;
    if (!u?.cloud || !PP.cloud?.enabled() || !PP.net?.me) return;
    try {
      const row = await PP.net.me();
      if (row?.avatar && JSON.stringify(row.avatar) !== JSON.stringify(u.avatar || null) && art(row.avatar)) {
        u.avatar = row.avatar; PP.auth.saveUser(u); PP.boot();
      }
    } catch { /* sin conexión: se queda el de este equipo */ }
  }

  function open() {
    const u = PP.state.user; if (!u) return;
    let sel = u.avatar && art(u.avatar) ? u.avatar : null;
    const mySector = PP.co()?.sector;
    const preview = h('div', { class: 'pf-preview' });
    const err = h('p', { class: 'small', style: { color: 'var(--bad)', minHeight: '18px' }, role: 'alert' });
    const name = h('input', { class: 'input', value: u.name || '', maxlength: 60, 'aria-label': 'Tu nombre' });
    const grid = h('div', { class: 'pf-groups' });
    const drawPreview = () => preview.replaceChildren(el({ name: name.value, avatar: sel }, 112),
      sel ? h('button', { class: 'linkbtn', type: 'button', onclick: () => { sel = null; drawPreview(); drawGrid(); } }, 'Quitar imagen') : h('small', { class: 'muted' }, 'Sin imagen: se ven tus iniciales'));
    name.addEventListener('input', drawPreview);
    const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async e => {
      try { sel = { tipo: 'foto', src: await readPhoto(e.target.files[0]) }; err.textContent = ''; drawPreview(); drawGrid(); }
      catch (ex) { err.textContent = ex.message; }
      e.target.value = '';
    } });
    const sectors = [...(PP.SECTORS || [])].sort((a, b) => (b[0] === mySector) - (a[0] === mySector));
    function drawGrid() {
      grid.replaceChildren(...sectors.map(([id, title]) => {
        const list = (PP.AVATARES || []).filter(a => a.sector === id);
        if (!list.length) return null;
        return h('div', { class: 'pf-group' }, h('strong', null, title, id === mySector ? h('span', { class: 'badge info', style: { marginLeft: '8px' } }, 'Tu sector') : null),
          h('div', { class: 'pf-stickers' }, list.map(a => h('button', {
            type: 'button', class: 'pf-sticker', title: a.nombre, 'aria-label': 'Avatar ' + a.nombre,
            'aria-pressed': String(sel?.tipo === 'sticker' && sel.id === a.id),
            onclick: () => { sel = { tipo: 'sticker', id: a.id }; drawPreview(); drawGrid(); }
          }, h('span', { class: 'pf-art', html: art({ tipo: 'sticker', id: a.id }, 64) }), h('small', null, a.nombre)))));
      }).filter(Boolean));
    }
    drawPreview(); drawGrid();
    PP.modal({ title: 'Editar mi perfil', wide: true, body: h('div', { class: 'stack' },
      h('div', { class: 'pf-top' }, preview,
        h('div', { class: 'stack-sm', style: { flex: 1 } },
          h('label', { class: 'field' }, h('span', null, 'Tu nombre'), name),
          h('div', { class: 'row' }, PP.btn('Subir foto de mi galería o archivos', () => file.click(), 'soft', 'upload'), file), err)),
      h('div', null, h('h3', { style: { fontSize: '16px', margin: '0 0 4px' } }, 'O elige un avatar'), h('p', { class: 'small muted', style: { margin: 0 } }, 'Personajes tiernos inspirados en cada sector.')),
      grid),
    actions: [{ label: 'Cancelar', kind: 'ghost' }, { label: 'Guardar', kind: 'primary', onClick: () => {
      const n = name.value.trim(); if (!n) { err.textContent = 'Escribe tu nombre.'; return false; }
      u.name = n; u.avatar = sel; PP.auth.saveUser(u);
      if (u.cloud && PP.cloud?.enabled() && PP.net?.updateMe) PP.net.updateMe({ name: n, avatar: sel }).catch(() => PP.toast('Se guardó en este equipo. No pudimos subirlo a la nube.', 'bad'));
      PP.toast('Perfil actualizado'); PP.boot();
    } }] });
  }

  PP.perfil = { open, art, el, sync, readPhoto };
})();
