/* Rattrapages — replacement sessions linked to the stable course id. */
(function (root) {
  'use strict';
  const T = root.Trula, C = root.TrulaCore, UP = root.UniPop, util = UP.util, ui = T.ui, I = ui.I, esc = ui.esc;
  const S = T.state, W = C.workflows;
  const STEPS = ['a_organiser', 'en_preparation', 'date_confirmee', 'salle_confirmee', 'a_communiquer', 'communique', 'realise'];

  function steps(status) {
    if (status === 'annule') return ui.chip('', 'Annulé');
    const cur = STEPS.indexOf(status);
    return `<ol class="steps">${STEPS.map((s, i) => `<li class="${i < cur ? 'done' : i === cur ? 'cur' : ''}">${esc(W.RATTRAPAGE_STATUS[s].label)}</li>`).join('')}</ol>`;
  }

  T.editRattrapage = function (id, courseId) {
    const r = id ? (S.data.rattrapages || []).find((x) => x.id === id) : { course_id: courseId || null, status: 'a_organiser', trainer_comm: 'a_faire', participant_comm: 'a_faire', room_reservation: 'a_faire', responsible_id: S.session.user.id };
    if (!r) return;
    const v = r.course_id ? T.course(r.course_id) : null;
    const ro = !T.can('edit');
    const staff = (S.data.profiles || []).filter((p) => p.active && p.role !== 'consultation');
    const courses = S.ws.views.filter((x) => x.timing !== 'termine' || x.course.id === r.course_id || C.dates.diffDays(x.course.end_date, S.today) <= 60);
    const title = id ? `Rattrapage — ${v ? v.course.code || v.course.id : ''}` : 'Nouveau rattrapage';
    const html = `
      ${id ? steps(r.status) : ''}
      <form data-form="ratt">
        <div class="form-grid">
          <label class="field full"><span>Cours concerné</span><select name="course_id" required ${id || ro ? 'disabled' : ''}>${ui.options(courses.map((x) => [x.course.id, `${x.course.code || x.course.id} — ${x.course.title || ''} (${ui.fmt(x.course.start_date)})`]), r.course_id, 'Choisir un cours…')}</select></label>
          <label class="field"><span>Séance d’origine (date)</span><input type="date" name="original_date" value="${esc(r.original_date || '')}" required ${ro ? 'disabled' : ''}></label>
          <label class="field"><span>Heure d’origine</span><input type="time" name="original_time" value="${esc(r.original_time || '')}" ${ro ? 'disabled' : ''}></label>
          <label class="field"><span>Motif</span><select name="reason_code" ${ro ? 'disabled' : ''}>${ui.options(Object.entries(W.REASONS), r.reason_code, 'Non précisé')}</select></label>
          <label class="field"><span>Précision</span><input type="text" name="reason_note" maxlength="300" value="${esc(r.reason_note || '')}" placeholder="Sans information médicale" ${ro ? 'disabled' : ''}></label>
          <label class="field"><span>Date de remplacement</span><input type="date" name="replacement_date" value="${esc(r.replacement_date || '')}" ${ro ? 'disabled' : ''}></label>
          <div class="form-grid" style="gap:0 8px"><label class="field"><span>Début</span><input type="time" name="replacement_time" value="${esc(r.replacement_time || '')}" ${ro ? 'disabled' : ''}></label><label class="field"><span>Fin</span><input type="time" name="replacement_end_time" value="${esc(r.replacement_end_time || '')}" ${ro ? 'disabled' : ''}></label></div>
          <label class="field"><span>Bâtiment</span><select name="building_id" ${ro ? 'disabled' : ''}>${ui.options(S.data.buildings.filter((b) => b.active !== false).map((b) => [b.id, b.display_name]), r.building_id, '—')}</select></label>
          <label class="field"><span>Salle</span><select name="room_id" ${ro ? 'disabled' : ''}>${ui.options((S.data.rooms || []).filter((x) => x.active !== false).map((x) => [x.id, `${T.buildingName(x.building_id)} — ${x.display_name}`]), r.room_id, '—')}</select></label>
          <label class="field full"><span>Lieu (si hors liste)</span><input type="text" name="location_note" maxlength="300" value="${esc(r.location_note || '')}" ${ro ? 'disabled' : ''}></label>
          <label class="field"><span>Réservation de salle</span><select name="room_reservation" ${ro ? 'disabled' : ''}>${ui.options(Object.entries(W.RESERVATION_STATUS), r.room_reservation)}</select></label>
          <label class="field"><span>Responsable</span><select name="responsible_id" ${ro ? 'disabled' : ''}>${ui.options(staff.map((p) => [p.user_id, p.display_name]), r.responsible_id, 'Personne')}</select></label>
          <label class="field"><span>Formateur informé</span><select name="trainer_comm" ${ro ? 'disabled' : ''}>${ui.options(Object.entries(W.COMM_STATUS), r.trainer_comm)}</select></label>
          <label class="field"><span>Participants informés</span><select name="participant_comm" ${ro ? 'disabled' : ''}>${ui.options(Object.entries(W.COMM_STATUS), r.participant_comm)}</select></label>
          <label class="field full"><span>Statut</span><select name="status" ${ro ? 'disabled' : ''}>${ui.options(Object.entries(W.RATTRAPAGE_STATUS).map(([k, s]) => [k, s.label]), r.status)}</select></label>
          <label class="field full"><span>Remarques administratives</span><textarea name="remarks" maxlength="4000" ${ro ? 'disabled' : ''}>${esc(r.remarks || '')}</textarea></label>
        </div>
        <p class="dialog-error" style="color:var(--red-fg);font-size:13px" data-err></p>
        ${ro ? '' : `<div class="form-actions"><span class="hint">${id ? `Créé par ${esc(T.userName(r.created_by))}` : 'Un seul rattrapage actif par cours et par séance d’origine.'}</span><button class="btn primary" type="submit">${id ? 'Enregistrer' : 'Créer le rattrapage'}</button></div>`}
      </form>
      ${id && v && r.replacement_date ? `<section class="panel-section" data-comm><h3>Communication du remplacement</h3>${commBlock(v, r)}</section>` : ''}`;
    const panel = ui.openPanel(title, html, { wide: true });
    panel.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const rec = { course_id: id ? r.course_id : +fd.get('course_id') };
      for (const k of ['original_date', 'original_time', 'reason_code', 'reason_note', 'replacement_date', 'replacement_time', 'replacement_end_time', 'building_id', 'room_id', 'location_note', 'room_reservation', 'responsible_id', 'trainer_comm', 'participant_comm', 'status', 'remarks']) {
        const val = fd.get(k);
        rec[k] = val === '' || val == null ? (['location_note', 'remarks', 'reason_note'].includes(k) ? '' : null) : val;
      }
      if (id) rec.id = id;
      const errs = W.validateRattrapage(rec, S.today);
      if (W.findDuplicate(S.data.rattrapages, rec)) errs.push('Un rattrapage actif existe déjà pour cette séance de ce cours.');
      if (errs.length) { panel.querySelector('[data-err]').textContent = errs.join(' '); return; }
      const res = await T.act('rattrapage', id ? 'Rattrapage enregistré.' : 'Rattrapage créé.', (b) => b.saveRattrapage(rec, r.version));
      if (res) T.editRattrapage(res.id || id);
    });
    panel.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.lang) { panel.querySelector('[data-comm]').innerHTML = `<h3>Communication du remplacement</h3>${commBlock(v, r, b.dataset.lang)}`; }
      if (b.dataset.copy) { const box = panel.querySelector('[data-comm]'); const s = box.querySelector('[data-subject]').value, m = box.querySelector('[data-body]').value; const res = await util.copyText(b.dataset.copy === 'all' ? `${s}\n\n${m}` : m); util.toast(res.ok ? 'Copié. Mettez ensuite à jour « Participants informés ».' : 'Copie impossible : sélectionnez le texte (Ctrl+C).', { type: res.ok ? '' : 'warn' }); }
    });
  };

  function commBlock(v, r, lang) {
    const l = lang || T.pref('reminder.lang', 'multi');
    const m = T.composeFor(v, 'rattrapage', { rattrapage: r });
    const msg = l === 'multi' ? m.multi : m.parts.find((p) => p.lang === l);
    return `${ui.tabs([['multi', 'Trilingue'], ['fr', 'Français'], ['de', 'Deutsch'], ['en', 'English']], l, 'data-lang')}
      <label class="field"><span>Objet</span><input type="text" data-subject value="${esc(msg.subject)}"></label>
      <label class="field"><span>Message</span><textarea data-body style="min-height:240px">${esc(msg.body)}</textarea></label>
      <div class="copybar" style="display:flex;gap:6px"><button class="btn small" type="button" data-copy="body">${I('copy')}Copier le message</button><button class="btn small" type="button" data-copy="all">${I('copy')}Copier objet et message</button></div>`;
  }

  T.views.rattrapages = {
    title: 'Rattrapages',
    render(el, params) {
      const all = (S.data.rattrapages || []).slice().sort((a, b) => String(a.replacement_date || '9999').localeCompare(String(b.replacement_date || '9999')));
      const organize = all.filter((r) => ['a_organiser', 'en_preparation', 'date_confirmee', 'salle_confirmee'].includes(r.status));
      const comm = all.filter((r) => W.isOutstanding(r) && (r.status === 'a_communiquer' || ((r.participant_comm === 'a_faire' || r.trainer_comm === 'a_faire') && ['date_confirmee', 'salle_confirmee', 'a_communiquer'].includes(r.status))));
      const filter = params.filter || 'en_cours';
      const list = filter === 'a_organiser' ? organize : filter === 'a_communiquer' ? comm : filter === 'termines' ? all.filter((r) => !W.isOutstanding(r)) : filter === 'tous' ? all : all.filter(W.isOutstanding);
      el.innerHTML = `
        <div class="page-head"><h1>Rattrapages</h1><span class="sub">Séances de remplacement, saisies par l’équipe (la source ne fournit pas encore le détail des séances)</span>
          <div class="actions">${T.can('edit') ? `<button class="btn primary" type="button" data-new>${I('plus')}Nouveau rattrapage</button>` : ''}</div></div>
        ${ui.tabs([['en_cours', 'En cours', all.filter(W.isOutstanding).length], ['a_organiser', 'À organiser', organize.length], ['a_communiquer', 'À communiquer', comm.length], ['termines', 'Réalisés et annulés', null], ['tous', 'Tous', null]], filter, 'data-filter')}
        ${list.length ? `<div class="box" style="overflow:auto"><table class="simple-table"><thead><tr><th>Cours</th><th>Séance d’origine</th><th>Motif</th><th>Remplacement</th><th>Lieu</th><th>Statut</th><th>Formateur</th><th>Participants</th><th>Salle</th><th>Responsable</th><th>Actions à faire</th></tr></thead><tbody>
          ${list.map((r) => { const v = T.course(r.course_id); const c = v ? v.course : { id: r.course_id };
            return `<tr class="clickable" data-id="${r.id}"><td><b style="white-space:nowrap">${esc(c.code || c.id)}</b><br><span class="muted" style="font-size:12px">${esc(c.title || '')}</span></td>
              <td>${esc(ui.fmt(r.original_date))}${r.original_time ? ' ' + esc(r.original_time) : ''}</td><td>${r.reason_code ? esc(W.REASONS[r.reason_code]) : '<span class="muted">—</span>'}</td>
              <td>${r.replacement_date ? `${esc(ui.fmt(r.replacement_date))}${r.replacement_time ? ' ' + esc(r.replacement_time) : ''}` : '<span class="na">À fixer</span>'}</td>
              <td>${esc(r.room_id ? T.roomName(r.room_id) : r.building_id ? T.buildingName(r.building_id) : r.location_note || '') || '<span class="na">À fixer</span>'}</td>
              <td>${ui.rattChip(r.status)}</td><td>${esc(W.COMM_STATUS[r.trainer_comm])}</td><td>${esc(W.COMM_STATUS[r.participant_comm])}</td><td>${esc(W.RESERVATION_STATUS[r.room_reservation])}</td>
              <td>${esc(T.userName(r.responsible_id))}</td><td>${W.rattrapageActions(r).map((a) => ui.chip('yellow', a)).join(' ') || '<span class="muted">—</span>'}</td></tr>`; }).join('')}
          </tbody></table></div>` : ui.emptyState('Aucun rattrapage dans cette liste.', T.can('edit') ? 'Créez un rattrapage depuis cette page ou depuis la fiche d’un cours.' : '')}`;
      el.addEventListener('click', (e) => {
        const t = e.target.closest('[data-filter]'); if (t) return T.navigate('rattrapages', { filter: t.dataset.filter });
        if (e.target.closest('[data-new]')) return T.editRattrapage(null);
        const tr = e.target.closest('tr[data-id]'); if (tr) T.editRattrapage(+tr.dataset.id);
      });
      if (params.id) setTimeout(() => T.editRattrapage(+params.id));
    },
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
