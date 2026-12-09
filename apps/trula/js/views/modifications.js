/* Modifications — changes detected between synchronizations, acknowledgment, communication status. */
(function (root) {
  'use strict';
  const T = root.Trula, C = root.TrulaCore, UP = root.UniPop, util = UP.util, ui = T.ui, I = ui.I, esc = ui.esc;
  const S = T.state;
  const COMM = { required: ['yellow', 'À communiquer'], done: ['green', 'Communiqué'], not_required: ['', 'Non requise'] };

  /** Acknowledge = "I have seen it". Informing participants is a separate action. */
  T.ackDialog = async function (ids) {
    const r = await util.dialog({
      title: `Prendre connaissance (${ids.length})`,
      html: `<p>La modification est marquée comme lue. L’information des participants reste un statut séparé.</p>
        <label class="field"><span>Motif (facultatif)</span><select name="reason">${ui.options(Object.entries(C.workflows.REASONS), '', 'Non précisé')}</select></label>
        <label class="field"><span>Précision (facultatif)</span><input name="note" type="text" maxlength="300" placeholder="Sans information médicale ni donnée personnelle"></label>`,
      buttons: [{ value: 'cancel', label: 'Annuler' }, { value: 'ok', label: 'Prendre connaissance', primary: true }],
    });
    if (r.value !== 'ok') return;
    await T.act('changes', `${ids.length} modification${ids.length > 1 ? 's' : ''} prise${ids.length > 1 ? 's' : ''} en compte.`, (b) => b.ackChanges(ids, r.data.get('reason') || null, r.data.get('note') || null));
  };

  T.views.modifications = {
    title: 'Modifications',
    render(el, params) {
      const filter = params.filter || 'non_lus';
      const all = (S.data.changes || []).slice().sort((a, b) => (b.id || 0) - (a.id || 0));
      const unread = all.filter((c) => c.requires_ack && !c.ack_at);
      const comm = all.filter((c) => c.comm_status === 'required');
      const missing = S.ws.views.filter((v) => v.course.source_status === 'missing');
      const ops = all.filter((c) => c.impact !== 'info');
      const list = filter === 'non_lus' ? unread : filter === 'communiquer' ? comm : filter === 'inscriptions' ? all.filter((c) => c.field === 'enrolled' || c.field === 'capacity') : filter === 'absents' ? null : ops;
      el.innerHTML = `
        <div class="page-head"><h1>Modifications</h1><span class="sub">Différences entre deux synchronisations réussies de la source officielle</span></div>
        ${ui.tabs([['non_lus', 'Non lues', unread.length], ['communiquer', 'À communiquer', comm.length], ['toutes', 'Historique', null], ['inscriptions', 'Inscriptions', null], ['absents', 'Absents de la source', missing.length]], filter, 'data-filter')}
        ${filter === 'absents' ? absentList(missing) : list.length ? `
          ${T.can('edit') && filter !== 'inscriptions' ? `<div class="toolbar"><label class="check"><input type="checkbox" data-all> Tout sélectionner</label>
            <button class="btn small" type="button" data-bulk="ack" disabled>${I('check')}Prendre connaissance</button>
            <button class="btn small" type="button" data-bulk="done" disabled>${I('mail')}Communication faite</button>
            <button class="btn small" type="button" data-bulk="not_required" disabled>Communication non requise</button>
            <span class="muted" style="font-size:12px" data-selcount></span></div>` : ''}
          <div class="box" style="overflow:auto"><table class="simple-table"><thead><tr>${T.can('edit') && filter !== 'inscriptions' ? '<th style="width:30px"></th>' : ''}<th>Détectée</th><th>Cours</th><th>Champ</th><th>Ancienne valeur</th><th>Nouvelle valeur</th><th>Impact</th><th>Communication</th><th>Lecture</th></tr></thead>
          <tbody>${list.map((x) => { const v = T.course(x.course_id); const c = v ? v.course : { id: x.course_id };
            return `<tr>${T.can('edit') && filter !== 'inscriptions' ? `<td><input type="checkbox" data-id="${x.id}" aria-label="Sélectionner"></td>` : ''}
              <td style="white-space:nowrap">${esc(util.formatDayTime(x.detected_at))}</td>
              <td><button class="row-link" type="button" data-course="${c.id}">${esc(c.code || c.id)}</button><br><span class="muted" style="font-size:12px">${esc(c.title || '')}</span></td>
              <td>${esc(x.label)}</td><td><span class="v-old">${esc(x.previous_value || '—')}</span></td><td><span class="v-new">${esc(x.new_value || '—')}</span></td>
              <td>${ui.impactChip(x.impact)}</td><td>${ui.chip(COMM[x.comm_status][0], COMM[x.comm_status][1])}${x.comm_at ? `<div class="muted" style="font-size:11.5px">${esc(T.userName(x.comm_by))}</div>` : ''}</td>
              <td>${x.requires_ack ? (x.ack_at ? `<span class="muted" style="font-size:12px">${esc(T.userName(x.ack_by))}<br>${esc(util.formatDayTime(x.ack_at))}${x.reason_code ? '<br>' + esc(C.workflows.REASONS[x.reason_code]) : ''}</span>` : ui.chip('blue', 'Non lue')) : '<span class="muted">—</span>'}</td></tr>`; }).join('')}</tbody></table></div>`
          : ui.emptyState(filter === 'non_lus' ? 'Toutes les modifications ont été prises en compte.' : 'Aucune modification dans cette liste.', filter === 'non_lus' ? 'Les nouvelles différences apparaîtront ici après la prochaine synchronisation.' : '')}`;

      const selected = () => Array.from(el.querySelectorAll('tbody input[type=checkbox]:checked')).map((i) => +i.dataset.id);
      const sync = () => { const n = selected().length; el.querySelectorAll('[data-bulk]').forEach((b) => { b.disabled = !n; }); const s = el.querySelector('[data-selcount]'); if (s) s.textContent = n ? `${n} sélectionnée${n > 1 ? 's' : ''}` : ''; };
      el.addEventListener('change', (e) => { if (e.target.matches('[data-all]')) el.querySelectorAll('tbody input[type=checkbox]').forEach((i) => { i.checked = e.target.checked; }); sync(); });
      el.addEventListener('click', async (e) => {
        const t = e.target.closest('[data-filter]'); if (t) return T.navigate('modifications', { filter: t.dataset.filter });
        const c = e.target.closest('[data-course]'); if (c) return T.openCourse(+c.dataset.course, 'changes');
        const b = e.target.closest('[data-bulk]'); if (!b) return;
        const ids = selected(); if (!ids.length) return;
        if (b.dataset.bulk === 'ack') await T.ackDialog(ids.filter((id) => all.find((x) => x.id === id && x.requires_ack && !x.ack_at)));
        else await T.act('changes', 'Statut de communication enregistré.', (bk) => bk.setChangeComm(ids, b.dataset.bulk));
      });
    },
  };

  function absentList(missing) {
    if (!missing.length) return ui.emptyState('Aucun cours absent de la source.', 'Un cours qui disparaît de la source n’est ni supprimé ni annulé automatiquement : il apparaît ici pour vérification.');
    return `<div class="notice">${I('info')}<div>Ces cours ont disparu de la source officielle. TRULA les conserve avec leurs données opérationnelles. Vérifiez auprès de la gestion des cours s’il s’agit d’une annulation, puis indiquez-le dans le suivi du cours.</div></div>
      <div class="box"><table class="simple-table"><thead><tr><th>Cours</th><th>Début prévu</th><th>Absent depuis</th><th>Suivi</th><th>Tâche</th></tr></thead><tbody>
      ${missing.map((v) => { const t = v.openTasks.find((x) => x.type === 'course_missing'); return `<tr><td><button class="row-link" type="button" data-course="${v.course.id}">${esc(v.course.code || v.course.id)}</button> ${esc(v.course.title || '')}</td><td>${esc(ui.fmt(v.course.start_date))}</td><td>${esc(util.formatDateTime(v.course.missing_since))}</td><td>${ui.suiviChip(v.ops.suivi) || '<span class="muted">—</span>'}</td><td>${t ? `<button class="btn small" type="button" data-resolve="${t.id}" ${T.can('edit') ? '' : 'disabled'}>Marquer comme vérifié</button>` : '<span class="muted">Vérifié</span>'}</td></tr>`; }).join('')}
      </tbody></table></div>`;
  }
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-resolve]'); if (!b || !b.closest('.view')) return;
    await T.act('task', 'Vérification enregistrée.', (bk) => bk.resolveTask(+b.dataset.resolve, 'resolved', 'Absence de la source vérifiée'));
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
