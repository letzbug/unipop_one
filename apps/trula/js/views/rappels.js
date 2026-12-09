/* Rappels — J−2 workbench: verified data, FR/DE/EN generation, copy, explicit "Marquer comme envoyé". */
(function (root) {
  'use strict';
  const T = root.Trula, C = root.TrulaCore, UP = root.UniPop, util = UP.util, ui = T.ui, I = ui.I, esc = ui.esc;
  const S = T.state;
  const ORDER = ['en_retard', 'a_envoyer', 'a_renvoyer', 'a_preparer', 'envoye', 'non_applicable'];
  const LANGS = [['multi', 'Trilingue'], ['fr', 'Français'], ['de', 'Deutsch'], ['en', 'English']];
  let edits = {}; // reminderId → { lang → {subject, body} } (unsaved local edits)

  function templatesFor(kind) {
    const out = {};
    for (const lang of ['fr', 'de', 'en']) { const t = S.templates[kind] && S.templates[kind][lang]; if (t) (out[kind] = out[kind] || {})[lang] = t; }
    return out;
  }
  /** Composes the communication from verified data (shared core, deterministic). */
  T.composeFor = function (v, kind, extra) {
    const ctx = Object.assign({ course: v.course, location: v.location, ops: v.ops, translations: v.translations }, extra || {});
    const parts = ['fr', 'de', 'en'].map((l) => C.templates.compose(kind, ctx, l, templatesFor(kind)));
    return { parts, multi: C.templates.combine(parts) };
  };

  function message(rem, v, lang) {
    const local = edits[rem.id] && edits[rem.id][lang];
    if (local) return local;
    const draft = rem.draft && rem.draft[lang];
    if (draft && draft.fingerprint === rem.fingerprint) return draft;
    const m = T.composeFor(v, 'reminder');
    return lang === 'multi' ? m.multi : m.parts.find((p) => p.lang === lang);
  }

  function checks(v) {
    const c = v.course, L = v.location;
    const out = [];
    out.push([!!c.start_time, c.start_time ? 'Heure de début connue' : 'Heure de début non disponible dans la source']);
    out.push([L.building.status === 'matched', L.building.status === 'matched' ? `Bâtiment : ${L.buildingRecord.display_name}` : `Bâtiment non associé (« ${c.loc_name || 'vide'} ») — le nom de la source sera utilisé`]);
    out.push([L.room.status === 'matched', L.room.status === 'matched' ? `Salle : ${L.roomRecord.display_name}` : L.room.status === 'missing' ? 'Salle non disponible dans la source — la ligne « Salle » est omise' : `Salle à vérifier (« ${c.room_source} »)`]);
    if (c.renseignements) {
      out.push([!v.translationMissing.length, v.translationMissing.length ? `Informations pratiques sans traduction approuvée (${v.translationMissing.join(', ').toUpperCase()}) : texte original repris avec mention` : 'Informations pratiques traduites et approuvées']);
      if (v.amounts.length) out.push([v.ops.material_reviewed_hash === c.renseignements_hash, v.ops.material_reviewed_hash === c.renseignements_hash ? 'Frais de matériel vérifiés' : `Montant mentionné (${v.amounts.map((a) => C.templates.money(a, 'fr')).join(', ')}) non vérifié — non repris comme frais`]);
    }
    if (['annule', 'supprime'].includes(v.ops.suivi)) out.push([false, 'Cours marqué ' + C.workspace.SUIVI[v.ops.suivi].toLowerCase() + ' dans le suivi']);
    return out;
  }

  T.views.rappels = {
    title: 'Rappels',
    render(el, params) {
      const list = S.ws.views.filter((v) => v.reminder).map((v) => ({ v, rem: v.reminder, st: v.reminderStatus }))
        .filter((x) => x.st !== 'envoye' || C.dates.diffDays(x.rem.course_start_date, S.today) <= 14)
        .sort((a, b) => ORDER.indexOf(a.st) - ORDER.indexOf(b.st) || a.rem.due_date.localeCompare(b.rem.due_date));
      const filter = params.status || 'actifs';
      const shown = list.filter((x) => (filter === 'actifs' ? ['en_retard', 'a_envoyer', 'a_renvoyer', 'a_preparer'].includes(x.st) : filter === 'tous' ? true : x.st === filter));
      const byStatus = (s) => list.filter((x) => x.st === s).length;
      const selId = params.id ? +params.id : (shown[0] && shown[0].rem.id);
      const sel = list.find((x) => x.rem.id === selId) || shown[0] || null;
      const lead = (S.settings.reminders && S.settings.reminders.leadDays) || 2;
      el.innerHTML = `
        <div class="page-head"><h1>Rappels</h1><span class="sub">Envoi à J−${lead} (fuseau Europe/Luxembourg) · un rappel en retard reste visible jusqu’à son traitement</span></div>
        ${ui.tabs([['actifs', 'À traiter', byStatus('en_retard') + byStatus('a_envoyer') + byStatus('a_renvoyer') + byStatus('a_preparer')], ['en_retard', 'En retard', byStatus('en_retard')], ['a_envoyer', 'À envoyer', byStatus('a_envoyer')], ['a_renvoyer', 'À renvoyer', byStatus('a_renvoyer')], ['a_preparer', 'À préparer', byStatus('a_preparer')], ['envoye', 'Envoyés (14 j)', byStatus('envoye')], ['non_applicable', 'Non applicables', byStatus('non_applicable')]], filter, 'data-filter')}
        ${list.length ? `<div class="workbench">
          <div class="box rem-list">${ORDER.map((s) => { const g = shown.filter((x) => x.st === s); return g.length ? `<div class="rem-group"><h4>${esc(C.reminders.STATUS[s].label)} <span class="count">${g.length}</span></h4>${g.map((x) => `<button type="button" class="rem-item" data-id="${x.rem.id}" aria-current="${sel && x.rem.id === sel.rem.id}">
              <span class="t">${esc(x.v.course.title || x.v.course.code)}</span>${ui.reminderChip(x.st)}
              <span class="s">${esc(x.v.course.code || '')} · début ${esc(ui.fmt(x.v.course.start_date))}${x.v.course.start_time ? ' ' + esc(x.v.course.start_time) : ''}</span><span class="s">${x.st === 'envoye' ? 'envoyé' : 'pour le ' + esc(ui.fmt(x.rem.due_date))}</span>
            </button>`).join('')}</div>` : ''; }).join('') || ui.emptyState('Aucun rappel dans cette liste.', '')}</div>
          <div id="editor">${sel ? '' : ui.emptyState('Sélectionnez un rappel.', '')}</div>
        </div>` : ui.emptyState('Aucun rappel pour le moment.', `Les rappels sont créés automatiquement ${(S.settings.reminders && S.settings.reminders.prepareWindowDays) || 7} jours avant le début des cours, lors de la synchronisation.`)}`;
      el.addEventListener('click', (e) => {
        const t = e.target.closest('[data-filter]'); if (t) { T.navigate('rappels', { status: t.dataset.filter === 'actifs' ? '' : t.dataset.filter }); return; }
        const it = e.target.closest('.rem-item'); if (it) T.navigate('rappels', Object.assign({}, params, { id: it.dataset.id }));
      });
      if (sel) renderEditor(el.querySelector('#editor'), sel);
    },
  };

  async function claim(sel) {
    if (!T.can('edit') || !['open', 'resend_required'].includes(sel.rem.state)) return null;
    try { return await S.backend.claimReminder(sel.rem.id, false); } catch (e) { return null; }
  }

  function renderEditor(host, sel) {
    const { v, rem, st } = sel;
    const lang = T.pref('reminder.lang', 'multi');
    const msg = message(rem, v, lang);
    const ch = checks(v);
    const canSend = T.can('edit') && ['open', 'resend_required'].includes(rem.state);
    const claimedOther = rem.claimed_by && rem.claimed_by !== S.session.user.id && Date.now() - Date.parse(rem.claimed_at) < 20 * 60000;
    const c = v.course;
    host.innerHTML = `<div class="box editor">
      <div class="box-head"><div style="min-width:0"><h2 style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.title || c.code)}</h2>
        <div class="sub">${esc(c.code || '')} · ${esc(ui.fmtLong(c.start_date))}${c.start_time ? ' à ' + esc(c.start_time) : ''} · ${ui.enrollChip(v.enrollment)}</div></div>
        <div class="actions"><button class="btn small" type="button" data-course>${I('eye')}Fiche du cours</button></div></div>
      <div class="box-body">
        ${claimedOther ? `<div class="notice warn">${I('user')}<div>${esc(T.userName(rem.claimed_by))} traite ce rappel depuis ${esc(util.formatDayTime(rem.claimed_at))}. Coordonnez-vous avant d’envoyer.</div></div>` : ''}
        ${st === 'a_renvoyer' ? `<div class="notice bad">${I('warning')}<div><b>Le cours a changé après l’envoi du ${esc(util.formatDateTime(rem.sent_at))}</b> (${esc(C.reminders.reasonLabel(rem.resend_reasons))}). Le message ci-dessous reprend les nouvelles données ; l’envoi précédent reste dans l’historique.</div></div>` : ''}
        ${st === 'envoye' ? `<div class="notice">${I('check')}<div>Marqué comme envoyé le ${esc(util.formatDateTime(rem.sent_at))} par ${esc(T.userName(rem.sent_by))}. Toute modification importante du cours le fera repasser en « À renvoyer ».</div></div>` : ''}
        ${st === 'non_applicable' ? `<div class="notice">${I('info')}<div>Rappel non applicable${rem.note ? ' : ' + esc(rem.note) : ''}.</div></div>` : ''}
        <div class="checks">${ch.map(([ok, t]) => `<div class="${ok ? 'ok' : 'ko'}">${I(ok ? 'check' : 'warning', 'i-inline')}<span>${esc(t)}</span></div>`).join('')}</div>
        <div class="lang-tabs">${ui.tabs(LANGS.map(([k, l]) => [k, l]), lang, 'data-lang')}</div>
        <label class="field"><span>Objet</span><input class="subject" type="text" value="${esc(msg.subject)}" data-edit="subject"></label>
        <label class="field"><span>Message ${edits[rem.id] && edits[rem.id][lang] ? '<span class="tag">modifié</span>' : ''}</span><textarea class="body" data-edit="body" spellcheck="true" lang="${lang === 'multi' ? 'fr' : lang}">${esc(msg.body)}</textarea></label>
        ${msg.unresolved && msg.unresolved.length ? `<p class="warn-text">${I('warning', 'i-inline')}Variables inconnues retirées du modèle : ${esc(msg.unresolved.join(', '))}</p>` : ''}
        <div class="copybar">
          <button class="btn small" type="button" data-copy="subject">${I('copy')}Copier l’objet</button>
          <button class="btn small" type="button" data-copy="body">${I('copy')}Copier le message</button>
          <button class="btn small" type="button" data-copy="all">${I('copy')}Copier objet et message</button>
          ${edits[rem.id] && edits[rem.id][lang] ? `<button class="btn small quiet" type="button" data-regen>Régénérer depuis les données</button>` : ''}
          <span class="muted" style="font-size:12px;margin-left:auto">Copier ne marque pas le rappel comme envoyé.</span>
        </div>
      </div>
      ${canSend ? `<div class="sendbar"><button class="btn primary" type="button" data-sent ${claimedOther ? 'disabled' : ''}>${I('check')}Marquer comme envoyé</button><button class="btn" type="button" data-na>Non applicable</button><span class="hint">Le texte affiché (${esc(LANGS.find((x) => x[0] === lang)[1].toLowerCase())}) est conservé comme version envoyée.</span></div>`
        : rem.state === 'not_applicable' && T.can('edit') ? `<div class="sendbar"><button class="btn" type="button" data-reopen>Réactiver le rappel</button></div>` : ''}
    </div>`;

    if (canSend && !claimedOther && rem.claimed_by !== S.session.user.id) claim(sel);
    const subj = host.querySelector('[data-edit=subject]'), body = host.querySelector('[data-edit=body]');
    const keep = () => { (edits[rem.id] = edits[rem.id] || {})[lang] = { subject: subj.value, body: body.value }; };
    subj.addEventListener('input', keep); body.addEventListener('input', keep);

    host.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.lang) { T.setPref('reminder.lang', b.dataset.lang); renderEditor(host, sel); }
      if (b.hasAttribute('data-course')) T.openCourse(c.id, 'infos');
      if (b.hasAttribute('data-regen')) { delete edits[rem.id][lang]; renderEditor(host, sel); }
      if (b.dataset.copy) {
        const text = b.dataset.copy === 'subject' ? subj.value : b.dataset.copy === 'body' ? body.value : `${subj.value}\n\n${body.value}`;
        const r = await util.copyText(text);
        util.toast(r.ok ? 'Copié dans le presse-papiers. Pensez à « Marquer comme envoyé » après l’envoi.' : 'Copie impossible : sélectionnez le texte et utilisez Ctrl+C.', { type: r.ok ? '' : 'warn' });
        if (!r.ok) { (b.dataset.copy === 'subject' ? subj : body).select(); }
      }
      if (b.hasAttribute('data-sent')) {
        const ok = await util.confirm('Marquer comme envoyé', `Confirmez que le rappel « ${c.title || c.code} » a bien été envoyé aux participants. Le texte affiché sera conservé dans l’historique.`, 'Marquer comme envoyé');
        if (!ok) return;
        const res = await T.act('reminder', 'Rappel marqué comme envoyé.', (bk) => bk.markReminderSent(rem.id, rem.version, lang, subj.value, body.value));
        if (res) delete edits[rem.id];
      }
      if (b.hasAttribute('data-na')) {
        const r = await util.dialog({ title: 'Rappel non applicable', html: `<label class="field"><span>Motif (visible par l’équipe)</span><input type="text" name="note" maxlength="300" placeholder="ex. cours annulé, participants informés autrement" required></label>`, buttons: [{ value: 'cancel', label: 'Annuler' }, { value: 'ok', label: 'Confirmer', primary: true }], validate: (f) => (f.note.value.trim() ? null : 'Indiquez un motif.') });
        if (r.value === 'ok') await T.act('reminder', 'Rappel marqué non applicable.', (bk) => bk.setReminderState(rem.id, rem.version, 'not_applicable', r.data.get('note')));
      }
      if (b.hasAttribute('data-reopen')) await T.act('reminder', 'Rappel réactivé.', (bk) => bk.setReminderState(rem.id, rem.version, 'open', null));
    });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
