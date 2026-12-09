/* Certificats — administrative workflow (no participant data is stored). */
(function (root) {
  'use strict';
  const T = root.Trula, C = root.TrulaCore, UP = root.UniPop, util = UP.util, ui = T.ui, I = ui.I, esc = ui.esc;
  const S = T.state, W = C.workflows;
  const FLOW = ['Cours terminé', 'En attente des présences', 'Présences complètes', 'Certificats à préparer', 'Certificats en préparation', 'Certificats réalisés'];

  async function save(v, patch, label) {
    const cur = v.certRecord;
    await T.act('certificate', label, (b) => b.saveCertificate(v.course.id, cur ? cur.version : 0, patch));
  }

  T.views.certificats = {
    title: 'Certificats',
    render(el, params) {
      const lookback = (S.settings.tasks && S.settings.tasks.attendanceLookbackDays) || 120;
      const ended = S.ws.views.filter((v) => v.course.source_status !== 'missing' || v.certRecord);
      const groups = {
        awaiting_attendance: ended.filter((v) => v.certificate.stage === 'awaiting_attendance' && C.dates.diffDays(v.course.end_date, S.today) <= lookback),
        blocked: ended.filter((v) => v.certificate.stage === 'attendance_complete'),
        to_prepare: ended.filter((v) => v.certificate.stage === 'to_prepare'),
        in_progress: ended.filter((v) => v.certificate.stage === 'in_progress'),
        review: ended.filter((v) => v.certificate.stage === 'done' && v.certificate.needs_review),
        done: ended.filter((v) => v.certificate.stage === 'done'),
        not_applicable: ended.filter((v) => v.certificate.stage === 'not_applicable'),
      };
      const stage = params.stage && groups[params.stage] ? params.stage : 'awaiting_attendance';
      const list = groups[stage];
      const src = C.mapping.FUTURE_FIELDS.attendanceComplete.path;
      el.innerHTML = `
        <div class="page-head"><h1>Certificats</h1><span class="sub">Un cours terminé n’est prêt que lorsque les présences sont complètes et qu’aucun rattrapage n’est en cours</span></div>
        <ol class="steps">${FLOW.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
        ${src ? '' : `<div class="notice">${I('info')}<div>La source officielle ne fournit pas encore l’état des présences : TRULA utilise la <b>confirmation manuelle</b> de l’équipe (personne et date enregistrées). Dès qu’un champ officiel sera disponible, il sera prioritaire. L’absence d’information n’est jamais interprétée comme des présences complètes.</div></div>`}
        ${ui.tabs([['awaiting_attendance', 'Présences à vérifier', groups.awaiting_attendance.length], ['blocked', 'Bloqués (rattrapage)', groups.blocked.length], ['to_prepare', 'À préparer', groups.to_prepare.length], ['in_progress', 'En préparation', groups.in_progress.length], ['review', 'À revoir', groups.review.length], ['done', 'Réalisés', groups.done.length], ['not_applicable', 'Non applicables', groups.not_applicable.length]], stage, 'data-stage')}
        ${list.length ? `<div class="box" style="overflow:auto"><table class="simple-table"><thead><tr><th>Cours</th><th>Fin</th><th>Présences</th><th>Étape</th><th>Remarque</th><th style="width:1%">Actions</th></tr></thead><tbody>
          ${list.map((v) => { const cs = v.certificate, c = v.course;
            return `<tr data-id="${c.id}"><td><button class="row-link" type="button" data-course="${c.id}">${esc(c.code || c.id)}</button><br><span class="muted" style="font-size:12px">${esc(c.title || '')}</span></td>
              <td>${esc(ui.fmt(c.end_date))}</td>
              <td>${esc(W.ATTENDANCE[cs.attendance.status])}<br><span class="muted" style="font-size:11.5px">${cs.attendance.origin === 'manual' ? `confirmation manuelle — ${esc(T.userName(cs.attendance.by))}, ${esc(util.formatDayTime(cs.attendance.at))}` : cs.attendance.origin === 'source' ? 'source officielle' : 'aucune information'}</span></td>
              <td>${ui.certChip(cs)}</td>
              <td>${cs.blockers.map((b) => `<span class="warn-text">${I('warning', 'i-inline')}${esc(b.label)}</span>`).join('<br>')}${cs.needs_review ? '<span class="warn-text">Dates du cours modifiées après réalisation</span>' : ''}${v.certRecord && v.certRecord.note ? esc(v.certRecord.note) : ''}</td>
              <td style="white-space:nowrap">${T.can('edit') ? actions(stage, v) : ''}</td></tr>`; }).join('')}
          </tbody></table></div>` : ui.emptyState('Aucun cours à cette étape.', '')}`;
      el.addEventListener('click', async (e) => {
        const t = e.target.closest('[data-stage]'); if (t) return T.navigate('certificats', { stage: t.dataset.stage });
        const c = e.target.closest('[data-course]'); if (c) return T.openCourse(+c.dataset.course, 'certificats');
        const b = e.target.closest('[data-a]'); if (!b) return;
        const v = T.course(+b.closest('tr').dataset.id);
        const a = b.dataset.a;
        if (a === 'complete') {
          const r = await util.dialog({ title: 'Confirmer les présences', html: `<p>Vous confirmez que les présences du cours <b>${esc(v.course.code || '')} ${esc(v.course.title || '')}</b> sont complètes. Votre nom et la date seront enregistrés comme <b>confirmation manuelle</b>.</p><label class="field"><span>Note (facultatif)</span><input type="text" name="note" maxlength="300"></label>`, buttons: [{ value: 'cancel', label: 'Annuler' }, { value: 'ok', label: 'Confirmer les présences', primary: true }] });
          if (r.value === 'ok') await save(v, { attendance_status: 'complete', note: r.data.get('note') || (v.certRecord && v.certRecord.note) || '' }, 'Présences confirmées.');
        }
        if (a === 'incomplete') await save(v, { attendance_status: 'incomplete' }, 'Présences marquées incomplètes.');
        if (a === 'start') await save(v, { cert_status: 'in_progress' }, 'Préparation démarrée.');
        if (a === 'done' && await util.confirm('Certificats réalisés', 'Confirmez que les certificats de ce cours ont été réalisés.', 'Confirmer')) await save(v, { cert_status: 'done' }, 'Certificats réalisés.');
        if (a === 'na' && await util.confirm('Non applicable', 'Ce cours ne donne pas lieu à des certificats ?', 'Confirmer')) await save(v, { cert_status: 'not_applicable' }, 'Marqué non applicable.');
        if (a === 'reviewed') await save(v, { cert_status: 'done', needs_review: false, note: 'Revu après modification des dates' }, 'Révision enregistrée.');
        if (a === 'reset') await save(v, { cert_status: 'pending' }, 'Étape réinitialisée.');
      });
    },
  };

  function actions(stage, v) {
    const btn = (a, l, p) => `<button class="btn small${p ? ' primary' : ''}" type="button" data-a="${a}">${esc(l)}</button>`;
    if (stage === 'awaiting_attendance') return btn('complete', 'Présences complètes', true) + ' ' + (v.certificate.attendance.status === 'unknown' ? btn('incomplete', 'Incomplètes') : '') + ' ' + btn('na', 'Non applicable');
    if (stage === 'to_prepare') return btn('start', 'Démarrer la préparation', true) + ' ' + btn('done', 'Réalisés');
    if (stage === 'in_progress') return btn('done', 'Certificats réalisés', true);
    if (stage === 'review') return btn('reviewed', 'Marquer comme revu', true);
    if (stage === 'not_applicable' || stage === 'done') return btn('reset', 'Rouvrir');
    return '';
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
