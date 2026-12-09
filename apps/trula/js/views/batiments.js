/* Bâtiments et salles — shared location master data, alias mapping, reviewed imports (GO, Excel). */
(function (root) {
  'use strict';
  const T = root.Trula, C = root.TrulaCore, UP = root.UniPop, util = UP.util, ui = T.ui, I = ui.I, esc = ui.esc;
  const S = T.state, L = C.locations, K = C.util.normKey;
  const LANGS = [['fr', 'Français'], ['de', 'Deutsch'], ['en', 'English']];
  const B_TEXTS = [['entrance', 'Entrée'], ['access', 'Accès'], ['transport', 'Transports publics'], ['parking', 'Stationnement'], ['accessibility', 'Accessibilité']];
  const R_TEXTS = [['orientation', 'Pour trouver la salle'], ['accessibility', 'Accessibilité'], ['instructions', 'Consignes de la salle']];
  let goCache = null;
  const admin = () => T.can('admin');
  const dis = () => (admin() ? '' : 'disabled');

  function textGrid(fields, texts, prefix) {
    return `<table class="simple-table"><thead><tr><th style="width:150px"></th>${LANGS.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${fields.map(([k, label]) => `<tr><td><b>${esc(label)}</b></td>${LANGS.map(([lg]) => `<td><textarea name="${prefix}${k}.${lg}" style="min-height:54px" ${dis()}>${esc(((texts || {})[k] || {})[lg] || '')}</textarea></td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }
  function readTexts(fd, fields, prefix) {
    const out = {};
    for (const [k] of fields) { const t = {}; for (const [lg] of LANGS) { const v = String(fd.get(`${prefix}${k}.${lg}`) || '').trim(); if (v) t[lg] = v; } if (Object.keys(t).length) out[k] = t; }
    return out;
  }
  function preview(b) {
    return `<div class="preview-lang">${LANGS.map(([lg, label]) => {
      const lines = B_TEXTS.map(([k, l]) => { const t = L.localizedText(b.texts, k, lg); return t.text ? `${l}${t.fallback ? ' (FR)' : ''} : ${t.text}` : ''; }).filter(Boolean);
      return `<div><div class="muted" style="font-size:12px;margin-bottom:4px">${label}</div><div class="quote">${esc([b.display_name, L.fullAddress(b), ...lines].filter(Boolean).join('\n'))}</div></div>`;
    }).join('')}</div><p class="muted" style="font-size:12px;margin-top:6px">Aperçu des lignes reprises dans les rappels. « (FR) » : traduction manquante, le français est utilisé.</p>`;
  }

  T.views.batiments = {
    title: 'Bâtiments et salles',
    render(el, params) {
      const tab = params.tab || 'buildings';
      const unmapped = L.unmappedLocations(S.ws.index, S.ws.views.filter((v) => v.course.source_status !== 'missing' && v.timing !== 'termine').map((v) => v.course), S.ws.opsById);
      el.innerHTML = `<div class="page-head"><h1>Bâtiments et salles</h1><span class="sub">Données de référence partagées par les applications UniPop ONE${admin() ? '' : ' — modification réservée aux administrateurs'}</span></div>
        ${ui.tabs([['buildings', 'Bâtiments', S.data.buildings.length], ['unmapped', 'Lieux non associés', unmapped.length], ['go', 'Import UniPop GO', null], ['excel', 'Import Excel (revue)', null]], tab, 'data-tab')}
        <div id="tabHost"></div>`;
      el.addEventListener('click', (e) => { const t = e.target.closest('[data-tab]'); if (t) T.navigate('batiments', { tab: t.dataset.tab }); });
      const host = el.querySelector('#tabHost');
      if (tab === 'buildings') buildings(host, params);
      if (tab === 'unmapped') unmappedTab(host, unmapped);
      if (tab === 'go') goTab(host);
      if (tab === 'excel') excelTab(host);
    },
  };

  /* ---------------- Buildings ---------------- */
  function buildings(host, params) {
    const list = S.data.buildings.slice().sort((a, b) => a.display_name.localeCompare(b.display_name, 'fr'));
    const usage = (id) => S.ws.views.filter((v) => v.location.building.id === id && v.timing !== 'termine').length;
    const busiest = list.slice().sort((a, c) => usage(c.id) - usage(a.id))[0];
    const selId = params.id || (busiest && busiest.id);
    const b = list.find((x) => x.id === selId) || null;
    host.innerHTML = `<div class="master">
      <div class="box"><div class="box-head"><input type="search" placeholder="Rechercher un bâtiment" data-q aria-label="Rechercher un bâtiment">${admin() ? `<button class="btn small" type="button" data-newb title="Nouveau bâtiment">${I('plus')}</button>` : ''}</div>
        <div class="list-nav">${list.map((x) => `<button type="button" data-b="${esc(x.id)}" aria-current="${x.id === selId}" data-k="${esc(K(x.display_name + ' ' + x.source_name))}"><span class="t">${esc(x.display_name)}</span><span>${x.active === false ? ui.chip('', 'Inactif') : ''}</span>
          <span class="s">${(S.data.rooms || []).filter((r) => r.building_id === x.id).length} salles · ${usage(x.id)} cours à venir${x.go_location_id ? ' · lié à GO' : ''}</span></button>`).join('') || '<div class="empty">Aucun bâtiment. Importez les lieux de UniPop GO ou créez-en un.</div>'}</div></div>
      <div id="detail">${b ? '' : ui.emptyState('Aucun bâtiment sélectionné.', '')}</div></div>`;
    host.querySelector('[data-q]').addEventListener('input', (e) => { const q = K(e.target.value); host.querySelectorAll('[data-b]').forEach((x) => { x.hidden = q && !x.dataset.k.includes(q); }); });
    host.addEventListener('click', (e) => {
      const nb = e.target.closest('[data-b]'); if (nb) T.navigate('batiments', { tab: 'buildings', id: nb.dataset.b });
      if (e.target.closest('[data-newb]')) editBuilding(null);
    });
    if (b) detail(host.querySelector('#detail'), b);
  }

  function detail(host, b) {
    const rooms = (S.data.rooms || []).filter((r) => r.building_id === b.id).sort((a, c) => a.display_name.localeCompare(c.display_name, 'fr', { numeric: true }));
    const aliases = (S.data.buildingAliases || []).filter((a) => a.building_id === b.id);
    host.innerHTML = `<div class="box"><div class="box-head"><h2>${esc(b.display_name)}</h2><span class="sub">${esc(L.fullAddress(b))}</span>
        <div class="actions">${admin() ? `<button class="btn small" type="button" data-editb>${I('pencil')}Modifier</button>` : ''}</div></div>
      <div class="box-body">
        <dl class="kv"><dt>Nom dans la source</dt><dd>${esc(b.source_name || '—')}</dd><dt>Coordonnées</dt><dd>${b.lat != null && b.lng != null ? `${esc(b.lat)}, ${esc(b.lng)}` : '<span class="na">Non renseignées</span>'}</dd>
        <dt>Lien d’orientation</dt><dd>${b.orientation_url ? `<a href="${esc(b.orientation_url)}" target="_blank" rel="noopener noreferrer">${esc(b.orientation_url)}</a>` : '<span class="na">Aucun</span>'}</dd>
        <dt>UniPop GO</dt><dd>${b.go_location_id ? `Lié (${esc(b.go_location_id)})` : 'Non lié'}</dd></dl>
        <h3 class="section-title" style="margin-top:14px">Variantes reconnues dans la source <span class="sub">une variante désigne un seul bâtiment</span></h3>
        <div class="alias-list">${aliases.map((a) => `<span class="alias">${esc(a.alias)}<span class="muted" style="font-size:11px">${esc(a.origin)}</span>${admin() ? `<button type="button" data-rmalias="${a.id}" aria-label="Retirer ${esc(a.alias)}">${I('close')}</button>` : ''}</span>`).join('') || '<span class="muted">Aucune variante</span>'}</div>
        ${admin() ? `<form data-addalias style="display:flex;gap:6px;max-width:460px"><input type="text" name="alias" placeholder="ex. Université Populaire Belval" required maxlength="200"><button class="btn small" type="submit">Ajouter</button></form>` : ''}
        <h3 class="section-title" style="margin-top:16px">Salles <span class="sub">${rooms.length}</span>${admin() ? `<button class="btn small" type="button" data-newroom style="margin-left:auto">${I('plus')}Ajouter une salle</button>` : ''}</h3>
        ${rooms.length ? `<table class="simple-table"><thead><tr><th>Salle</th><th>Nom dans la source</th><th>Étage</th><th>Capacité</th><th>Variantes</th><th>Consignes</th><th>État</th></tr></thead><tbody>${rooms.map((r) => `<tr class="clickable" data-room="${esc(r.id)}"><td><b>${esc(r.display_name)}</b></td><td>${esc(r.source_name || '')}</td><td>${esc(r.floor || '')}</td><td>${r.capacity != null ? esc(r.capacity) : ''}</td><td>${(S.data.roomAliases || []).filter((a) => a.room_id === r.id).length}</td><td>${['fr', 'de', 'en'].map((lg) => ((r.texts || {}).orientation || {})[lg] ? ui.chip('green', lg.toUpperCase()) : ui.chip('', lg.toUpperCase())).join(' ')}</td><td>${r.active === false ? 'Inactive' : 'Active'}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Aucune salle enregistrée.</p>'}
        <h3 class="section-title" style="margin-top:16px">Informations pour les participants</h3>
        ${preview(b)}
      </div></div>`;
    host.addEventListener('click', async (e) => {
      if (e.target.closest('[data-editb]')) editBuilding(b);
      if (e.target.closest('[data-newroom]')) editRoom(null, b.id);
      const r = e.target.closest('[data-room]'); if (r) editRoom((S.data.rooms || []).find((x) => x.id === r.dataset.room));
      const rm = e.target.closest('[data-rmalias]'); if (rm && await util.confirm('Retirer la variante', 'Les cours qui utilisent cette orthographe ne seront plus associés automatiquement.', 'Retirer', true)) await T.act('master', 'Variante retirée.', (bk) => bk.removeBuildingAlias(+rm.dataset.rmalias || rm.dataset.rmalias));
    });
    const f = host.querySelector('[data-addalias]');
    if (f) f.addEventListener('submit', async (e) => { e.preventDefault(); const a = f.alias.value.trim(); if (a) await T.act('master', 'Variante ajoutée.', (bk) => bk.addBuildingAlias(b.id, a, 'manual')); });
  }

  function editBuilding(b, prefill) {
    const x = b || Object.assign({ display_name: '', source_name: '', address: '', postal_code: '', city: '', country: 'LU', texts: {}, active: true }, prefill || {});
    const panel = ui.openPanel(b ? `Modifier — ${b.display_name}` : 'Nouveau bâtiment', `<form data-f>
      <div class="form-grid">
        <label class="field"><span>Nom affiché (validé UniPop)</span><input name="display_name" required maxlength="160" value="${esc(x.display_name)}"></label>
        <label class="field"><span>Nom dans la source</span><input name="source_name" maxlength="200" value="${esc(x.source_name || '')}"></label>
        <label class="field full"><span>Adresse</span><input name="address" maxlength="200" value="${esc(x.address || '')}"></label>
        <label class="field"><span>Code postal</span><input name="postal_code" maxlength="12" value="${esc(x.postal_code || '')}"></label>
        <label class="field"><span>Localité</span><input name="city" maxlength="80" value="${esc(x.city || '')}"></label>
        <label class="field"><span>Pays</span><input name="country" maxlength="40" value="${esc(x.country || 'LU')}"></label>
        <label class="field"><span>Lien d’orientation (https)</span><input name="orientation_url" type="url" pattern="https://.*" value="${esc(x.orientation_url || '')}" placeholder="https://…"></label>
        <label class="field"><span>Latitude</span><input name="lat" type="number" step="any" min="-90" max="90" value="${x.lat != null ? esc(x.lat) : ''}"></label>
        <label class="field"><span>Longitude</span><input name="lng" type="number" step="any" min="-180" max="180" value="${x.lng != null ? esc(x.lng) : ''}"></label>
        <label class="check full" style="margin-bottom:10px"><input type="checkbox" name="active" ${x.active !== false ? 'checked' : ''}> Bâtiment actif</label>
      </div>
      <h3 class="section-title">Informations participants (FR / DE / EN)</h3>
      ${textGrid(B_TEXTS, x.texts, 't.')}
      <div class="form-actions"><span class="hint">Les liens doivent commencer par https://. Les textes vides sont omis des rappels.</span><button class="btn primary" type="submit">Enregistrer</button></div></form>`, { wide: true });
    panel.querySelector('[data-f]').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const num = (k) => (fd.get(k) === '' ? null : Number(fd.get(k)));
      const rec = { display_name: fd.get('display_name').trim(), source_name: fd.get('source_name').trim(), address: fd.get('address').trim(), postal_code: fd.get('postal_code').trim(), city: fd.get('city').trim(), country: fd.get('country').trim() || 'LU', orientation_url: fd.get('orientation_url').trim() || null, lat: num('lat'), lng: num('lng'), active: fd.get('active') === 'on', texts: readTexts(fd, B_TEXTS, 't.') };
      if (rec.orientation_url && !/^https:\/\/[^\s<>"']+$/.test(rec.orientation_url)) { util.toast('Le lien d’orientation doit commencer par https://', { type: 'warn' }); return; }
      if (b) rec.id = b.id;
      if (prefill && prefill.go_location_id) rec.go_location_id = prefill.go_location_id;
      const res = await T.act('master', b ? 'Bâtiment enregistré.' : 'Bâtiment créé.', (bk) => bk.saveBuilding(rec, b ? b.version : 0));
      if (res) { ui.closePanel(); if (prefill && prefill.alias) await T.act('master', 'Variante ajoutée.', (bk) => bk.addBuildingAlias(res.id, prefill.alias, 'source')); T.navigate('batiments', { tab: 'buildings', id: res.id }); }
    });
  }

  function editRoom(r, buildingId, prefill) {
    const x = r || Object.assign({ building_id: buildingId, display_name: '', source_name: '', floor: '', room_number: '', capacity: null, texts: {}, active: true }, prefill || {});
    const aliases = r ? (S.data.roomAliases || []).filter((a) => a.room_id === r.id) : [];
    const panel = ui.openPanel(r ? `Salle ${r.display_name}` : 'Nouvelle salle', `<p class="muted">${esc(T.buildingName(x.building_id))}</p><form data-f>
      <div class="form-grid">
        <label class="field"><span>Nom affiché</span><input name="display_name" required maxlength="120" value="${esc(x.display_name)}" ${dis()}></label>
        <label class="field"><span>Nom ou code dans la source</span><input name="source_name" maxlength="120" value="${esc(x.source_name || '')}" ${dis()}></label>
        <label class="field"><span>Étage</span><input name="floor" maxlength="40" value="${esc(x.floor || '')}" ${dis()}></label>
        <label class="field"><span>Numéro</span><input name="room_number" maxlength="40" value="${esc(x.room_number || '')}" ${dis()}></label>
        <label class="field"><span>Capacité (facultatif)</span><input name="capacity" type="number" min="0" value="${x.capacity != null ? esc(x.capacity) : ''}" ${dis()}></label>
        <label class="field"><span>Lien de navigation (https)</span><input name="navigation_url" type="url" value="${esc(x.navigation_url || '')}" ${dis()}></label>
        <label class="check full" style="margin-bottom:10px"><input type="checkbox" name="active" ${x.active !== false ? 'checked' : ''} ${dis()}> Salle active</label>
      </div>
      ${textGrid(R_TEXTS, x.texts, 't.')}
      ${admin() ? '<div class="form-actions"><button class="btn primary" type="submit">Enregistrer</button></div>' : ''}</form>
      ${r ? `<h3 class="section-title" style="margin-top:14px">Variantes de la source</h3><div class="alias-list">${aliases.map((a) => `<span class="alias">${esc(a.alias)}${admin() ? `<button type="button" data-rmra="${a.id}" aria-label="Retirer">${I('close')}</button>` : ''}</span>`).join('') || '<span class="muted">Aucune</span>'}</div>
        ${admin() ? `<form data-ra style="display:flex;gap:6px"><input name="alias" required maxlength="120" placeholder="ex. ..ART 1"><button class="btn small" type="submit">Ajouter</button></form>` : ''}` : ''}`, { wide: true });
    panel.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      if (e.target.matches('[data-ra]')) { await T.act('master', 'Variante ajoutée.', (bk) => bk.addRoomAlias(r.id, r.building_id, fd.get('alias').trim(), 'manual')); return; }
      const rec = { building_id: x.building_id, display_name: fd.get('display_name').trim(), source_name: fd.get('source_name').trim(), floor: fd.get('floor').trim(), room_number: fd.get('room_number').trim(), capacity: fd.get('capacity') === '' ? null : +fd.get('capacity'), navigation_url: fd.get('navigation_url').trim() || null, active: fd.get('active') === 'on', texts: readTexts(fd, R_TEXTS, 't.') };
      if (rec.navigation_url && !/^https:\/\//.test(rec.navigation_url)) { util.toast('Le lien doit commencer par https://', { type: 'warn' }); return; }
      if (r) rec.id = r.id;
      if (prefill && prefill.go_room_id) rec.go_room_id = prefill.go_room_id;
      const res = await T.act('master', r ? 'Salle enregistrée.' : 'Salle créée.', (bk) => bk.saveRoom(rec, r ? r.version : 0));
      if (res) { ui.closePanel(); if (prefill && prefill.alias && K(prefill.alias) !== K(rec.display_name) && K(prefill.alias) !== K(rec.source_name)) await T.act('master', 'Variante ajoutée.', (bk) => bk.addRoomAlias(res.id, res.building_id, prefill.alias, 'source')); }
    });
    panel.addEventListener('click', async (e) => { const b = e.target.closest('[data-rmra]'); if (b) await T.act('master', 'Variante retirée.', (bk) => bk.removeRoomAlias(+b.dataset.rmra || b.dataset.rmra)); });
  }

  /* ---------------- Unmapped source locations ---------------- */
  function unmappedTab(host, list) {
    if (!list.length) { host.innerHTML = ui.emptyState('Tous les lieux des cours à venir et en cours sont associés.', 'Les nouvelles orthographes apparaîtront ici après une synchronisation.'); return; }
    const buildings = S.data.buildings.filter((b) => b.active !== false).sort((a, b) => a.display_name.localeCompare(b.display_name, 'fr'));
    host.innerHTML = `<div class="notice">${I('info')}<div>Ces valeurs de la source officielle ne correspondent à aucun bâtiment ou à aucune salle de façon certaine. Associez-les une fois : la variante sera reconnue pour tous les cours. Les cas ambigus ne sont jamais résolus automatiquement.</div></div>
      <div class="box" style="overflow:auto"><table class="simple-table"><thead><tr><th>Valeur dans la source</th><th>Problème</th><th>Cours concernés</th><th style="width:360px">Association</th></tr></thead><tbody>
      ${list.map((u, i) => { const isRoom = !!u.room_source; const codes = u.course_ids.map((id) => T.course(id)).filter(Boolean).map((v) => v.course.code || v.course.id);
        const several = isRoom && L.looksLikeSeveralRooms(u.room_source);
        return `<tr data-i="${i}"><td><b>${esc(isRoom ? u.room_source : u.loc_name)}</b>${isRoom ? `<br><span class="muted">dans ${esc(T.buildingName(u.building_id))}</span>` : u.loc_locality ? `<br><span class="muted">${esc(u.loc_locality)}</span>` : ''}</td>
          <td>${isRoom ? (several ? ui.chip('yellow', 'Plusieurs salles indiquées') : u.room_status === 'ambiguous' ? ui.chip('yellow', 'Salle ambiguë') : ui.chip('yellow', 'Salle inconnue')) : u.building_status === 'ambiguous' ? ui.chip('red', 'Plusieurs bâtiments possibles') : ui.chip('yellow', 'Bâtiment inconnu')}</td>
          <td>${u.course_ids.length} — <span class="muted" style="font-size:12px">${esc(codes.slice(0, 6).join(', '))}${codes.length > 6 ? '…' : ''}</span></td>
          <td>${!admin() ? '<span class="muted">Réservé aux administrateurs</span>' : several ? '<span class="muted" style="font-size:12px">Indiquer la salle cours par cours (fiche du cours › Attribuer manuellement).</span>'
            : isRoom ? `<div style="display:flex;gap:6px"><select data-room-target>${ui.options((S.data.rooms || []).filter((r) => r.building_id === u.building_id && r.active !== false).map((r) => [r.id, r.display_name]), '', 'Associer à la salle…')}</select><button class="btn small" type="button" data-map-room>Associer</button><button class="btn small" type="button" data-create-room>Créer</button></div>`
            : `<div style="display:flex;gap:6px"><select data-b-target>${ui.options(buildings.map((b) => [b.id, b.display_name]), '', 'Associer au bâtiment…')}</select><button class="btn small" type="button" data-map-b>Associer</button><button class="btn small" type="button" data-create-b>Créer</button></div>${u.building_status === 'ambiguous' ? '<div class="muted" style="font-size:11.5px;margin-top:4px">Si la même valeur désigne réellement plusieurs sites, attribuez le bâtiment cours par cours.</div>' : ''}`}</td></tr>`; }).join('')}
      </tbody></table></div>`;
    host.addEventListener('click', async (e) => {
      const tr = e.target.closest('tr[data-i]'); if (!tr) return;
      const u = list[+tr.dataset.i];
      if (e.target.closest('[data-map-b]')) { const id = tr.querySelector('[data-b-target]').value; if (!id) return util.toast('Choisissez un bâtiment.', { type: 'warn' }); await T.act('master', `« ${u.loc_name} » associé à ${T.buildingName(id)}.`, (bk) => bk.addBuildingAlias(id, u.loc_name, 'source')); }
      if (e.target.closest('[data-create-b]')) editBuilding(null, { display_name: u.loc_name, source_name: u.loc_name, city: u.loc_locality || '', alias: null });
      if (e.target.closest('[data-map-room]')) { const id = tr.querySelector('[data-room-target]').value; if (!id) return util.toast('Choisissez une salle.', { type: 'warn' }); await T.act('master', `« ${u.room_source} » associé à ${T.roomName(id)}.`, (bk) => bk.addRoomAlias(id, u.building_id, u.room_source, 'source')); }
      if (e.target.closest('[data-create-room]')) editRoom(null, u.building_id, { display_name: u.room_source.replace(/^\.+/, ''), source_name: u.room_source, alias: u.room_source });
    });
  }

  /* ---------------- Reviewed import from UniPop GO (read-only, GO stays unchanged) ---------------- */
  function goTab(host) {
    host.innerHTML = `<div class="notice">${I('info')}<div>UniPop GO gère déjà des lieux, salles, accès et photos. Cet import <b>lit</b> le fichier public de GO, vous montre les différences et n’importe que la sélection validée. GO n’est jamais modifié. Les textes de GO sont en français : complétez ensuite l’allemand et l’anglais.</div></div>
      <div class="toolbar"><button class="btn primary" type="button" data-load ${admin() ? '' : 'disabled'}>${I('sync')}Charger les lieux de UniPop GO</button>
        <label class="btn" ${admin() ? '' : 'aria-disabled="true"'}>${I('upload')}Ouvrir un fichier sites.json<input type="file" accept="application/json,.json" data-file hidden ${admin() ? '' : 'disabled'}></label>
        <span class="muted" style="font-size:12px">${esc(S.settings.goSitesUrl)}</span></div>
      <div id="goResult">${goCache ? '' : ui.emptyState('Aucune donnée GO chargée.', admin() ? '' : 'L’import est réservé aux administrateurs.')}</div>`;
    const show = (json) => { goCache = json; renderGo(host.querySelector('#goResult'), json); };
    if (goCache) show(goCache);
    host.querySelector('[data-load]').addEventListener('click', async () => {
      const out = host.querySelector('#goResult'); out.innerHTML = '<div class="loading"><span class="spinner"></span>Lecture du fichier GO…</div>';
      try {
        const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 20000);
        const res = await fetch(S.settings.goSitesUrl, { cache: 'no-store', credentials: 'omit', signal: ctrl.signal }); clearTimeout(t);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        show(await res.json());
      } catch (e) { out.innerHTML = `<div class="notice bad">${I('warning')}<div>Lecture impossible (${esc(e.message)}). Le poste n’a peut-être pas accès à GitHub : téléchargez <code>sites.json</code> depuis le dépôt GO et utilisez « Ouvrir un fichier ».</div></div>`; }
    });
    host.querySelector('[data-file]').addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { show(JSON.parse(await f.text())); } catch (err) { util.toast('Fichier JSON invalide.', { type: 'error' }); }
    });
  }

  function goPlan(json) {
    if (!json || !Array.isArray(json.locations)) throw new Error('Format GO inattendu (locations manquant).');
    const base = String(S.settings.goSitesUrl || '').replace(/[^/]+$/, '');
    const bKey = new Map();
    for (const b of S.data.buildings) { bKey.set(K(b.display_name), b); bKey.set(K(b.source_name), b); }
    for (const a of S.data.buildingAliases || []) { const b = S.data.buildings.find((x) => x.id === a.building_id); if (b) bKey.set(a.alias_key || K(a.alias), b); }
    return json.locations.filter((l) => l && l.name).map((l) => {
      const linked = S.data.buildings.find((b) => b.go_location_id === l.id);
      const byName = linked || [l.name, ...(l.aliases || [])].map((n) => bKey.get(K(n))).find(Boolean) || null;
      const texts = {};
      const fr = (k, v) => { const s = C.util.clean(String(v || '')); if (s) texts[k] = { fr: s }; };
      fr('access', l.accessInfo);
      fr('transport', [l.transport, l.transportInfo].filter(Boolean).join(' — '));
      fr('parking', [l.parking, l.parkingInfo].filter(Boolean).join(' — '));
      if (l.pmr === true) texts.accessibility = { fr: 'Accès adapté aux personnes à mobilité réduite.' };
      const lat = Number(l.lat), lng = Number(l.lng);
      return {
        go: l, match: byName, status: linked ? 'linked' : byName ? 'name' : 'new',
        building: { display_name: C.util.clean(l.name), source_name: C.util.clean(l.name), address: C.util.clean(String(l.address || '').replace(/\n+/g, ', ')), postal_code: '', city: '', country: 'LU', lat: l.lat !== '' && isFinite(lat) ? lat : null, lng: l.lng !== '' && isFinite(lng) ? lng : null, texts, active: l.active !== false, go_location_id: l.id, photos: l.hero ? [{ url: base + l.hero, source: 'go' }] : [] },
        aliases: (l.aliases || []).map((a) => C.util.clean(a)).filter(Boolean),
        rooms: (l.rooms || []).filter((r) => r && r.name).map((r) => ({ go: r, texts: r.directions ? { orientation: { fr: C.util.clean(r.directions) } } : {}, aliases: (r.aliases || []).map((a) => C.util.clean(a)).filter(Boolean) })),
      };
    });
  }

  function renderGo(out, json) {
    let plan;
    try { plan = goPlan(json); } catch (e) { out.innerHTML = `<div class="notice bad">${I('warning')}<div>${esc(e.message)}</div></div>`; return; }
    const ST = { linked: ['green', 'Déjà lié'], name: ['blue', 'Même nom — sera lié'], new: ['yellow', 'Nouveau'] };
    out.innerHTML = `<p class="muted">Fichier GO version ${esc(json.schemaVersion)}${json.updatedAt ? `, mis à jour le ${esc(util.formatDateTime(json.updatedAt))}` : ''} — ${plan.length} lieux.</p>
      <div class="box" style="overflow:auto"><table class="simple-table"><thead><tr><th style="width:30px"><input type="checkbox" data-all aria-label="Tout sélectionner"></th><th>Lieu GO</th><th>Correspondance TRULA</th><th>Salles</th><th>Textes repris (FR)</th></tr></thead><tbody>
      ${plan.map((p, i) => `<tr><td><input type="checkbox" data-pick="${i}" ${p.status === 'linked' ? '' : ''}></td><td><b>${esc(p.go.name)}</b><br><span class="muted" style="font-size:12px">${esc(p.building.address)}</span>${p.aliases.length ? `<br><span class="muted" style="font-size:12px">Variantes : ${esc(p.aliases.join(', '))}</span>` : ''}</td>
        <td>${ui.chip(ST[p.status][0], ST[p.status][1])}${p.match ? `<br><span style="font-size:12px">${esc(p.match.display_name)}</span>` : ''}</td>
        <td>${p.rooms.length}${p.rooms.length ? `<br><span class="muted" style="font-size:12px">${esc(p.rooms.slice(0, 6).map((r) => r.go.name).join(', '))}${p.rooms.length > 6 ? '…' : ''}</span>` : ''}</td>
        <td style="font-size:12px">${Object.keys(p.building.texts).map((k) => esc({ access: 'Accès', transport: 'Transports', parking: 'Stationnement', accessibility: 'Accessibilité' }[k])).join(', ') || '<span class="muted">—</span>'}</td></tr>`).join('')}
      </tbody></table></div>
      <div class="form-actions" style="margin-top:10px"><span class="hint">Pour un lieu déjà présent, seuls les champs vides sont complétés ; vos saisies ne sont jamais écrasées.</span><button class="btn primary" type="button" data-import ${admin() ? '' : 'disabled'}>Importer la sélection</button></div>`;
    out.querySelector('[data-all]').addEventListener('change', (e) => out.querySelectorAll('[data-pick]').forEach((c) => { c.checked = e.target.checked; }));
    out.querySelector('[data-import]').addEventListener('click', async () => {
      const picks = Array.from(out.querySelectorAll('[data-pick]:checked')).map((c) => plan[+c.dataset.pick]);
      if (!picks.length) return util.toast('Sélectionnez au moins un lieu.', { type: 'warn' });
      if (!await util.confirm('Importer depuis UniPop GO', `${picks.length} lieu(x) et leurs salles seront créés ou complétés dans TRULA. GO n’est pas modifié.`, 'Importer')) return;
      let ok = 0, failed = 0;
      await T.act('master', null, async (bk) => {
        for (const p of picks) {
          try {
            let b = p.match;
            if (!b) b = await bk.saveBuilding(p.building, 0);
            else {
              const patch = {};
              for (const k of ['address', 'lat', 'lng']) if ((b[k] == null || b[k] === '') && p.building[k] != null && p.building[k] !== '') patch[k] = p.building[k];
              const texts = Object.assign({}, p.building.texts, b.texts || {});
              if (JSON.stringify(texts) !== JSON.stringify(b.texts || {})) patch.texts = texts;
              if (!b.go_location_id) patch.go_location_id = p.go.id;
              if (Object.keys(patch).length) b = await bk.saveBuilding(Object.assign({ id: b.id, display_name: b.display_name }, patch), b.version);
            }
            const known = new Set((S.data.buildingAliases || []).map((a) => a.alias_key));
            for (const a of p.aliases) if (!known.has(K(a)) && K(a) !== K(b.display_name)) { try { await bk.addBuildingAlias(b.id, a, 'go'); known.add(K(a)); } catch (e) { /* duplicate: skip */ } }
            const existingRooms = (S.data.rooms || []).filter((r) => r.building_id === b.id);
            for (const r of p.rooms) {
              const hit = existingRooms.find((x) => x.go_room_id === r.go.id || K(x.display_name) === K(r.go.name) || K(x.source_name) === K(r.go.name));
              if (hit) continue;
              const room = await bk.saveRoom({ building_id: b.id, display_name: C.util.clean(r.go.name), source_name: C.util.clean(r.go.name), floor: C.util.clean(r.go.floor || ''), texts: r.texts, active: true, go_room_id: r.go.id }, 0);
              for (const a of r.aliases) { try { await bk.addRoomAlias(room.id, b.id, a, 'go'); } catch (e) { /* skip */ } }
            }
            ok++;
          } catch (e) { failed++; util.toast(`${p.go.name} : ${util.messageOf(e)}`, { type: 'error' }); }
        }
      });
      util.toast(`Import GO : ${ok} lieu(x) traités${failed ? `, ${failed} en échec` : ''}.`, { type: failed ? 'warn' : '' });
    });
  }

  /* ---------------- Reviewed import of the Excel spellings (one-time migration aid) ---------------- */
  function excelTab(host) {
    const X = T.EXCEL_LOCATIONS;
    if (!X) { host.innerHTML = ui.emptyState('Aucune proposition Excel disponible.', ''); return; }
    const idx = S.ws.index;
    host.innerHTML = `<div class="notice">${I('info')}<div>Orthographes relevées dans le classeur « ${esc(X.source)} » (${esc(X.extracted_at)}). Ce sont des <b>propositions</b> : regroupez-les sous un bâtiment existant ou créez-le. Rien n’est importé sans votre validation. Aide à la migration, à utiliser une seule fois.</div></div>
      <div class="box" style="overflow:auto"><table class="simple-table"><thead><tr><th>Orthographes du classeur</th><th>Cours</th><th>Situation dans TRULA</th><th>Salles relevées</th><th style="width:330px">Action</th></tr></thead><tbody>
      ${X.groups.map((g, i) => {
        const hits = g.variants.map((v) => L.resolveBuilding(idx, { loc_name: v.name })).filter((r) => r.status === 'matched');
        const target = hits.length ? hits[0].id : null;
        const missingVariants = g.variants.filter((v) => L.resolveBuilding(idx, { loc_name: v.name }).status !== 'matched');
        const roomsMissing = target ? g.rooms.filter((r) => !L.looksLikeSeveralRooms(r.name) && L.resolveRoom(idx, target, r.name).status !== 'matched') : g.rooms.filter((r) => !L.looksLikeSeveralRooms(r.name));
        return `<tr data-g="${i}"><td>${g.variants.map((v) => `<div>${esc(v.name)} <span class="muted">(${v.count})</span></div>`).join('')}</td><td>${g.course_count}</td>
          <td>${target ? `${ui.chip('green', 'Reconnu')}<br><span style="font-size:12px">${esc(T.buildingName(target))}</span>${missingVariants.length ? `<br><span class="muted" style="font-size:12px">${missingVariants.length} variante(s) non reconnue(s)</span>` : ''}` : ui.chip('yellow', 'Non reconnu')}</td>
          <td style="font-size:12px">${g.rooms.map((r) => `${esc(r.name)}${r.variants.length > 1 ? ` <span class="muted">(+${r.variants.length - 1})</span>` : ''}${L.looksLikeSeveralRooms(r.name) ? ' <span class="warn-text">plusieurs salles</span>' : ''}`).join(', ') || '<span class="muted">—</span>'}</td>
          <td>${!admin() ? '<span class="muted">Administrateurs</span>' : `<div style="display:grid;gap:6px">
            <div style="display:flex;gap:6px"><select data-target>${ui.options(S.data.buildings.map((b) => [b.id, b.display_name]), target, 'Bâtiment…')}</select><button class="btn small" type="button" data-variants ${missingVariants.length ? '' : 'disabled'}>Variantes (${missingVariants.length})</button></div>
            <div style="display:flex;gap:6px"><button class="btn small" type="button" data-newb>Créer le bâtiment</button><button class="btn small" type="button" data-rooms ${roomsMissing.length ? '' : 'disabled'}>Créer ${roomsMissing.length} salle(s)</button></div></div>`}</td></tr>`;
      }).join('')}</tbody></table></div>`;
    host.addEventListener('click', async (e) => {
      const tr = e.target.closest('tr[data-g]'); if (!tr) return;
      const g = X.groups[+tr.dataset.g];
      const target = tr.querySelector('[data-target]') && tr.querySelector('[data-target]').value;
      if (e.target.closest('[data-newb]')) editBuilding(null, { display_name: g.proposed_name, source_name: g.proposed_name });
      if (e.target.closest('[data-variants]')) {
        if (!target) return util.toast('Choisissez le bâtiment.', { type: 'warn' });
        const vs = g.variants.filter((v) => L.resolveBuilding(S.ws.index, { loc_name: v.name }).status !== 'matched');
        await T.act('master', `${vs.length} variante(s) associée(s) à ${T.buildingName(target)}.`, async (bk) => { for (const v of vs) { try { await bk.addBuildingAlias(target, v.name, 'excel'); } catch (err) { /* already known */ } } });
      }
      if (e.target.closest('[data-rooms]')) {
        if (!target) return util.toast('Choisissez d’abord le bâtiment.', { type: 'warn' });
        const rs = g.rooms.filter((r) => !L.looksLikeSeveralRooms(r.name) && L.resolveRoom(S.ws.index, target, r.name).status !== 'matched');
        if (!await util.confirm('Créer les salles', `${rs.length} salle(s) seront créées dans ${T.buildingName(target)} : ${rs.map((r) => r.name).join(', ')}. Vérifiez qu’elles appartiennent bien à ce bâtiment.`, 'Créer')) return;
        await T.act('master', `${rs.length} salle(s) créée(s).`, async (bk) => {
          for (const r of rs) {
            const name = r.name.replace(/^\.+/, '').trim();
            const room = await bk.saveRoom({ building_id: target, display_name: name, source_name: r.name, floor: '', texts: {}, active: true }, 0);
            for (const v of r.variants.slice(1)) { if (K(v) !== K(name)) { try { await bk.addRoomAlias(room.id, target, v, 'excel'); } catch (err) { /* skip */ } } }
          }
        });
      }
    });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
