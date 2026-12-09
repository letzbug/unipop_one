/* Tous les cours — Excel-like table (column order of the existing workbook) and weekly board view. */
(function (root) {
  'use strict';
  const T = root.Trula, C = root.TrulaCore, UP = root.UniPop, util = UP.util, ui = T.ui, I = ui.I, esc = ui.esc;
  const S = T.state;

  const minutes = (m) => (m ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : '');
  const sched = (c) => {
    if (!c.slots || !c.slots.length) return c.schedule_text || '';
    return c.slots.map((s) => `${C.dates.dayNameFr(s.weekday).replace(/^./, (x) => x.toUpperCase())} ${s.time || ''}${s.time && s.minutes ? ' – ' + C.dates.addMinutes(s.time, s.minutes) : ''}`).join(' + ');
  };
  const ENR_ORDER = { overbooked: 5, full: 4, medium: 3, low: 2, capacity_unknown: 1, unavailable: 0 };
  const CAT = { ACP: 'Activité physique et bien-être', ART: 'Arts et artisanat', TIC: 'Technologies de l’information', LAN: 'Langues', SCM: 'Sciences naturelles et mathématiques', SCH: 'Sciences humaines et sociales', CIN: 'Accès à la nationalité' };
  T.CATEGORY = CAT;

  function columns() {
    const loc = (v) => ui.locationCell(v);
    return [
      { key: 'rappel', label: 'Rappel', width: 104, sort: (v) => (v.reminderStatus ? C.reminders.STATUS[v.reminderStatus].order : 9), text: (v) => (v.reminderStatus ? C.reminders.STATUS[v.reminderStatus].label : ''), html: (v) => ui.reminderChip(v.reminderStatus), filter: 'text' },
      { key: 'code', label: 'Code du cours', width: 118, sort: (v) => v.course.code, text: (v) => v.course.code || '', html: (v) => `<button type="button" class="row-link">${esc(v.course.code || v.course.id)}</button>`, filter: 'text' },
      { key: 'title', label: 'Intitulé', width: 300, sort: (v) => v.course.title, text: (v) => v.course.title || '', html: (v) => (v.course.title ? esc(v.course.title) : '<span class="na">Non disponible</span>') + (v.course.organizer === 'unipop-nordstad' ? ' <span class="tag">Nordstad</span>' : ''), filter: 'text' },
      { key: 'trainer', label: 'Formateur(s)', width: 170, sort: (v) => v.course.trainer_names, text: (v) => v.course.trainer_names || '', html: (v) => (v.course.trainer_names ? esc(v.course.trainer_names) : '<span class="na">Non disponible</span>'), filter: 'text' },
      { key: 'schedule', label: 'Jour et heure', width: 150, sort: (v) => sched(v.course), text: (v) => sched(v.course), html: (v) => esc(sched(v.course)), filter: 'text' },
      { key: 'duration', label: 'Durée séance', width: 90, sort: (v) => v.course.session_minutes, html: (v) => esc(minutes(v.course.session_minutes)), align: 'right' },
      { key: 'lessons', label: 'Durée totale', width: 90, sort: (v) => v.course.duration_lessons, html: (v) => (v.course.duration_lessons != null ? `${v.course.duration_lessons} leç.` : ''), align: 'right' },
      { key: 'start', label: 'Date de début', width: 104, sort: (v) => v.course.start_date, text: (v) => ui.fmt(v.course.start_date), html: (v) => esc(ui.fmt(v.course.start_date)), filter: 'text' },
      { key: 'end', label: 'Date de fin', width: 104, sort: (v) => v.course.end_date, text: (v) => ui.fmt(v.course.end_date), html: (v) => esc(ui.fmt(v.course.end_date)) },
      { key: 'capacity', label: 'Nb places', width: 80, sort: (v) => v.course.capacity, html: (v) => (v.course.capacity == null ? '<span class="na">N. d.</span>' : String(v.course.capacity)), align: 'right' },
      { key: 'enrolled', label: 'Nb inscriptions', width: 132, sort: (v) => ENR_ORDER[v.enrollment.level] * 1000 + (v.course.enrolled || 0), text: (v) => v.enrollment.label, html: (v) => ui.enrollChip(v.enrollment), filter: 'text' },
      { key: 'pre', label: 'Nb préinscriptions', width: 120, html: (v) => (v.course.future && v.course.future.preEnrollments && v.course.future.preEnrollments.state === 'value' ? String(v.course.future.preEnrollments.value) : '<span class="na">Non disponible</span>') },
      { key: 'rens', label: 'Rens. compl.', width: 92, sort: (v) => (v.course.renseignements ? 1 : 0), html: (v) => (v.course.renseignements ? `Oui${v.amounts.length ? ` <span title="Montant mentionné">${I('warning', 'i-inline')}</span>` : ''}` : '<span class="muted">—</span>') },
      { key: 'building', label: 'Bâtiment', width: 180, sort: (v) => (v.location.buildingRecord ? v.location.buildingRecord.display_name : v.course.loc_name), text: (v) => (v.location.buildingRecord ? v.location.buildingRecord.display_name : v.course.loc_name) || '', html: (v) => loc(v).building, filter: 'text' },
      { key: 'room', label: 'Salle', width: 140, sort: (v) => (v.location.roomRecord ? v.location.roomRecord.display_name : v.course.room_source), text: (v) => (v.location.roomRecord ? v.location.roomRecord.display_name : v.course.room_source) || '', html: (v) => loc(v).room, filter: 'text' },
      { key: 'cert', label: 'Certificats', width: 170, sort: (v) => C.workflows.CERT_STAGES[v.certificate.stage].step, text: (v) => C.workflows.CERT_STAGES[v.certificate.stage].label, html: (v) => ui.certChip(v.certificate) },
      { key: 'status', label: 'Statut', width: 110, sort: (v) => (v.course.source_status === 'missing' ? 'zz' : v.timing), text: (v) => (v.course.source_status === 'missing' ? 'Absent de la source' : C.workspace.TIMING_LABEL[v.timing]), html: (v) => (v.course.source_status === 'missing' ? ui.chip('red', 'Absent de la source') : `<span class="muted">${esc(C.workspace.TIMING_LABEL[v.timing])}</span>`), filter: 'text' },
      { key: 'changes', label: 'Modifications', width: 108, sort: (v) => v.unackedChanges.length, html: (v) => (v.unackedChanges.length ? ui.chip('blue', `${v.unackedChanges.length} non lue${v.unackedChanges.length > 1 ? 's' : ''}`) : ''), align: 'center' },
      { key: 'ratt', label: 'Rattrapages', width: 100, sort: (v) => v.rattrapages.filter(C.workflows.isOutstanding).length, html: (v) => { const n = v.rattrapages.filter(C.workflows.isOutstanding).length; return n ? ui.chip('violet', `${n} en cours`) : ''; }, align: 'center' },
      { key: 'suivi', label: 'Suivi', width: 112, group: 'ops', sort: (v) => v.ops.suivi || '', text: (v) => (v.ops.suivi ? C.workspace.SUIVI[v.ops.suivi] : ''), html: (v) => ui.suiviChip(v.ops.suivi) || '<span class="muted">—</span>', filter: 'text' },
      { key: 'resp', label: 'Responsable', width: 130, group: 'ops', sort: (v) => T.userName(v.ops.responsable_id), text: (v) => T.userName(v.ops.responsable_id), html: (v) => (v.ops.responsable_id ? esc(T.userName(v.ops.responsable_id)) : '<span class="muted">—</span>'), filter: 'text' },
      { key: 'remarks', label: 'Remarques', width: 260, group: 'ops', sort: (v) => v.ops.remarks || '', text: (v) => v.ops.remarks || '', html: (v) => (v.ops.remarks ? `<span title="${esc(v.ops.remarks)}">${esc(v.ops.remarks)}</span>` : '<span class="muted">—</span>'), filter: 'text' },
      { key: 'category', label: 'Catégorie', width: 150, sort: (v) => v.course.category, text: (v) => CAT[v.course.category] || v.course.category || '', html: (v) => esc(CAT[v.course.category] || v.course.category || ''), filter: 'text' },
      { key: 'organizer', label: 'Organisation', width: 120, sort: (v) => v.course.organizer, html: (v) => (v.course.organizer === 'unipop-nordstad' ? 'UniPop Nordstad' : 'UniPop') },
      { key: 'year', label: 'Année scolaire', width: 100, sort: (v) => v.course.academic_year, html: (v) => esc(v.course.academic_year || '') },
      { key: 'language', label: 'Langue', width: 70, sort: (v) => v.course.language, html: (v) => esc(v.course.language || '') },
    ];
  }
  const DEFAULT_HIDDEN = ['duration', 'lessons', 'pre', 'category', 'organizer', 'year', 'language'];

  const PERIOD = [['actifs', 'À venir et en cours'], ['a_venir', 'À venir'], ['en_cours', 'En cours'], ['termine', 'Terminés'], ['soon', '14 prochains jours'], ['upcoming', 'À venir (tous)'], ['tous', 'Toutes les périodes']];
  function applyFilters(views, f) {
    return views.filter((v) => {
      const c = v.course;
      if (f.period === 'actifs' && v.timing === 'termine') return false;
      if (f.period === 'a_venir' && v.timing !== 'a_venir') return false;
      if (f.period === 'upcoming' && v.timing !== 'a_venir') return false;
      if (f.period === 'en_cours' && v.timing !== 'en_cours') return false;
      if (f.period === 'termine' && v.timing !== 'termine') return false;
      if (f.period === 'soon') { const d = C.dates.diffDays(S.today, c.start_date); if (!((d >= 0 && d <= 14) || v.timing === 'en_cours')) return false; }
      if (f.from && c.end_date < f.from) return false;
      if (f.to && c.start_date > f.to) return false;
      if (f.year && c.academic_year !== f.year) return false;
      if (f.building && (v.location.building.id || 'none') !== f.building) return false;
      if (f.trainer && !(c.trainers || []).some((t) => `${t.first} ${t.last}`.trim() === f.trainer)) return false;
      if (f.category && c.category !== f.category) return false;
      if (f.enrollment === 'full' && !['full', 'overbooked'].includes(v.enrollment.level)) return false;
      if (f.enrollment && f.enrollment !== 'full' && v.enrollment.level !== f.enrollment) return false;
      if (f.status === 'missing' && c.source_status !== 'missing') return false;
      if (f.status && f.status !== 'missing' && (f.status.startsWith('rem:') ? v.reminderStatus !== f.status.slice(4) : v.ops.suivi !== f.status)) return false;
      if (f.location === 'incomplete' && v.location.building.status === 'matched' && v.location.room.status === 'matched') return false;
      if (f.organizer && c.organizer !== f.organizer) return false;
      return true;
    });
  }

  function filterBar(f) {
    const years = [...new Set(S.ws.views.map((v) => v.course.academic_year).filter(Boolean))].sort();
    const trainers = [...new Set(S.ws.views.flatMap((v) => (v.course.trainers || []).map((t) => `${t.first} ${t.last}`.trim())))].sort((a, b) => a.localeCompare(b, 'fr'));
    const cats = [...new Set(S.ws.views.map((v) => v.course.category).filter(Boolean))].sort();
    return `<div class="toolbar" id="filters">
      <select data-f="period" aria-label="Période">${ui.options(PERIOD, f.period)}</select>
      <input type="date" data-f="from" value="${esc(f.from || '')}" aria-label="Du" title="Du">
      <input type="date" data-f="to" value="${esc(f.to || '')}" aria-label="Au" title="Au">
      <select data-f="year" aria-label="Année scolaire">${ui.options(years.map((y) => [y, y]), f.year, 'Toutes les années')}</select>
      <select data-f="building" aria-label="Bâtiment">${ui.options([...S.data.buildings.map((b) => [b.id, b.display_name]), ['none', 'Non associé']], f.building, 'Tous les bâtiments')}</select>
      <select data-f="trainer" aria-label="Formateur">${ui.options(trainers.map((t) => [t, t]), f.trainer, 'Tous les formateurs')}</select>
      <select data-f="status" aria-label="Statut">${ui.options([...Object.entries(C.reminders.STATUS).map(([k, s]) => ['rem:' + k, 'Rappel : ' + s.label]), ...Object.entries(C.workspace.SUIVI).map(([k, l]) => [k, 'Suivi : ' + l]), ['missing', 'Absent de la source']], f.status, 'Tous les statuts')}</select>
      <select data-f="category" aria-label="Catégorie">${ui.options(cats.map((c) => [c, CAT[c] || c]), f.category, 'Toutes les catégories')}</select>
      <select data-f="enrollment" aria-label="Inscriptions">${ui.options([['low', 'Inscriptions faibles'], ['medium', 'En remplissage'], ['full', 'Complets'], ['overbooked', 'Surréservés'], ['unavailable', 'Non disponible']], f.enrollment, 'Toutes les inscriptions')}</select>
      <select data-f="organizer" aria-label="Organisation">${ui.options([['unipop', 'UniPop'], ['unipop-nordstad', 'UniPop Nordstad']], f.organizer, 'UniPop et Nordstad')}</select>
      ${f.location ? `<span class="chip yellow">Lieu incomplet <button class="btn quiet small icon" data-clear="location" aria-label="Retirer le filtre lieu" style="height:18px;width:18px">${I('close', 'i-tiny')}</button></span>` : ''}
      <button class="btn quiet small" type="button" data-reset>Effacer les filtres</button>
    </div>`;
  }

  T.views.cours = {
    title: 'Tous les cours',
    render(el, params) {
      const saved = T.pref('courses.filters', {});
      const f = Object.assign({ period: 'actifs' }, saved, params.enrollment || params.location || params.period ? { enrollment: params.enrollment || '', location: params.location || '', period: params.period || 'actifs' } : {});
      const mode = T.pref('courses.view', 'table');
      const density = T.pref('courses.density', 'compact');
      el.innerHTML = `
        <div class="page-head"><h1>Tous les cours</h1><span class="sub" id="count"></span>
          <div class="actions">
            <div class="btn-group" role="group" aria-label="Affichage">
              <button class="btn small" type="button" data-mode="table" aria-pressed="${mode === 'table'}">${I('table')}Vue tableau</button>
              <button class="btn small" type="button" data-mode="board" aria-pressed="${mode === 'board'}">${I('calendar')}Vue tableau de bord</button>
            </div>
            ${mode === 'table' ? `<button class="btn small" type="button" data-cols>${I('columns')}Colonnes</button>
            <button class="btn small" type="button" data-density title="Densité">${I('rows')}${density === 'compact' ? 'Compact' : 'Confortable'}</button>
            <button class="btn small icon" type="button" data-full title="Plein écran" aria-label="Plein écran">${I(document.body.classList.contains('fullscreen-grid') ? 'collapse' : 'expand')}</button>` : ''}
          </div></div>
        ${filterBar(f)}
        <div class="toolbar"><span class="legend"><span><i></i>Source officielle (lecture seule)</span><span><i class="ops"></i>Saisie TRULA — cliquer pour modifier${T.can('edit') ? '' : ' (lecture seule pour votre rôle)'}</span></span></div>
        <div id="listHost"></div>`;
      const rows = () => applyFilters(S.ws.views, f);
      const host = el.querySelector('#listHost');
      const count = (n) => { el.querySelector('#count').textContent = `${n} cours affiché${n === 1 ? '' : 's'} sur ${S.ws.views.length}`; };

      let grid = null;
      if (mode === 'table') {
        host.className = 'grid-host';
        const prefCols = T.pref('courses.columns', null);
        grid = ui.createGrid(host, {
          columns: columns(), rowId: (v) => v.course.id, sort: T.pref('courses.sort', { key: 'start', dir: 'asc' }), widths: T.pref('courses.widths', {}), hidden: prefCols ? prefCols.hidden : DEFAULT_HIDDEN, density,
          rowClass: (v) => [v.course.source_status === 'missing' ? 'missing' : '', ['annule', 'supprime'].includes(v.ops.suivi) ? 'cancelled' : ''].join(' '),
          onRow: (id) => T.openCourse(+id),
          onCell: (id, key, td) => { if (!T.can('edit')) return false; inlineEdit(+id, key, td); return true; },
          onChange: (what) => { if (what === 'sort') T.setPref('courses.sort', grid.sort); if (what === 'widths') T.setPref('courses.widths', grid.widths); count(grid.visibleRows().length); },
          onRendered: (n) => count(n),
        });
        grid.rows = rows(); grid.render();
        host.insertAdjacentHTML('beforeend', '');
      } else {
        renderBoard(host, rows());
        count(rows().length);
      }

      el.addEventListener('change', (e) => {
        const k = e.target.dataset.f; if (!k) return;
        f[k] = e.target.value; T.setPref('courses.filters', Object.assign({}, f, { location: '' }));
        if (grid) grid.setRows(rows()); else { renderBoard(host, rows()); count(rows().length); }
      });
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.mode) { T.setPref('courses.view', b.dataset.mode); T.refreshView(); }
        if (b.hasAttribute('data-reset')) { T.setPref('courses.filters', {}); T.navigate('cours'); }
        if (b.dataset.clear) { f[b.dataset.clear] = ''; T.navigate('cours', {}); }
        if (b.hasAttribute('data-density')) { T.setPref('courses.density', density === 'compact' ? 'comfortable' : 'compact'); T.refreshView(); }
        if (b.hasAttribute('data-full')) { document.body.classList.toggle('fullscreen-grid'); document.body.classList.toggle('nav-collapsed', document.body.classList.contains('fullscreen-grid') || !!T.pref('navCollapsed', false)); T.refreshView(); }
        if (b.hasAttribute('data-cols')) columnMenu(b, grid);
      });
    },
  };

  function columnMenu(btn, grid) {
    document.querySelectorAll('.col-menu').forEach((m) => m.remove());
    const m = document.createElement('div');
    m.className = 'col-menu';
    m.innerHTML = `<b style="font-size:12.5px;color:var(--navy)">Colonnes affichées</b>${grid.cols.map((c) => `<label class="check"><input type="checkbox" data-col="${c.key}" ${grid.hidden.has(c.key) ? '' : 'checked'}>${esc(c.label)}${c.group === 'ops' ? ' <span class="tag">TRULA</span>' : ''}</label>`).join('')}<button class="btn small quiet" type="button" data-default>Colonnes par défaut</button>`;
    const r = btn.getBoundingClientRect(), mainR = document.querySelector('.main').getBoundingClientRect();
    m.style.top = (r.bottom - mainR.top + document.querySelector('.main').scrollTop + 4) + 'px';
    m.style.left = Math.max(8, r.right - mainR.left - 230) + 'px';
    document.querySelector('.main').appendChild(m);
    m.addEventListener('change', (e) => {
      const k = e.target.dataset.col; if (!k) return;
      if (e.target.checked) grid.hidden.delete(k); else grid.hidden.add(k);
      T.setPref('courses.columns', { hidden: [...grid.hidden] }); grid.render();
    });
    m.addEventListener('click', (e) => { if (e.target.closest('[data-default]')) { T.setPref('courses.columns', null); m.remove(); T.refreshView(); } });
    setTimeout(() => document.addEventListener('click', function close(ev) { if (!m.contains(ev.target)) { m.remove(); document.removeEventListener('click', close); } }));
  }

  /** Inline editing of operational fields, with optimistic concurrency. */
  function inlineEdit(courseId, key, td) {
    if (!['suivi', 'resp', 'remarks'].includes(key)) return;
    document.querySelectorAll('.cell-edit').forEach((x) => x.remove());
    const v = T.course(courseId), ops = v.ops;
    const box = document.createElement('div');
    box.className = 'cell-edit';
    const staff = (S.data.profiles || []).filter((p) => p.active && p.role !== 'consultation');
    box.innerHTML = key === 'remarks'
      ? `<label class="field" style="margin:0"><span>Remarques — ${esc(v.course.code || '')}</span><textarea maxlength="4000">${esc(ops.remarks || '')}</textarea></label>`
      : key === 'suivi'
        ? `<label class="field" style="margin:0"><span>Suivi — ${esc(v.course.code || '')}</span><select>${ui.options(Object.entries(C.workspace.SUIVI), ops.suivi, 'Aucun')}</select></label>`
        : `<label class="field" style="margin:0"><span>Responsable — ${esc(v.course.code || '')}</span><select>${ui.options(staff.map((p) => [p.user_id, p.display_name]), ops.responsable_id, 'Personne')}</select></label>`;
    box.insertAdjacentHTML('beforeend', `<div class="row"><button class="btn small" type="button" data-cancel>Annuler</button><button class="btn small primary" type="button" data-save>Enregistrer</button></div>`);
    const main = document.querySelector('.main'), r = td.getBoundingClientRect(), mr = main.getBoundingClientRect();
    box.style.top = (r.bottom - mr.top + main.scrollTop + 2) + 'px';
    box.style.left = Math.min(r.left - mr.left + main.scrollLeft, mr.width - 320) + 'px';
    main.appendChild(box);
    const input = box.querySelector('textarea,select'); input.focus();
    const close = () => box.remove();
    const save = async () => {
      const val = input.value;
      const patch = key === 'remarks' ? { remarks: val } : key === 'suivi' ? { suivi: val || null } : { responsable_id: val || null };
      close();
      await T.act('ops', 'Enregistré.', (b) => b.saveOps(courseId, ops.version || 0, patch));
    };
    box.addEventListener('click', (e) => { if (e.target.closest('[data-cancel]')) close(); if (e.target.closest('[data-save]')) save(); });
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); td.parentElement.focus(); } if (e.key === 'Enter' && (e.ctrlKey || input.tagName === 'SELECT')) { e.preventDefault(); save(); } });
  }

  /** "Vue tableau de bord": courses grouped by week with their operational state. */
  function renderBoard(host, views) {
    host.className = '';
    if (!views.length) { host.innerHTML = ui.emptyState('Aucun cours ne correspond aux filtres.', 'Élargissez la période ou effacez un filtre.'); return; }
    const weeks = new Map();
    for (const v of views.slice().sort((a, b) => a.course.start_date.localeCompare(b.course.start_date))) {
      const monday = C.dates.addDays(v.course.start_date, -C.dates.weekdayIndex(v.course.start_date));
      if (!weeks.has(monday)) weeks.set(monday, []);
      weeks.get(monday).push(v);
    }
    host.innerHTML = `<div class="board">${[...weeks.entries()].map(([mon, list]) => `<section class="week"><h3>Semaine du ${esc(C.dates.formatLong(mon, 'fr').replace(/^lundi /, ''))}<span>${list.length} cours</span></h3><div class="week-rows">${list.map((v) => {
      const L = ui.locationCell(v);
      return `<div class="week-row" data-id="${v.course.id}" role="button" tabindex="0"><span>${esc(C.dates.formatLong(v.course.start_date, 'fr').split(' ').slice(0, 2).join(' '))}${v.course.start_time ? ' · ' + esc(v.course.start_time) : ''}</span><span class="muted">${esc(v.course.code || '')}</span>
        <div style="min-width:0"><div class="title">${esc(v.course.title || '')}</div><div class="sub">${esc(v.course.trainer_names || '')}</div></div>
        <div class="hide-sm" style="min-width:0;font-size:12.5px">${L.building}<br>${L.room}</div><span>${ui.enrollChip(v.enrollment)}</span><span class="hide-sm">${ui.reminderChip(v.reminderStatus)}</span></div>`;
    }).join('')}</div></section>`).join('')}</div>`;
    host.onclick = (e) => { const r = e.target.closest('.week-row'); if (r) T.openCourse(+r.dataset.id); };
    host.onkeydown = (e) => { const r = e.target.closest('.week-row'); if (r && e.key === 'Enter') T.openCourse(+r.dataset.id); };
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
