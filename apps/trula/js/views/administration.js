/* Administration — synchronization, settings, templates, module registry, users, system checks. */
(function (root) {
  'use strict';
  const T = root.Trula, C = root.TrulaCore, UP = root.UniPop, util = UP.util, ui = T.ui, I = ui.I, esc = ui.esc;
  const S = T.state;
  const admin = () => T.can('admin');
  const dis = () => (admin() ? '' : 'disabled');
  const setting = (key) => (S.data.settings || []).find((s) => s.key === key) || null;

  T.views.administration = {
    title: 'Administration',
    render(el, params) {
      const tab = params.tab || 'sync';
      el.innerHTML = `<div class="page-head"><h1>Administration</h1><span class="sub">${admin() ? 'Administrateur' : 'Consultation des réglages — modifications réservées aux administrateurs'}</span></div>
        ${ui.tabs([['sync', 'Synchronisation'], ['settings', 'Paramètres'], ['templates', 'Modèles de messages'], ['modules', 'Registre des modules'], ['users', 'Utilisateurs'], ['system', 'Système']], tab, 'data-tab')}<div id="a"></div>`;
      el.addEventListener('click', (e) => { const t = e.target.closest('[data-tab]'); if (t) T.navigate('administration', { tab: t.dataset.tab }); });
      const host = el.querySelector('#a');
      ({ sync, settings, templates, modules, users, system }[tab] || sync)(host);
    },
  };

  /* ---------------- Synchronization ---------------- */
  function sync(host) {
    const runs = S.data.syncRuns || [];
    const last = runs[0], ok = T.lastSuccess();
    const demo = S.backend.mode === 'demo';
    const orgs = (ok && ok.organizer_stats) || [];
    const allow = S.settings.organizers || C.mapping.DEFAULT_ORGANIZERS;
    host.innerHTML = `
      <div class="dash" style="margin-bottom:16px"><section class="box"><div class="box-head"><h2>État</h2></div><div class="box-body">
        <dl class="kv"><dt>Source officielle</dt><dd>${esc(S.settings.sourceUrl)}</dd>
          <dt>Dernière réussite</dt><dd>${ok ? esc(util.formatDateTime(ok.finished_at || ok.started_at)) : '<span class="na">Jamais</span>'}</dd>
          <dt>Dernière tentative</dt><dd>${last ? `${esc(util.formatDateTime(last.finished_at || last.started_at))} — ${ui.chip(last.status === 'success' ? 'green' : last.status === 'failed' ? 'red' : last.status === 'rejected' ? 'yellow' : '', T.syncStatusLabel(last.status))}` : '—'}</dd>
          ${last && last.error ? `<dt>Message</dt><dd class="warn-text">${esc(last.error)}</dd>` : ''}
          <dt>Planification</dt><dd>${demo ? 'Démonstration : synchronisations simulées' : 'Quotidienne (pg_cron → Edge Function trula-sync), voir le guide d’installation'}</dd></dl>
        <div class="form-actions" style="justify-content:flex-start;margin-top:12px">
          ${T.can('edit') ? `<button class="btn primary" type="button" data-run>${I('sync')}${demo ? 'Simuler une synchronisation' : 'Relancer la synchronisation'}</button>` : ''}
          ${admin() && last && last.status === 'rejected' ? `<button class="btn danger" type="button" data-force>Appliquer malgré l’alerte</button>` : ''}
          ${demo && T.can('edit') ? `<button class="btn" type="button" data-fail>Simuler une panne de la source</button>` : ''}
          <button class="btn quiet" type="button" data-tasks ${T.can('edit') ? '' : 'disabled'}>Recalculer rappels et tâches</button>
        </div></div></section>
        <section class="box"><div class="box-head"><h2>Organisations retenues</h2><span class="sub">liste d’autorisation centrale</span></div><div class="box-body">
          <ul style="margin:0 0 10px;padding-left:18px">${allow.map((o) => `<li><b>${esc(o.label || o)}</b>${o.codes && o.codes.length ? ` — codes ${esc(o.codes.join(', '))}` : ''}${o.codePattern ? ` — code ${esc(o.codePattern)}` : ''}${o.namePatterns && o.namePatterns.length ? ` — nom contenant ${esc(o.namePatterns.join(' + '))}` : ''}</li>`).join('')}</ul>
          <p class="muted" style="font-size:12.5px">Appliquée avant tout enregistrement : les cours des autres organismes ne sont ni stockés ni comptés.</p>
          ${orgs.length ? `<details><summary style="cursor:pointer;color:var(--turq-ink);font-size:13px">Organisations vues dans la source lors de la dernière synchronisation (${orgs.length})</summary>
            <table class="simple-table" style="margin-top:6px"><thead><tr><th>Code</th><th>Nom</th><th>Enreg.</th><th>Retenue</th></tr></thead><tbody>${orgs.map((o) => `<tr><td><code>${esc(JSON.stringify(o.code))}</code></td><td>${esc(o.name)}</td><td>${esc(o.count)}</td><td>${o.organizer ? ui.chip('green', o.organizer) : '<span class="muted">non</span>'}</td></tr>`).join('')}</tbody></table></details>` : ''}
          ${admin() ? `<details style="margin-top:8px"><summary style="cursor:pointer;color:var(--turq-ink);font-size:13px">Modifier la liste d’autorisation (JSON)</summary><form data-allow style="margin-top:6px"><textarea name="v" style="min-height:160px;font-family:Consolas,monospace;font-size:12px">${esc(JSON.stringify(allow, null, 2))}</textarea><div class="form-actions"><button class="btn small" type="submit">Enregistrer</button></div></form></details>` : ''}
        </div></section></div>
      <h2 class="section-title">Dernières synchronisations</h2>${T.syncRunsTable(runs)}`;
    host.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-run')) await runSync({});
      if (b.hasAttribute('data-force') && await util.confirm('Appliquer malgré l’alerte', 'La source contient beaucoup moins de cours que d’habitude. Appliquez uniquement si vous avez vérifié que c’est normal (fin d’année scolaire, nettoyage du catalogue…). Les cours absents seront marqués « absents de la source », sans suppression.', 'Appliquer', true)) await runSync({ force: true });
      if (b.hasAttribute('data-fail')) await runSync({ simulateFailure: true });
      if (b.hasAttribute('data-tasks')) await T.act('sync', 'Rappels et tâches recalculés.', (bk) => bk.requestSync({ mode: 'tasks' }));
    });
    const f = host.querySelector('[data-allow]');
    if (f) f.addEventListener('submit', async (e) => {
      e.preventDefault();
      let v; try { v = JSON.parse(f.v.value); } catch (err) { return util.toast('JSON invalide.', { type: 'error' }); }
      const bad = !Array.isArray(v) || !v.length || v.some((o) => !o || !o.id || (!(o.codes && o.codes.length) && !o.codePattern && !(o.namePatterns && o.namePatterns.length)));
      if (bad) return util.toast('Chaque entrée doit avoir un id et au moins un code, un motif de code ou des motifs de nom.', { type: 'error' });
      for (const o of v) for (const p of [o.codePattern, ...(o.namePatterns || [])].filter(Boolean)) { try { new RegExp(p); } catch (err) { return util.toast(`Motif invalide : ${p}`, { type: 'error' }); } }
      const cur = setting('source.organizers');
      await T.act('setting', 'Liste d’autorisation enregistrée. Elle s’applique dès la prochaine synchronisation.', (bk) => bk.saveSetting('source.organizers', cur ? cur.version : 0, v));
    });
  }

  async function runSync(opts) {
    const res = await T.act('sync', null, (bk) => bk.requestSync(opts));
    if (!res) return;
    const msg = res.status === 'success' ? `Synchronisation réussie : ${res.inserted || 0} nouveaux, ${res.updated || 0} mis à jour, ${res.changes_created || 0} modifications.`
      : res.status === 'unchanged' ? 'Synchronisation réussie : aucune modification dans la source.'
      : res.status === 'rejected' ? 'Synchronisation refusée : ' + (res.error || '') : 'Échec : ' + (res.error || 'erreur inconnue') + ' Les données précédentes sont conservées.';
    util.toast(msg, { type: res.status === 'success' || res.status === 'unchanged' ? '' : 'error', duration: 9000 });
  }

  /* ---------------- Settings ---------------- */
  function settings(host) {
    const s = S.settings;
    const g = Object.assign({}, C.sync.GUARDS, s.guards || {});
    const r = Object.assign({}, C.reminders.DEFAULTS, s.reminders || {});
    const t = Object.assign({}, C.tasks.DEFAULTS, C.workspace.DEFAULTS, s.tasks || {});
    const e = Object.assign({}, C.enrollment.DEFAULTS, s.enrollment || {});
    const n = (name, v, min, max, step) => `<input type="number" name="${name}" value="${esc(v)}" min="${min}" max="${max}" step="${step || 1}" required ${dis()}>`;
    host.innerHTML = `<form data-s class="box"><div class="box-body">
      <div class="form-grid">
        <h3 class="section-title full">Rappels</h3>
        <label class="field"><span>Envoi : jours avant le début (J−n)</span>${n('leadDays', r.leadDays, 0, 30)}<small>Par défaut 2 : un cours du vendredi est à rappeler le mercredi.</small></label>
        <label class="field"><span>Création du rappel : jours avant le début</span>${n('prepareWindowDays', r.prepareWindowDays, 0, 60)}<small>Le rappel apparaît « À préparer » dès cette date.</small></label>
        <h3 class="section-title full">Couleurs des inscriptions</h3>
        <label class="field"><span>Rouge jusqu’à (inclus)</span>${n('lowMax', e.lowMax, 0, 50)}<small>Au-delà : jaune ; capacité atteinte : vert ; dépassée : surréservé.</small></label>
        <label class="field"><span>Indicateur « Inscriptions faibles » : horizon (jours)</span>${n('lowEnrollmentHorizonDays', t.lowEnrollmentHorizonDays, 1, 365)}</label>
        <h3 class="section-title full">Tâches</h3>
        <label class="field"><span>Lieux manquants : cours des n prochains jours</span>${n('locationWindowDays', t.locationWindowDays, 1, 120)}</label>
        <label class="field"><span>Frais et traductions : vérifier n jours avant</span>${n('reviewWindowDays', t.reviewWindowDays, 1, 120)}</label>
        <label class="field"><span>Présences : cours terminés depuis moins de n jours</span>${n('attendanceLookbackDays', t.attendanceLookbackDays, 7, 730)}</label>
        <h3 class="section-title full">Contrôles de la synchronisation</h3>
        <label class="field"><span>Baisse maximale tolérée du nombre de cours (%)</span>${n('maxDropPct', Math.round(g.maxDropRatio * 100), 5, 90)}</label>
        <label class="field"><span>Contrôle actif à partir de n cours</span>${n('minPreviousForRatio', g.minPreviousForRatio, 1, 1000)}</label>
      </div>
      ${admin() ? '<div class="form-actions"><span class="hint">Les nouvelles valeurs s’appliquent immédiatement aux rappels et tâches recalculés.</span><button class="btn primary" type="submit">Enregistrer les paramètres</button></div>' : ''}
    </div></form>`;
    const f = host.querySelector('[data-s]');
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const v = (k) => +f[k].value;
      if (v('prepareWindowDays') < v('leadDays')) return util.toast('La création du rappel doit précéder (ou égaler) son envoi.', { type: 'warn' });
      const save = [
        ['reminders', { leadDays: v('leadDays'), prepareWindowDays: v('prepareWindowDays') }],
        ['enrollment.thresholds', { lowMax: v('lowMax') }],
        ['tasks', { locationWindowDays: v('locationWindowDays'), reviewWindowDays: v('reviewWindowDays'), attendanceLookbackDays: v('attendanceLookbackDays') }],
        ['dashboard', { lowEnrollmentHorizonDays: v('lowEnrollmentHorizonDays') }],
        ['source.guards', { minPreviousForRatio: v('minPreviousForRatio'), maxDropRatio: v('maxDropPct') / 100, maxInvalidRatio: g.maxInvalidRatio }],
      ];
      await T.act('setting', 'Paramètres enregistrés.', async (bk) => { for (const [key, val] of save) { const cur = setting(key); if (!cur || JSON.stringify(cur.value) !== JSON.stringify(val)) await bk.saveSetting(key, cur ? cur.version : 0, val); } });
    });
  }

  /* ---------------- Templates ---------------- */
  function templates(host) {
    const kind = T.pref('admin.tplKind', 'reminder'), lang = T.pref('admin.tplLang', 'fr');
    const stored = S.templates[kind] && S.templates[kind][lang];
    const def = C.templates.DEFAULT_TEMPLATES[kind][lang];
    const cur = stored || def;
    const sample = S.ws.views.find((v) => v.reminder && v.course.renseignements) || S.ws.views.find((v) => v.timing === 'a_venir') || S.ws.views[0];
    host.innerHTML = `<div class="toolbar"><div class="btn-group">${[['reminder', 'Rappel'], ['rattrapage', 'Rattrapage']].map(([k, l]) => `<button class="btn small" type="button" data-kind="${k}" aria-pressed="${k === kind}">${l}</button>`).join('')}</div>
        <div class="btn-group">${[['fr', 'Français'], ['de', 'Deutsch'], ['en', 'English']].map(([k, l]) => `<button class="btn small" type="button" data-lang="${k}" aria-pressed="${k === lang}">${l}</button>`).join('')}</div>
        <span class="muted" style="font-size:12px">${stored ? `Modèle personnalisé (version ${esc(stored.version)})` : 'Modèle par défaut'}</span></div>
      <div class="dash"><form class="box" data-t><div class="box-body">
        <label class="field"><span>Objet</span><input name="subject" maxlength="300" value="${esc(cur.subject)}" ${dis()}></label>
        <label class="field"><span>Message</span><textarea name="body" style="min-height:420px;font-family:Consolas,monospace;font-size:12.5px" ${dis()}>${esc(cur.body)}</textarea></label>
        <p class="muted" style="font-size:12px">Syntaxe : <code>{{variable}}</code> ; bloc affiché seulement si la variable a une valeur : <code>{{#variable}} … {{/variable}}</code>. Les lignes vides et titres sans contenu sont retirés automatiquement.</p>
        ${admin() ? `<div class="form-actions">${stored ? '<button class="btn quiet" type="button" data-default>Rétablir le modèle par défaut</button>' : ''}<button class="btn primary" type="submit">Enregistrer le modèle</button></div>` : ''}
      </div></form>
      <div style="display:grid;gap:16px"><section class="box"><div class="box-head"><h2>Variables</h2></div><div class="box-body" style="display:flex;flex-wrap:wrap;gap:6px">${C.templates.VARIABLES.map((v) => `<button class="btn small" type="button" data-var="${v}" ${dis()}>${esc(v)}</button>`).join('')}</div></section>
        <section class="box"><div class="box-head"><h2>Aperçu</h2><span class="sub">${sample ? esc(sample.course.code + ' — ' + (sample.course.title || '')) : ''}</span><div class="actions"><button class="btn small" type="button" data-preview>Actualiser</button></div></div><div class="box-body"><div class="quote" data-out style="max-height:420px;overflow:auto"></div></div></section></div></div>`;
    const f = host.querySelector('[data-t]');
    const out = host.querySelector('[data-out]');
    const preview = () => {
      if (!sample) { out.textContent = 'Aucun cours disponible pour l’aperçu.'; return; }
      const tpl = { [kind]: { [lang]: { subject: f.subject.value, body: f.body.value } } };
      const ctx = { course: sample.course, location: sample.location, ops: sample.ops, translations: sample.translations };
      if (kind === 'rattrapage') ctx.rattrapage = { original_date: C.dates.addDays(sample.course.start_date, 7), replacement_date: C.dates.addDays(sample.course.start_date, 14), replacement_time: sample.course.start_time };
      const m = C.templates.compose(kind, ctx, lang, tpl);
      out.textContent = `${m.subject}\n\n${m.body}${m.unresolved.length ? `\n\n[Variables inconnues retirées : ${m.unresolved.join(', ')}]` : ''}`;
    };
    preview();
    host.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.kind) { T.setPref('admin.tplKind', b.dataset.kind); T.refreshView(); }
      if (b.dataset.lang) { T.setPref('admin.tplLang', b.dataset.lang); T.refreshView(); }
      if (b.dataset.var) { const ta = f.body; const p = ta.selectionStart; ta.value = ta.value.slice(0, p) + `{{${b.dataset.var}}}` + ta.value.slice(ta.selectionEnd); ta.focus(); preview(); }
      if (b.hasAttribute('data-preview')) preview();
      if (b.hasAttribute('data-default') && await util.confirm('Rétablir le modèle par défaut', 'Le modèle personnalisé sera remplacé par le texte par défaut.', 'Rétablir')) {
        await T.act('template', 'Modèle par défaut rétabli.', (bk) => bk.saveTemplate(kind, lang, stored.version, def.subject, def.body));
      }
    });
    f.addEventListener('input', util.debounce(preview, 300));
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = C.templates.render(f.body.value, {});
      if (r.unresolved.length) return util.toast(`Variables inconnues : ${r.unresolved.join(', ')}`, { type: 'error' });
      await T.act('template', 'Modèle enregistré.', (bk) => bk.saveTemplate(kind, lang, stored ? stored.version : 0, f.subject.value.trim(), f.body.value));
    });
  }

  /* ---------------- Module registry ---------------- */
  function modules(host) {
    const list = UP.registry.list().filter((m) => !m.portal);
    const editable = (S.data.modules || []).length > 0 || S.backend.mode === 'demo';
    host.innerHTML = `<div class="notice">${I('info')}<div>Seuls les modules activés, vérifiés et dotés d’une adresse https:// (ou d’un chemin relatif) peuvent être ouverts depuis le lanceur. N’inscrivez jamais une adresse qui n’a pas été testée.${editable ? '' : ' Registre partagé indisponible : modifiez <code>config/modules.js</code>.'}</div></div>
      <div class="box" style="overflow:auto"><table class="simple-table"><thead><tr><th>Module</th><th>Description</th><th>Adresse</th><th>Vérifié</th><th>Affiché</th><th>État</th><th></th></tr></thead><tbody>
      ${list.map((m) => { const st = UP.registry.status(m); return `<tr data-m="${esc(m.id)}"><td><b>${esc(m.name)}</b></td><td><input name="description" value="${esc(m.description)}" maxlength="120" ${admin() && editable ? '' : 'disabled'}></td>
        <td><input name="url" value="${esc(m.url || '')}" placeholder="https://… ou ./chemin" ${admin() && editable ? '' : 'disabled'}></td>
        <td><input type="checkbox" name="verified" ${m.verified ? 'checked' : ''} ${admin() && editable ? '' : 'disabled'} aria-label="Vérifié"></td><td><input type="checkbox" name="enabled" ${m.enabled ? 'checked' : ''} ${admin() && editable ? '' : 'disabled'} aria-label="Affiché"></td>
        <td>${ui.chip(st.launchable ? 'green' : '', st.label)}</td><td>${admin() && editable ? '<button class="btn small" type="button" data-save>Enregistrer</button>' : ''}</td></tr>`; }).join('')}
      </tbody></table></div>`;
    host.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-save]'); if (!b) return;
      const tr = b.closest('tr'), id = tr.dataset.m;
      const url = tr.querySelector('[name=url]').value.trim() || null;
      if (url && !util.isSafeAppUrl(url)) return util.toast('Adresse refusée : https:// ou chemin relatif uniquement.', { type: 'error' });
      const curRow = (S.data.modules || []).find((x) => x.id === id) || ((S.backend.st && S.backend.st.state.modules) || []).find((x) => x.id === id);
      const version = curRow ? curRow.version : 1;
      await T.act('module', 'Registre mis à jour.', (bk) => bk.saveModule({ id, description: tr.querySelector('[name=description]').value.trim(), url, planned: url ? false : !!list.find((m) => m.id === id)?.planned, verified: tr.querySelector('[name=verified]').checked && !!url, enabled: tr.querySelector('[name=enabled]').checked }, version));
    });
  }

  /* ---------------- Users ---------------- */
  function users(host) {
    if (!admin()) { host.innerHTML = ui.emptyState('Gestion des comptes réservée aux administrateurs.', ''); return; }
    host.innerHTML = '<div class="loading"><span class="spinner"></span>Chargement des comptes…</div>';
    S.backend.listUsers().then((list) => {
      host.innerHTML = `<div class="toolbar"><button class="btn primary" type="button" data-new>${I('plus')}Créer un compte</button><span class="muted" style="font-size:12.5px">Pas d’inscription libre : chaque compte est créé ici. Le rôle est vérifié par le serveur à chaque action.</span></div>
        <div class="box"><table class="simple-table"><thead><tr><th>Nom</th><th>E-mail</th><th>Rôle</th><th>Actif</th><th></th></tr></thead><tbody>
        ${list.map((u) => `<tr data-u="${esc(u.user_id)}"><td><input name="name" value="${esc(u.display_name)}" maxlength="80"></td><td>${esc(u.email || '')}</td>
          <td><select name="role" ${u.user_id === S.session.user.id ? 'disabled' : ''}>${ui.options([['administrateur', 'Administrateur'], ['gestionnaire', 'Gestionnaire'], ['consultation', 'Consultation']], u.role)}</select></td>
          <td><input type="checkbox" name="active" ${u.active ? 'checked' : ''} ${u.user_id === S.session.user.id ? 'disabled' : ''} aria-label="Compte actif"></td>
          <td style="white-space:nowrap">${u.user_id === S.session.user.id ? '<span class="muted">Vous</span>' : '<button class="btn small" type="button" data-save>Enregistrer</button> <button class="btn small quiet" type="button" data-reset>Mot de passe</button>'}</td></tr>`).join('')}</tbody></table></div>`;
      host.addEventListener('click', async (e) => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.hasAttribute('data-new')) return createUser();
        const tr = b.closest('tr[data-u]'); if (!tr) return;
        if (b.hasAttribute('data-save')) await T.act('profiles', 'Compte mis à jour.', (bk) => bk.setUserRole(tr.dataset.u, tr.querySelector('[name=role]').value, tr.querySelector('[name=active]').checked, tr.querySelector('[name=name]').value.trim()));
        if (b.hasAttribute('data-reset')) {
          const r = await util.dialog({ title: 'Nouveau mot de passe temporaire', html: pwFields(), buttons: [{ value: 'cancel', label: 'Annuler' }, { value: 'ok', label: 'Définir', primary: true }], validate: pwValidate });
          if (r.value === 'ok') await T.act('profiles', 'Mot de passe temporaire défini. Communiquez-le en personne.', (bk) => bk.resetPassword(tr.dataset.u, r.data.get('p1')));
        }
      });
    }).catch((e) => { host.innerHTML = `<div class="notice bad">${I('warning')}<div>${esc(util.messageOf(e))}</div></div>`; });
  }
  const pwFields = () => `<label class="field"><span>Mot de passe temporaire</span><input type="password" name="p1" autocomplete="new-password" required></label><label class="field"><span>Confirmer</span><input type="password" name="p2" autocomplete="new-password" required></label><p class="muted" style="font-size:12.5px">12 caractères minimum, avec majuscule, minuscule et chiffre. La personne le change ensuite dans TRULA.</p>`;
  const pwValidate = (f) => { const a = f.p1.value; if (a !== f.p2.value) return 'Les deux saisies diffèrent.'; if (a.length < 12 || !/[a-z]/.test(a) || !/[A-Z]/.test(a) || !/\d/.test(a)) return 'Mot de passe trop faible.'; return null; };
  async function createUser() {
    const r = await util.dialog({
      title: 'Créer un compte',
      html: `<label class="field"><span>E-mail professionnel</span><input type="email" name="email" required></label><label class="field"><span>Nom affiché</span><input name="display_name" maxlength="80" required></label>
        <label class="field"><span>Rôle</span><select name="role">${ui.options([['gestionnaire', 'Gestionnaire'], ['consultation', 'Consultation'], ['administrateur', 'Administrateur']], 'gestionnaire')}</select></label>${pwFields()}`,
      buttons: [{ value: 'cancel', label: 'Annuler' }, { value: 'ok', label: 'Créer le compte', primary: true }], validate: pwValidate,
    });
    if (r.value !== 'ok') return;
    await T.act('profiles', 'Compte créé et activé.', (bk) => bk.createUser({ email: r.data.get('email').trim(), display_name: r.data.get('display_name').trim(), role: r.data.get('role'), password: r.data.get('p1') }));
    T.refreshView();
  }

  /* ---------------- System ---------------- */
  function system(host) {
    const b = root.UNIPOP_BUILD;
    const file = location.protocol === 'file:';
    const ls = util.store('local').available, ss = util.store('session').available;
    const now = new Date();
    const tzOk = C.dates.todayInLuxembourg(now) === C.dates.todayByRule(now);
    host.innerHTML = `<div class="box"><div class="box-body"><dl class="kv">
      <dt>Version</dt><dd>${esc(b ? `${b.version}, construite le ${util.formatDateTime(b.builtAt)} (core ${b.coreSha256})` : 'sources (non construite)')}</dd>
      <dt>Mode</dt><dd>${S.backend.mode === 'demo' ? 'Démonstration (données fictives, ce navigateur uniquement)' : 'Supabase partagé'}</dd>
      ${S.backend.mode === 'supabase' ? `<dt>Projet Supabase</dt><dd>${esc(S.cfg.supabaseUrl)}</dd><dt>Clé publique</dt><dd>${esc(String(S.cfg.supabasePublishableKey).slice(0, 14))}… (publique, sans droit propre : la sécurité repose sur RLS)</dd>` : ''}
      <dt>Ouverture</dt><dd>${file ? 'Fichier local / lecteur réseau (file://)' : esc(location.protocol + '//' + location.host)}</dd>
      <dt>Session</dt><dd>${ss ? 'Onglet uniquement (sessionStorage) — fermée avec le navigateur' : '<span class="warn-text">Stockage de session indisponible : reconnexion à chaque ouverture</span>'}</dd>
      <dt>Préférences locales</dt><dd>${ls ? 'Disponibles' : '<span class="warn-text">Indisponibles dans ce navigateur</span>'}</dd>
      <dt>Presse-papiers</dt><dd>${navigator.clipboard && root.isSecureContext ? 'API moderne disponible' : 'Méthode de secours (sélection)'}</dd>
      <dt>Fuseau horaire</dt><dd>${tzOk ? `Europe/Luxembourg vérifié — aujourd’hui : ${esc(ui.fmtLong(S.today))}` : '<span class="warn-text">Écart entre le navigateur et la règle européenne — signaler à l’administrateur</span>'}</dd>
      <dt>Navigateur</dt><dd style="font-size:12px">${esc(navigator.userAgent)}</dd>
    </dl>${S.backend.mode === 'supabase' ? `<div class="form-actions" style="justify-content:flex-start;margin-top:10px"><button class="btn" type="button" data-health>Tester la connexion au serveur</button></div>` : ''}</div></div>`;
    host.addEventListener('click', async (e) => {
      if (!e.target.closest('[data-health]')) return;
      try { const t0 = performance.now(); await S.backend.health(); util.toast(`Connexion au serveur réussie (${Math.round(performance.now() - t0)} ms).`); } catch (err) { util.toast(util.messageOf(err), { type: 'error' }); }
    });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
