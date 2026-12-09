/* Tableau de bord — "Quelles actions nécessitent mon attention aujourd’hui ?" */
(function (root) {
  'use strict';
  const T = root.Trula, C = root.TrulaCore, UP = root.UniPop, util = UP.util, ui = T.ui, I = ui.I, esc = ui.esc;
  const S = T.state;

  /** Where each task type is handled. */
  const TASK_ROUTE = {
    reminder_due: (t) => ['rappels', { id: t.entity_id }], reminder_overdue: (t) => ['rappels', { id: t.entity_id }], reminder_review: (t) => ['rappels', { id: t.entity_id }],
    change_ack: () => ['modifications', { filter: 'non_lus' }], course_missing: () => ['modifications', { filter: 'absents' }],
    missing_building: () => ['batiments', { tab: 'unmapped' }], missing_room: () => ['batiments', { tab: 'unmapped' }],
    rattrapage_organize: (t) => ['rattrapages', { id: t.entity_id }], rattrapage_communicate: (t) => ['rattrapages', { id: t.entity_id }],
    attendance_check: () => ['certificats', { stage: 'awaiting_attendance' }], certificate_prepare: () => ['certificats', { stage: 'to_prepare' }], certificate_review: () => ['certificats', { stage: 'review' }],
    source_duplicate: () => ['administration', { tab: 'sync' }],
  };
  const ACTION_LABEL = { reminder_due: 'Préparer', reminder_overdue: 'Préparer', reminder_review: 'Revoir', change_ack: 'Voir', course_missing: 'Vérifier', missing_building: 'Associer', missing_room: 'Associer',
    rattrapage_organize: 'Organiser', rattrapage_communicate: 'Communiquer', attendance_check: 'Vérifier', certificate_prepare: 'Ouvrir', certificate_review: 'Revoir', source_duplicate: 'Voir', material_review: 'Vérifier', translation_review: 'Traduire' };

  T.openTask = (t) => {
    const r = TASK_ROUTE[t.type];
    if (r) { const [v, p] = r(t); T.navigate(v, p); } else if (t.course_id) T.openCourse(t.course_id, t.type === 'material_review' || t.type === 'translation_review' ? 'infos' : null);
  };

  function taskContext(t) {
    const v = t.course_id ? T.course(t.course_id) : null;
    const c = v && v.course;
    const parts = [];
    if (c) parts.push(`<button type="button" data-course="${c.id}">${esc(c.code || c.id)}</button> ${esc(c.title || '')}`);
    if (t.type === 'change_ack' && t.context && t.context.fields) parts.push(esc(t.context.fields.join(', ')));
    if (t.type === 'reminder_review' && t.context && t.context.reasons && t.context.reasons.length) parts.push('changé : ' + esc(C.reminders.reasonLabel(t.context.reasons)));
    if ((t.type === 'missing_building' || t.type === 'missing_room') && t.context) parts.push('source : « ' + esc(t.context.source || 'vide') + ' »');
    if (t.type === 'translation_review' && t.context.languages) parts.push('langues : ' + esc(t.context.languages.join(', ').toUpperCase()));
    if (t.type === 'material_review' && t.context.amounts) parts.push('montant détecté : ' + esc(t.context.amounts.map((a) => C.templates.money(a, 'fr')).join(', ')));
    if (t.type === 'source_duplicate') parts.push('identifiant ' + esc(t.context.source_id));
    return parts.join(' — ');
  }
  function when(t) {
    const v = t.course_id ? T.course(t.course_id) : null;
    if (t.due_date) {
      const d = C.dates.diffDays(S.today, t.due_date);
      return d < 0 ? `<span class="warn-text">échéance dépassée de ${-d} j</span>` : d === 0 ? 'aujourd’hui' : `dans ${d} j`;
    }
    if (v) { const d = C.dates.diffDays(S.today, v.course.start_date); return d > 0 ? `cours dans ${d} j` : d === 0 ? 'cours aujourd’hui' : v.timing === 'en_cours' ? 'cours en cours' : 'cours terminé'; }
    return '';
  }

  T.views.dashboard = {
    title: 'Tableau de bord',
    render(el) {
      const tasks = (S.data.tasks || []).filter((t) => t.status === 'open').map((t) => Object.assign({ _start: (T.course(t.course_id) || { course: {} }).course.start_date || '9999' }, t))
        .sort((a, b) => a.priority - b.priority || String(a.due_date || '9999').localeCompare(String(b.due_date || '9999')) || a._start.localeCompare(b._start));
      const mine = tasks.filter((t) => t.assigned_to === S.session.user.id);
      const last = T.lastRun(), ok = T.lastSuccess();
      const week = S.ws.views.filter((v) => { const d = C.dates.diffDays(S.today, v.course.start_date); return d >= 0 && d <= 7 && v.course.source_status !== 'missing'; });
      const syncWarn = !ok ? { cls: 'bad', text: 'Aucune synchronisation réussie : aucune donnée officielle n’est encore disponible.' }
        : last && (last.status === 'failed' || last.status === 'rejected') ? { cls: 'bad', text: `La dernière synchronisation a échoué (${esc(util.formatDateTime(last.finished_at || last.started_at))}) : ${esc(last.error || '')} Les données affichées datent du ${esc(util.formatDateTime(ok.finished_at || ok.started_at))}.` }
          : (Date.now() - Date.parse(ok.finished_at || ok.started_at)) > 36 * 3600000 ? { cls: 'warn', text: `Données officielles du ${esc(util.formatDateTime(ok.finished_at || ok.started_at))} : la synchronisation quotidienne n’a pas eu lieu.` } : null;
      const SHOW = 14;
      el.innerHTML = `
        <div class="page-head"><h1>Aujourd’hui</h1><span class="sub">${esc(ui.fmtLong(S.today))}</span>
          <div class="actions"><button class="btn quiet small" data-rules type="button">${I('info')}Règles de priorité</button></div></div>
        ${syncWarn ? `<div class="notice ${syncWarn.cls}">${I('warning')}<div>${syncWarn.text}</div><button class="btn small" type="button" data-go="administration" data-tab="sync">Synchronisation</button></div>` : ''}
        <div class="ledger" role="list">${S.indicators.map((i) => `<button type="button" role="listitem" data-target='${esc(JSON.stringify(i.target))}' data-tone="${i.count ? i.tone : ''}">
          <span class="n${i.count ? '' : ' zero'}">${i.count == null ? '—' : i.count}</span><span class="l">${esc(i.label)}</span>${i.note ? `<span class="note">${esc(i.note)}</span>` : ''}</button>`).join('')}</div>
        <div class="dash">
          <section class="box">
            <div class="box-head"><h2>À traiter en priorité</h2><span class="sub">${tasks.length} tâche${tasks.length === 1 ? '' : 's'} ouverte${tasks.length === 1 ? '' : 's'}</span></div>
            ${tasks.length ? `<ul class="task-list">${tasks.slice(0, SHOW).map((t) => `<li>
                <span>${ui.prioChip(t.priority)}</span>
                <div style="min-width:0"><div class="what">${esc((C.tasks.TYPES[t.type] || { label: t.type }).label)}${t.assigned_to ? ` <span class="tag">${esc(T.userName(t.assigned_to))}</span>` : ''}</div><div class="ctx">${taskContext(t)}</div></div>
                <div style="display:flex;gap:8px;align-items:center"><span class="muted" style="font-size:12px;white-space:nowrap">${when(t)}</span><button class="btn small" type="button" data-task="${t.id}">${esc(ACTION_LABEL[t.type] || 'Ouvrir')}</button></div></li>`).join('')}</ul>
              ${tasks.length > SHOW ? `<div class="grid-foot"><span>${tasks.length - SHOW} autres tâches, de priorité égale ou inférieure.</span><button class="btn small quiet" type="button" data-all>Afficher toutes</button></div>` : ''}`
              : ui.emptyState('Rien d’urgent.', 'Aucune tâche ouverte : les rappels, modifications et rattrapages sont à jour.')}
          </section>
          <div style="display:grid;gap:16px">
            <section class="box"><div class="box-head"><h2>Les 7 prochains jours</h2><span class="sub">${week.length} cours débutent</span></div>
              ${week.length ? `<ul class="mini-list">${week.slice(0, 12).map((v) => `<li><span class="day">${esc(C.dates.dayNameFr(C.dates.weekdayIndex(v.course.start_date)).slice(0, 3))}. ${esc(ui.fmt(v.course.start_date).slice(0, 5))}${v.course.start_time ? ' · ' + esc(v.course.start_time) : ''}</span><button type="button" data-course="${v.course.id}" title="${esc(v.course.title || '')}">${esc(v.course.title || v.course.code)}</button><span style="display:flex;gap:4px">${ui.reminderChip(v.reminderStatus)}${ui.enrollChip(v.enrollment)}</span></li>`).join('')}</ul>` : ui.emptyState('Aucun cours ne débute dans les 7 prochains jours.')}
            </section>
            ${mine.length ? `<section class="box"><div class="box-head"><h2>Mes tâches</h2><span class="sub">${mine.length} attribuée${mine.length === 1 ? '' : 's'} à vous</span></div><ul class="task-list">${mine.slice(0, 6).map((t) => `<li><span>${ui.prioChip(t.priority)}</span><div style="min-width:0"><div class="what">${esc(C.tasks.TYPES[t.type].label)}</div><div class="ctx">${taskContext(t)}</div></div><button class="btn small" type="button" data-task="${t.id}">${esc(ACTION_LABEL[t.type] || 'Ouvrir')}</button></li>`).join('')}</ul></section>` : ''}
            <section class="box"><div class="box-head"><h2>Source officielle</h2></div><div class="box-body">
              <dl class="kv">
                <dt>Dernière réussite</dt><dd>${ok ? esc(util.formatDateTime(ok.finished_at || ok.started_at)) : '<span class="na">Jamais</span>'}</dd>
                <dt>Dernière tentative</dt><dd>${last ? `${esc(util.formatDateTime(last.finished_at || last.started_at))} — ${esc(statusLabel(last.status))}` : '—'}</dd>
                <dt>Cours UniPop</dt><dd>${S.ws.views.filter((v) => v.course.source_status !== 'missing').length}${byOrg()}</dd>
                <dt>Absents de la source</dt><dd>${S.ws.views.filter((v) => v.course.source_status === 'missing').length}</dd>
              </dl></div></section>
          </div>
        </div>`;
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.target) { const t = JSON.parse(b.dataset.target); const { view, ...p } = t; T.navigate(view, p); }
        if (b.dataset.task) T.openTask(tasks.find((x) => String(x.id) === b.dataset.task));
        if (b.dataset.course) T.openCourse(+b.dataset.course);
        if (b.dataset.go) T.navigate(b.dataset.go, { tab: b.dataset.tab });
        if (b.hasAttribute('data-all')) { const list = el.querySelector('.task-list'); list.innerHTML = tasks.map((t) => `<li><span>${ui.prioChip(t.priority)}</span><div style="min-width:0"><div class="what">${esc(C.tasks.TYPES[t.type].label)}</div><div class="ctx">${taskContext(t)}</div></div><div style="display:flex;gap:8px;align-items:center"><span class="muted" style="font-size:12px">${when(t)}</span><button class="btn small" type="button" data-task="${t.id}">${esc(ACTION_LABEL[t.type] || 'Ouvrir')}</button></div></li>`).join(''); b.closest('.grid-foot').remove(); }
        if (b.hasAttribute('data-rules')) util.dialog({ title: 'Règles de priorité des tâches', html: `<ul style="margin:0;padding-left:18px;line-height:1.8">${C.tasks.PRIORITY_RULES.map((r) => `<li>${esc(r)}</li>`).join('')}</ul><p class="muted" style="margin-top:10px;font-size:12.5px">Les tâches sont calculées à partir des données réelles (source officielle et saisies TRULA), jamais estimées. Définies dans <code>core/90-tasks.js</code>.</p>`, buttons: [{ value: 'ok', label: 'Fermer', primary: true }] });
      });
    },
  };

  function byOrg() {
    const n = S.ws.views.filter((v) => v.course.organizer === 'unipop-nordstad' && v.course.source_status !== 'missing').length;
    return n ? ` <span class="muted">(dont UniPop Nordstad : ${n})</span>` : '';
  }
  const statusLabel = (s) => ({ success: 'réussie', unchanged: 'réussie, aucune modification', failed: 'échec', rejected: 'refusée (contrôle de cohérence)' }[s] || s);
  T.syncStatusLabel = statusLabel;
})(typeof globalThis !== 'undefined' ? globalThis : this);
