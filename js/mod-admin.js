(function () {
  'use strict';
  const { h, btn, icon } = PP;
  const statsLabels = {
    personas: 'Personas', empresas: 'Empresas', empresas_en_red: 'Empresas en la red',
    conexiones: 'Conexiones', publicaciones_7d: 'Publicaciones en 7 días',
    mensajes_7d: 'Mensajes en 7 días', reportes_abiertos: 'Reportes abiertos'
  };
  const targets = { post: 'Publicación', comentario: 'Comentario', mensaje: 'Mensaje', empresa: 'Empresa', persona: 'Persona' };
  const dateFormat = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' });

  PP.register({
    id: 'admin', title: 'Admin', icon: 'shield', group: 'red', order: 9, desc: 'Moderación de la plataforma',
    async render(el) {
      const panel = h('section', { class: 'ad-panel' });
      const restricted = 'Solo para administradores de la plataforma';
      el.append(h('h1', { class: 'ad-title' }, 'Moderación de la plataforma'), panel);
      if (!PP.cloud?.enabled() || !PP.state.user?.cloud) {
        panel.append(h('div', { class: 'ad-empty' },
          h('div', { class: 'ad-art', 'aria-hidden': 'true', html: window.PPScene?.character('asesor', 'tranquilo') }),
          h('strong', null, restricted), h('p', null, 'Conecta tu cuenta en la nube para usar la red'),
          h('a', { class: 'btn primary', href: '#/ajustes' }, 'Ir a Ajustes')));
        return;
      }
      panel.append(h('p', { role: 'status' }, 'Cargando moderación…'));
      const hiddenPosts = new Set();
      try {
        const admin = await PP.net.isPlatformAdmin();
        if (!el.isConnected) return;
        if (!admin) {
          panel.replaceChildren(h('div', { class: 'ad-empty' }, icon('shield'), h('p', null, restricted)));
          return;
        }
        const [stats, reports] = await Promise.all([PP.net.adminStats(), PP.net.reports()]);
        if (!el.isConnected) return;
        const open = reports.filter(report => report.status === 'abierto');
        const openCount = h('strong', { class: 'ad-value num' }, PP.fmt.num(stats.reportes_abiertos));
        const cards = h('div', { class: 'ad-stats' }, Object.entries(statsLabels).map(([key, label]) =>
          h('div', { class: 'ad-stat' }, h('span', null, label),
            key === 'reportes_abiertos' ? openCount : h('strong', { class: 'ad-value num' }, PP.fmt.num(stats[key])))));
        const list = h('div', { class: 'ad-list' });
        function drawReports() {
          list.replaceChildren(...(open.length ? open.map(reportCard) : [
            h('p', { class: 'ad-empty' }, 'No hay reportes abiertos.')
          ]));
        }
        function reportCard(report) {
          const actions = h('div', { class: 'ad-actions' });
          const card = h('article', { class: 'ad-report' },
            h('div', { class: 'ad-report-head' }, h('h3', null, targets[report.target_kind] || report.target_kind),
              h('time', { datetime: report.created_at }, dateFormat.format(new Date(report.created_at)))),
            h('div', { class: 'ad-target' }, report.target_id), h('p', null, report.reason), actions);
          async function act(work, message) {
            const controls = [...actions.querySelectorAll('button')];
            controls.forEach(button => { button.disabled = true; });
            try {
              await work();
              PP.toast(message);
            } catch (error) {
              PP.toast(error.message, 'bad');
            } finally {
              controls.forEach(button => { button.disabled = false; });
            }
          }
          async function resolve(status) {
            await PP.net.resolveReport(report.id, status);
            open.splice(open.indexOf(report), 1);
            stats.reportes_abiertos = Math.max(0, stats.reportes_abiertos - 1);
            openCount.textContent = PP.fmt.num(stats.reportes_abiertos);
            card.remove();
            if (!open.length) drawReports();
          }
          if (report.target_kind === 'post') {
            const hide = btn('Ocultar publicación', () => act(async () => {
              await PP.net.hidePost(report.target_id, true);
              hiddenPosts.add(report.target_id);
              for (const control of list.querySelectorAll('[data-post]')) {
                if (control.dataset.post === report.target_id) {
                  control.replaceWith(h('span', { class: 'ad-hidden' }, 'Publicación oculta'));
                }
              }
            }, 'Publicación oculta'), 'soft', 'eye');
            hide.dataset.post = report.target_id;
            actions.append(hiddenPosts.has(report.target_id) ? h('span', { class: 'ad-hidden' }, 'Publicación oculta') : hide);
          }
          actions.append(
            btn('Resolver', () => act(() => resolve('resuelto'), 'Reporte resuelto'), 'primary', 'check'),
            btn('Descartar', () => act(() => resolve('descartado'), 'Reporte descartado'), 'ghost', 'x'));
          return card;
        }
        drawReports();
        panel.replaceChildren(cards, h('h2', { class: 'ad-heading' }, 'Reportes abiertos'), list);
      } catch (error) {
        if (el.isConnected) panel.replaceChildren(h('p', { role: 'status' }, error.message), btn('Reintentar', () => PP.render(), 'ghost'));
      }
    }
  });
})();
