/* Course detail side panel: official data (read-only) next to TRULA operational data (editable). */
(function (root) {
  'use strict';
  const T = root.Trula, C = root.TrulaCore, UP = root.UniPop, util = UP.util, ui = T.ui, I = ui.I, esc = ui.esc;
  const S = T.state;
  let openId = null;

  T.openCourse = function (id, focus) {
    const v = T.course(id);
    if (!v) { util.toast('Cours introuvable (filtré hors du périmètre UniPop ou supprimé).', { type: 'warn' }); return; }
    openId = id;
    const c = v.course;
    const titleHtml = `<div class="code">${esc(c.code || '')} · n° ${esc(c.id)}${c.organizer === 'unipop-nordstad' ? ' · UniPop Nordstad' : ''}</div><h2>${esc(c.title || 'Intitulé non disponible')}</h2>
      <div class="chips" style="margin-top:6px">${c.source_status === 'missing' ? ui.chip('red', 'Absent de la source') : ui.chip('', C.workspace.TIMING_LABEL[v.timing])}${ui.suiviChip(v.ops.suivi)}${ui.enrollChip(v.enrollment)}${v.reminderStatus ? ui.reminderChip(v.reminderStatus) : ''}</div>`;
    const panel = ui.openPanel(c.title || c.code, body(v), { titleHtml, wide: true, onClose: () => { openId = null; } });
    wire(panel, v);
    loadHistory(panel, id);
    if (focus) { const sec = panel.querySelector(`[data-sec="${focus}"]`); if (sec) sec.scrollIntoView({ block: 'start' }); }
  };
  // Keep the open panel in sync after data reloads.
  T.on((why) => { if (why === 'data' && openId && ui.panel && !ui.panel.contains(document.activeElement && document.activeElement.closest('textarea,input,select'))) { const id = openId; const sc = ui.panel.querySelector('.panel-body').scrollTop; T.openCourse(id); if (ui.panel) ui.panel.querySelector('.panel-body').scrollTop = sc; } });

  const edit = () => T.can('edit');
  const dis = () => (edit() ? '' : 'disabled');

  function body(v) {
    const c = v.course, ops = v.ops;
    const staff = (S.data.profiles || []).filter((p) => p.active && p.role !== 'consultation');
    const loc = v.location;
    const roomsOf = (bid) => (S.data.rooms || []).filter((r) => r.building_id === bid && r.active !== false);
    const pre = c.future && c.future.preEnrollments;
    const reminder = v.reminder;
    return `
    <section class="panel-section" data-sec="source">
      <h3>Données officielles <span class="src">source UniPop — lecture seule</span></h3>
      <dl class="kv">
        <dt>Dates</dt><dd>${esc(ui.fmtLong(c.start_date))}${c.end_date !== c.start_date ? ` → ${esc(ui.fmtLong(c.end_date))}` : ''}</dd>
        <dt>Horaire</dt><dd>${esc(c.schedule_text || '') || '<span class="na">Non disponible</span>'}</dd>
        <dt>Formateur(s)</dt><dd>${esc(c.trainer_names || '') || '<span class="na">Non disponible</span>'}</dd>
        <dt>Inscriptions</dt><dd>${ui.enrollChip(v.enrollment)}</dd>
        <dt>Préinscriptions</dt><dd>${pre && pre.state === 'value' ? esc(pre.value) : '<span class="na">Non disponible</span> <span class="muted" style="font-size:12px">(champ absent de la source)</span>'}</dd>
        <dt>Lieu (source)</dt><dd>${esc([c.loc_name, c.room_source].filter(Boolean).join(' — ')) || '<span class="na">Non disponible</span>'}${c.loc_locality ? `<br><span class="muted">${esc([c.loc_street, c.loc_postal_code, c.loc_locality].filter(Boolean).join(', '))}</span>` : ''}</dd>
        <dt>Durée totale</dt><dd>${c.duration_lessons != null ? `${c.duration_lessons} leçons de 50 min` : '<span class="na">Non disponible</span>'}</dd>
        <dt>Tarif officiel</dt><dd>${c.fee != null ? esc(C.templates.money(c.fee, 'fr')) : '<span class="na">Non disponible</span>'}</dd>
        <dt>Catégorie / langue</dt><dd>${esc([T.CATEGORY[c.category] || c.category, c.language].filter(Boolean).join(' · '))}</dd>
        <dt>Présence source</dt><dd>${c.source_status === 'missing' ? `<span class="warn-text">Absent depuis le ${esc(util.formatDateTime(c.missing_since))} — à vérifier, ce n’est pas une annulation</span>` : `Vu le ${esc(util.formatDateTime(c.last_seen_at))}`}</dd>
        ${c.registration_url ? `<dt>Inscription en ligne</dt><dd><a href="${esc(c.registration_url)}" target="_blank" rel="noopener noreferrer">${esc(c.registration_url)} ${I('external', 'i-inline')}</a></dd>` : ''}
      </dl>
    </section>

    <section class="panel-section" data-sec="ops">
      <h3>Suivi opérationnel <span class="src">saisie TRULA</span></h3>
      <form data-form="ops">
        <div class="form-grid">
          <label class="field"><span>Suivi</span><select name="suivi" ${dis()}>${ui.options(Object.entries(C.workspace.SUIVI), ops.suivi, 'Aucun')}</select></label>
          <label class="field"><span>Responsable</span><select name="responsable_id" ${dis()}>${ui.options(staff.map((p) => [p.user_id, p.display_name]), ops.responsable_id, 'Personne')}</select></label>
          <label class="field full"><span>Remarques</span><textarea name="remarks" maxlength="4000" ${dis()}>${esc(ops.remarks || '')}</textarea></label>
        </div>
        <div class="form-actions"><span class="hint">${ops.updated_at ? `Modifié par ${esc(T.userName(ops.updated_by))} le ${esc(util.formatDateTime(ops.updated_at))}` : 'Aucune saisie pour ce cours.'}</span>${edit() ? '<button class="btn primary small" type="submit">Enregistrer</button>' : ''}</div>
      </form>
    </section>

    <section class="panel-section" data-sec="location">
      <h3>Bâtiment et salle</h3>
      <dl class="kv">
        <dt>Bâtiment</dt><dd>${loc.buildingRecord ? `${esc(loc.buildingRecord.display_name)}${loc.building.via === 'manual' ? ' <span class="tag">attribution manuelle</span>' : ''}` : statusText(loc.building.status, c.loc_name)}</dd>
        <dt>Salle</dt><dd>${loc.roomRecord ? `${esc(loc.roomRecord.display_name)}${loc.room.via === 'manual' ? ' <span class="tag">attribution manuelle</span>' : loc.room.via === 'code' ? ' <span class="tag">par code de salle</span>' : ''}` : statusText(loc.room.status, c.room_source)}</dd>
      </dl>
      ${edit() ? `<details style="margin-top:8px"><summary style="cursor:pointer;font-size:13px;color:var(--turq-ink)">Attribuer manuellement pour ce cours</summary>
        <form data-form="override" class="form-grid" style="margin-top:8px">
          <label class="field"><span>Bâtiment</span><select name="building_override_id">${ui.options(S.data.buildings.filter((b) => b.active !== false).map((b) => [b.id, b.display_name]), ops.building_override_id, 'Selon la source')}</select></label>
          <label class="field"><span>Salle</span><select name="room_override_id">${ui.options((S.data.rooms || []).filter((r) => r.active !== false).map((r) => [r.id, `${T.buildingName(r.building_id)} — ${r.display_name}`]), ops.room_override_id, 'Selon la source')}</select></label>
          <div class="form-actions full"><span class="hint">La source officielle reste prioritaire pour les autres cours. Pour une correspondance durable, créez un alias dans Bâtiments et salles.</span><button class="btn small" type="submit">Appliquer</button></div>
        </form></details>` : ''}
      ${loc.building.status !== 'matched' || (loc.room.status !== 'matched' && loc.room.status !== 'missing') ? `<p style="margin-top:8px"><a href="#/batiments?tab=unmapped">Voir les lieux non associés</a></p>` : ''}
    </section>

    <section class="panel-section" data-sec="infos">
      <h3>Informations pratiques (participants)</h3>
      ${c.renseignements ? infoBlock(v) : '<p class="na">Aucune information complémentaire dans la source.</p>'}
    </section>

    <section class="panel-section" data-sec="rappel">
      <h3>Rappel${reminder ? ` <span class="src">révision ${reminder.revision}</span>` : ''}<span class="actions">${reminder ? `<button class="btn small" type="button" data-go-reminder="${reminder.id}">${I('mail')}Ouvrir le rappel</button>` : ''}</span></h3>
      ${reminder ? `<dl class="kv"><dt>Statut</dt><dd>${ui.reminderChip(v.reminderStatus)}</dd><dt>À envoyer le</dt><dd>${esc(ui.fmtLong(reminder.due_date))}</dd>
        ${reminder.sent_at ? `<dt>Dernier envoi</dt><dd>${esc(util.formatDateTime(reminder.sent_at))} par ${esc(T.userName(reminder.sent_by))}</dd>` : ''}
        ${reminder.resend_reasons && reminder.resend_reasons.length ? `<dt>À renvoyer car</dt><dd>${esc(C.reminders.reasonLabel(reminder.resend_reasons))} a changé</dd>` : ''}
        ${reminder.note ? `<dt>Note</dt><dd>${esc(reminder.note)}</dd>` : ''}</dl>`
        : `<p class="muted">${C.dates.diffDays(S.today, c.start_date) > 0 ? `Le rappel sera créé automatiquement ${esc((S.settings.reminders && S.settings.reminders.prepareWindowDays) || 7)} jours avant le début et sera à envoyer le ${esc(ui.fmtLong(C.reminders.dueDate(c.start_date, (S.settings.reminders && S.settings.reminders.leadDays) || 2)))}.` : 'Pas de rappel pour ce cours (déjà commencé lors de la mise en service ou annulé).'}</p>`}
    </section>

    <section class="panel-section" data-sec="changes">
      <h3>Modifications détectées<span class="actions">${v.unackedChanges.length && edit() ? `<button class="btn small" type="button" data-ack>Prendre connaissance (${v.unackedChanges.length})</button>` : ''}</span></h3>
      ${v.changes.length ? `<ul class="timeline">${v.changes.slice(0, 12).map((x) => `<li class="${x.requires_ack && !x.ack_at ? 'warn' : 'src'}"><div><b>${esc(x.label)}</b> ${ui.impactChip(x.impact)} <span class="when">${esc(util.formatDateTime(x.detected_at))}</span></div>
          ${x.previous_value || x.new_value ? `<div class="diff"><span class="muted">Ancien</span><span class="old">${esc(x.previous_value || '—')}</span><span class="muted">Nouveau</span><span class="new">${esc(x.new_value || '—')}</span></div>` : ''}
          ${x.ack_at ? `<div class="when">Pris en compte par ${esc(T.userName(x.ack_by))}${x.reason_code ? ' — ' + esc(C.workflows.REASONS[x.reason_code]) : ''}</div>` : ''}</li>`).join('')}</ul>` : '<p class="muted">Aucune modification depuis la mise en service.</p>'}
    </section>

    <section class="panel-section" data-sec="rattrapages">
      <h3>Rattrapages<span class="actions">${edit() ? `<button class="btn small" type="button" data-new-ratt>${I('plus')}Nouveau rattrapage</button>` : ''}</span></h3>
      ${v.rattrapages.length ? `<table class="simple-table"><thead><tr><th>Séance d’origine</th><th>Remplacement</th><th>Statut</th></tr></thead><tbody>${v.rattrapages.map((r) => `<tr class="clickable" data-ratt="${r.id}"><td>${esc(ui.fmt(r.original_date))}</td><td>${r.replacement_date ? esc(ui.fmt(r.replacement_date)) + (r.replacement_time ? ' ' + esc(r.replacement_time) : '') : '<span class="na">À fixer</span>'}</td><td>${ui.rattChip(r.status)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Aucun rattrapage.</p>'}
    </section>

    <section class="panel-section" data-sec="certificats">
      <h3>Certificats</h3>
      <div class="chips">${ui.certChip(v.certificate)}<span class="chip plain">Présences : ${esc(C.workflows.ATTENDANCE[v.certificate.attendance.status])}${v.certificate.attendance.origin === 'manual' ? ` (confirmation manuelle de ${esc(T.userName(v.certificate.attendance.by))})` : v.certificate.attendance.origin === 'source' ? ' (source officielle)' : ''}</span></div>
      ${v.certificate.blockers.length ? `<p class="warn-text" style="margin-top:6px">${I('warning', 'i-inline')}${esc(v.certificate.blockers.map((b) => b.label).join(', '))}</p>` : ''}
      <p style="margin-top:8px"><a href="#/certificats">Gérer dans Certificats</a></p>
    </section>

    <section class="panel-section" data-sec="history">
      <h3>Historique du cours</h3>
      <div data-history><div class="loading"><span class="spinner"></span>Chargement…</div></div>
    </section>`;
  }

  function statusText(status, src) {
    if (status === 'missing') return '<span class="na">Non disponible</span>';
    if (status === 'ambiguous') return `<span class="warn-text">${I('warning', 'i-inline')}« ${esc(src || '')} » correspond à plusieurs lieux — à préciser</span>`;
    if (status === 'building_unresolved') return `<span class="muted">${esc(src || '')} (bâtiment non associé)</span>`;
    return `<span class="warn-text">${I('warning', 'i-inline')}« ${esc(src || '')} » n’est associé à aucun lieu connu</span>`;
  }

  function infoBlock(v) {
    const c = v.course, ops = v.ops;
    const reviewed = ops.material_reviewed_hash === c.renseignements_hash && ops.material_status;
    const tr = (lang) => v.translations[lang];
    const trStatus = (lang) => { const t = tr(lang); if (!t) return ui.chip('yellow', 'À traduire'); if (t.source_hash !== c.renseignements_hash) return ui.chip('red', 'Texte source modifié — à revoir'); return t.status === 'approved' ? ui.chip('green', 'Approuvée') : ui.chip('', 'Brouillon'); };
    return `<div class="quote">${esc(c.renseignements)}</div>
      <p class="muted" style="font-size:12px;margin-top:4px">Texte original de la source, affiché tel quel pour vérification. Le tarif officiel (${c.fee != null ? esc(C.templates.money(c.fee, 'fr')) : 'non disponible'}) n’est jamais confondu avec des frais de matériel.</p>
      ${v.amounts.length ? `<div class="notice ${reviewed ? '' : 'warn'}" style="margin-top:8px">${I(reviewed ? 'check' : 'warning')}<div>Montant mentionné dans le texte : <b>${esc(v.amounts.map((a) => C.templates.money(a, 'fr')).join(', '))}</b>. ${reviewed ? (ops.material_status === 'approved' ? `Frais de matériel validés : ${esc(C.templates.money(ops.material_cost_amount, 'fr'))}.` : 'Vérifié : pas de frais à communiquer séparément.') : 'À vérifier avant de l’indiquer comme frais de matériel.'}</div></div>` : ''}
      <form data-form="material" class="form-grid" style="margin-top:8px">
        <label class="field"><span>Frais de matériel à communiquer</span><select name="material_status" ${dis()}>${ui.options([['none', 'Aucun (texte informatif)'], ['approved', 'Oui, montant validé']], ops.material_reviewed_hash === c.renseignements_hash ? ops.material_status : '', 'Non vérifié')}</select></label>
        <label class="field"><span>Montant (€)</span><input name="material_cost_amount" type="number" min="0" step="0.5" value="${ops.material_cost_amount != null ? esc(ops.material_cost_amount) : ''}" ${dis()}></label>
        <label class="field full"><span>Précision (FR)</span><input name="note_fr" type="text" maxlength="160" value="${esc((ops.material_cost_note || {}).fr || '')}" placeholder="ex. à régler au formateur" ${dis()}></label>
        <label class="field"><span>Précision (DE)</span><input name="note_de" type="text" maxlength="160" value="${esc((ops.material_cost_note || {}).de || '')}" ${dis()}></label>
        <label class="field"><span>Précision (EN)</span><input name="note_en" type="text" maxlength="160" value="${esc((ops.material_cost_note || {}).en || '')}" ${dis()}></label>
        ${edit() ? '<div class="form-actions full"><button class="btn small" type="submit">Enregistrer la vérification</button></div>' : ''}
      </form>
      ${['de', 'en'].map((lang) => `<form data-form="tr" data-lang="${lang}" style="margin-top:10px">
        <label class="field"><span style="display:flex;gap:8px;align-items:center">Version ${lang === 'de' ? 'allemande' : 'anglaise'} pour les communications ${trStatus(lang)}</span>
        <textarea name="text" maxlength="6000" ${dis()} placeholder="Traduction validée par l’équipe (aucune traduction automatique).">${esc(tr(lang) ? tr(lang).text : '')}</textarea></label>
        ${edit() ? `<div class="form-actions"><span class="hint">Sans traduction approuvée, le texte français est repris avec la mention « texte original en français ».</span><button class="btn small" type="submit" value="draft">Brouillon</button><button class="btn small primary" type="submit" value="approved">Approuver</button></div>` : ''}
      </form>`).join('')}`;
  }

  function wire(panel, v) {
    const c = v.course, ops = v.ops;
    panel.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target, kind = f.dataset.form;
      const fd = new FormData(f);
      if (kind === 'ops') await T.act('ops', 'Suivi enregistré.', (b) => b.saveOps(c.id, ops.version || 0, { suivi: fd.get('suivi') || null, responsable_id: fd.get('responsable_id') || null, remarks: fd.get('remarks') || '' }));
      if (kind === 'override') await T.act('ops', 'Attribution enregistrée.', (b) => b.saveOps(c.id, ops.version || 0, { building_override_id: fd.get('building_override_id') || null, room_override_id: fd.get('room_override_id') || null }));
      if (kind === 'material') {
        const st = fd.get('material_status') || null;
        const amt = fd.get('material_cost_amount');
        if (st === 'approved' && (amt === '' || !(+amt >= 0))) { util.toast('Indiquez le montant validé.', { type: 'warn' }); return; }
        await T.act('ops', 'Vérification enregistrée.', (b) => b.saveOps(c.id, ops.version || 0, { material_status: st, material_cost_amount: st === 'approved' ? +amt : null, material_cost_note: { fr: fd.get('note_fr') || '', de: fd.get('note_de') || '', en: fd.get('note_en') || '' } }));
      }
      if (kind === 'tr') {
        const lang = f.dataset.lang, text = String(fd.get('text') || '').trim();
        if (!text) { util.toast('Saisissez la traduction.', { type: 'warn' }); return; }
        const cur = v.translations[lang];
        const status = e.submitter && e.submitter.value === 'approved' ? 'approved' : 'draft';
        await T.act('translation', status === 'approved' ? 'Traduction approuvée.' : 'Brouillon enregistré.', (b) => b.saveTranslation(c.id, lang, cur ? cur.version : 0, { text, status, source_hash: c.renseignements_hash }));
      }
    });
    panel.addEventListener('click', async (e) => {
      const b = e.target.closest('button,tr[data-ratt]'); if (!b) return;
      if (b.dataset.goReminder) { ui.closePanel(true); T.navigate('rappels', { id: b.dataset.goReminder }); }
      if (b.hasAttribute('data-ack')) T.ackDialog(v.unackedChanges.map((x) => x.id));
      if (b.hasAttribute('data-new-ratt')) T.editRattrapage(null, c.id);
      if (b.dataset.ratt) T.editRattrapage(+b.dataset.ratt);
    });
  }

  async function loadHistory(panel, id) {
    const host = panel.querySelector('[data-history]');
    try {
      const h = await S.backend.loadCourseHistory(id);
      if (!ui.panel || openId !== id) return;
      const items = [];
      for (const x of h.changes) items.push({ at: x.detected_at, cls: 'src', html: `<b>Source :</b> ${esc(x.label)} — ${esc(x.previous_value || '—')} → ${esc(x.new_value || '—')}` });
      for (const x of h.versions) items.push({ at: x.sent_at, cls: 'act', html: `<b>Rappel marqué comme envoyé</b> (${esc(x.language_mode === 'multi' ? 'trilingue' : x.language_mode.toUpperCase())}, révision ${esc(x.revision)}) par ${esc(T.userName(x.sent_by))}<details><summary style="cursor:pointer;color:var(--turq-ink);font-size:12px">Texte envoyé</summary><div class="quote">${esc(x.subject)}\n\n${esc(x.body)}</div></details>` });
      for (const x of h.audit) {
        if (x.entity === 'trula_reminders' || x.entity === 'reminders') continue;
        items.push({ at: x.at, cls: 'act', html: `<b>${esc(auditLabel(x))}</b> par ${esc(T.userName(x.user_id) || 'synchronisation')}${x.changes && Object.keys(x.changes).length ? `<div class="when">${esc(Object.keys(x.changes).filter((k) => !/^(id|course_id|version)$/.test(k)).slice(0, 6).join(', '))}</div>` : ''}` });
      }
      items.sort((a, b) => String(b.at).localeCompare(String(a.at)));
      host.innerHTML = items.length ? `<ul class="timeline">${items.slice(0, 60).map((i) => `<li class="${i.cls}"><div class="when">${esc(util.formatDateTime(i.at))}</div><div>${i.html}</div></li>`).join('')}</ul>` : '<p class="muted">Aucun événement enregistré.</p>';
    } catch (e) { host.innerHTML = `<p class="warn-text">Historique indisponible : ${esc(util.messageOf(e))}</p>`; }
  }
  const ENTITY = { trula_course_ops: 'Suivi opérationnel', ops: 'Suivi opérationnel', trula_rattrapages: 'Rattrapage', rattrapages: 'Rattrapage', trula_certificates: 'Certificats', certificates: 'Certificats', trula_translations: 'Traduction', trula_course_changes: 'Modification prise en compte', trula_tasks: 'Tâche' };
  function auditLabel(x) { const e = ENTITY[x.entity] || x.entity; return x.action === 'insert' || x.action === 'create' ? `${e} — création` : x.action === 'delete' ? `${e} — suppression` : `${e} — mise à jour`; }
})(typeof globalThis !== 'undefined' ? globalThis : this);
