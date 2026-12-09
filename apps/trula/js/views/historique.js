/* Historique — audit log of staff actions and synchronization runs. */
(function (root) {
  'use strict';
  const T = root.Trula, C = root.TrulaCore, UP = root.UniPop, util = UP.util, ui = T.ui, I = ui.I, esc = ui.esc;
  const S = T.state;
  const ENTITY = {
    trula_course_ops: 'Suivi du cours', ops: 'Suivi du cours', trula_reminders: 'Rappel', reminders: 'Rappel', trula_course_changes: 'Modification', changes: 'Modification',
    trula_rattrapages: 'Rattrapage', rattrapages: 'Rattrapage', trula_certificates: 'Certificats', certificates: 'Certificats', trula_translations: 'Traduction',
    trula_templates: 'Modèle de message', one_settings: 'Paramètre', one_modules: 'Registre des modules', one_profiles: 'Utilisateur', one_buildings: 'Bâtiment', buildings: 'Bâtiment',
    one_rooms: 'Salle', rooms: 'Salle', one_building_aliases: 'Variante de bâtiment', buildingAliases: 'Variante de bâtiment', one_room_aliases: 'Variante de salle', roomAliases: 'Variante de salle', trula_tasks: 'Tâche', tasks: 'Tâche',
  };
  const ACTION = { insert: 'Création', create: 'Création', update: 'Modification', delete: 'Suppression', reminder_sent: 'Rappel marqué envoyé', reminder_state: 'Statut du rappel', draft: 'Brouillon', create_user: 'Compte créé', reset_password: 'Mot de passe réinitialisé' };
  const SKIP = new Set(['version', 'updated_at', 'updated_by', 'created_at', 'created_by', 'id', 'fingerprint', 'fingerprint_parts', 'sent_parts', 'sent_fingerprint', 'alias_key', 'claimed_by', 'claimed_at']);
  const val = (v) => (v == null || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v).slice(0, 80) : String(v).slice(0, 120));

  function changes(a) {
    if (!a.changes) return '';
    const entries = Object.entries(a.changes).filter(([k]) => !SKIP.has(k)).slice(0, 5);
    return entries.map(([k, v]) => (v && typeof v === 'object' && 'old' in v ? `<div><span class="muted">${esc(k)}</span> ${esc(val(v.old))} → <b>${esc(val(v.new))}</b></div>` : `<div><span class="muted">${esc(k)}</span> ${esc(val(v))}</div>`)).join('');
  }

  T.views.historique = {
    title: 'Historique',
    render(el, params) {
      const tab = params.tab || 'audit';
      el.innerHTML = `<div class="page-head"><h1>Historique</h1><span class="sub">Actions de l’équipe et synchronisations — non modifiable</span></div>
        ${ui.tabs([['audit', 'Journal des actions', null], ['sync', 'Synchronisations', (S.data.syncRuns || []).length]], tab, 'data-tab')}<div id="h"></div>`;
      el.addEventListener('click', (e) => { const t = e.target.closest('[data-tab]'); if (t) T.navigate('historique', { tab: t.dataset.tab }); const c = e.target.closest('[data-course]'); if (c) T.openCourse(+c.dataset.course, 'history'); });
      const host = el.querySelector('#h');
      if (tab === 'sync') { host.innerHTML = T.syncRunsTable(S.data.syncRuns || []); return; }
      if (!T.can('edit')) { host.innerHTML = ui.emptyState('Journal réservé aux gestionnaires et administrateurs.', 'L’historique de chaque cours reste visible dans sa fiche.'); return; }
      host.innerHTML = '<div class="loading"><span class="spinner"></span>Chargement du journal…</div>';
      S.backend.loadAudit(400).then((rows) => {
        const users = [...new Set(rows.map((r) => r.user_id).filter(Boolean))];
        const draw = (f) => {
          const list = rows.filter((r) => (!f.user || r.user_id === f.user) && (!f.entity || (ENTITY[r.entity] || r.entity) === f.entity));
          host.querySelector('tbody').innerHTML = list.map((a) => { const v = a.course_id ? T.course(+a.course_id) : null;
            return `<tr><td style="white-space:nowrap">${esc(util.formatDateTime(a.at))}</td><td>${esc(a.user_id ? T.userName(a.user_id) : 'Système')}</td><td>${esc(ACTION[a.action] || a.action)}</td><td>${esc(ENTITY[a.entity] || a.entity)}</td>
              <td>${v ? `<button class="row-link" type="button" data-course="${v.course.id}">${esc(v.course.code || v.course.id)}</button>` : '<span class="muted">—</span>'}</td><td style="font-size:12px">${changes(a)}</td></tr>`; }).join('') || `<tr><td colspan="6">${ui.emptyState('Aucune action enregistrée.', '')}</td></tr>`;
        };
        host.innerHTML = `<div class="toolbar"><select data-u>${ui.options(users.map((u) => [u, T.userName(u)]), '', 'Tous les utilisateurs')}</select><select data-e>${ui.options([...new Set(rows.map((r) => ENTITY[r.entity] || r.entity))].sort().map((x) => [x, x]), '', 'Tous les éléments')}</select><span class="muted" style="font-size:12px">${rows.length} dernières actions</span></div>
          <div class="box" style="overflow:auto"><table class="simple-table"><thead><tr><th>Date</th><th>Utilisateur</th><th>Action</th><th>Élément</th><th>Cours</th><th>Détail</th></tr></thead><tbody></tbody></table></div>`;
        const f = {};
        draw(f);
        host.addEventListener('change', (e) => { if (e.target.matches('[data-u]')) f.user = e.target.value; if (e.target.matches('[data-e]')) f.entity = e.target.value; draw(f); });
      }).catch((e) => { host.innerHTML = `<div class="notice bad">${I('warning')}<div>${esc(util.messageOf(e))}</div></div>`; });
    },
  };

  const RUN_TONE = { success: 'green', unchanged: '', failed: 'red', rejected: 'yellow' };
  T.syncRunsTable = function (runs) {
    if (!runs.length) return ui.emptyState('Aucune synchronisation enregistrée.', '');
    return `<div class="box" style="overflow:auto"><table class="simple-table"><thead><tr><th>Début</th><th>Déclenchement</th><th>Résultat</th><th>Source</th><th>UniPop retenus</th><th>Nouveaux</th><th>Mis à jour</th><th>Absents</th><th>Modifications</th><th>Détail</th></tr></thead><tbody>
      ${runs.map((r) => `<tr><td style="white-space:nowrap">${esc(util.formatDateTime(r.started_at))}</td><td>${esc({ cron: 'Planifiée', manual: 'Manuelle', retry: 'Relance', test: 'Test' }[r.trigger] || r.trigger)}${r.triggered_by ? `<br><span class="muted" style="font-size:12px">${esc(T.userName(r.triggered_by))}</span>` : ''}${r.forced ? ' ' + ui.chip('yellow', 'forcée') : ''}</td>
        <td>${ui.chip(RUN_TONE[r.status], T.syncStatusLabel(r.status))}${r.is_baseline ? ' ' + ui.chip('blue', 'référence initiale') : ''}</td>
        <td style="font-size:12px">${r.total_records != null ? `${r.total_records} enregistrements` : '—'}${r.http_status ? `<br>HTTP ${esc(r.http_status)}` : ''}</td>
        <td>${r.valid_records != null ? esc(r.valid_records) : '—'}${r.by_organizer && r.by_organizer['unipop-nordstad'] ? `<br><span class="muted" style="font-size:12px">dont Nordstad ${esc(r.by_organizer['unipop-nordstad'])}</span>` : ''}${r.invalid_records ? `<br><span class="warn-text" style="font-size:12px">${esc(r.invalid_records)} invalides</span>` : ''}${r.duplicate_ids ? `<br><span class="warn-text" style="font-size:12px">${esc(r.duplicate_ids)} doublons</span>` : ''}</td>
        <td>${esc(r.inserted || 0)}</td><td>${esc(r.updated || 0)}</td><td>${esc(r.missing || 0)}</td><td>${esc(r.changes_created || 0)}</td>
        <td style="font-size:12px;max-width:340px">${r.error ? `<span class="warn-text">${esc(r.error)}</span>` : ''}${r.derived && !r.derived.error ? `<span class="muted">rappels +${esc(r.derived.reminders_created || 0)}, tâches +${esc(r.derived.tasks_created || 0)} / −${esc(r.derived.tasks_closed || 0)}</span>` : ''}${r.derived && r.derived.error ? `<span class="warn-text">${esc(r.derived.error)}</span>` : ''}</td></tr>`).join('')}
    </tbody></table></div>`;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
