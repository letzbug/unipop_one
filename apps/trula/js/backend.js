/*
 * TRULA backends. Both implement the same interface so every screen works identically:
 *  - SupabaseBackend: shared production backend (RLS enforces permissions server-side).
 *  - DemoBackend: fictional data in this browser only (role checks mirrored for realism).
 */
(function (root) {
  'use strict';
  const T = (root.Trula = root.Trula || {});
  const C = root.TrulaCore, UP = root.UniPop;

  const err = (code, message) => Object.assign(new Error(message), { code });
  const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));
  const iso = () => new Date().toISOString();
  const daysAgoIso = (n) => new Date(Date.now() - n * 86400000).toISOString();

  /* =====================================================================================
   * Supabase
   * ===================================================================================== */
  class SupabaseBackend {
    constructor(cfg) { this.mode = 'supabase'; this.cfg = cfg; this.client = UP.supabase.create(cfg); this.session = null; }

    async init() {
      if (!this.client.session) return null;
      try { return await this.loadProfile(); } catch (e) { if (e.status === 401) return null; throw e; }
    }
    async loadProfile() {
      const s = this.client.session;
      const rows = await this.client.request(`/rest/v1/one_profiles?select=user_id,display_name,role,active&user_id=eq.${encodeURIComponent(s.user.id)}`, { method: 'GET' });
      const p = rows[0];
      if (!p || !p.active) { await this.client.signOut(); throw err('inactive', 'Votre compte n’est pas encore activé. Un administrateur doit l’activer dans TRULA › Administration › Utilisateurs.'); }
      this.session = { user: { id: p.user_id, email: s.user.email, display_name: p.display_name }, role: p.role };
      return this.session;
    }
    async signIn(email, password) {
      try { await this.client.signIn(email, password); }
      catch (e) { if (e.status === 400) throw err('auth', 'Adresse e-mail ou mot de passe incorrect.'); throw e; }
      return this.loadProfile();
    }
    async signOut() { await this.client.signOut(); this.session = null; }
    async changePassword(pw) { await this.client.updatePassword(pw); }

    async load(names) {
      const c = this.client;
      const want = new Set(names || ['courses', 'ops', 'reminders', 'changes', 'rattrapages', 'certificates', 'translations', 'buildings', 'buildingAliases', 'rooms', 'roomAliases', 'tasks', 'syncRuns', 'templates', 'settings', 'modules', 'profiles']);
      const q = {
        courses: () => c.selectAll('trula_courses', 'select=*&order=start_date,id'),
        ops: () => c.selectAll('trula_course_ops', 'select=*&order=course_id'),
        reminders: () => c.selectAll('trula_reminders', 'select=*&order=id'),
        changes: () => c.selectAll('trula_course_changes', `select=*&or=(ack_at.is.null,detected_at.gte.${daysAgoIso(120)})&order=id`),
        rattrapages: () => c.selectAll('trula_rattrapages', 'select=*&order=id'),
        certificates: () => c.selectAll('trula_certificates', 'select=*&order=course_id'),
        translations: () => c.selectAll('trula_translations', 'select=*&order=course_id,lang'),
        buildings: () => c.selectAll('one_buildings', 'select=*&order=display_name'),
        buildingAliases: () => c.selectAll('one_building_aliases', 'select=*&order=id'),
        rooms: () => c.selectAll('one_rooms', 'select=*&order=display_name'),
        roomAliases: () => c.selectAll('one_room_aliases', 'select=*&order=id'),
        tasks: () => c.selectAll('trula_tasks', `select=*&or=(status.eq.open,resolved_at.gte.${daysAgoIso(30)})&order=id`),
        syncRuns: () => c.request('/rest/v1/trula_sync_runs?select=*&order=id.desc&limit=40', { method: 'GET' }),
        templates: () => c.selectAll('trula_templates', 'select=*&order=kind,lang'),
        settings: () => c.selectAll('one_settings', 'select=*&order=key'),
        modules: () => c.selectAll('one_modules', 'select=*&order=sort_order'),
        profiles: () => c.selectAll('one_profiles', 'select=user_id,display_name,role,active&order=display_name'),
      };
      const keys = Object.keys(q).filter((k) => want.has(k));
      const res = await Promise.all(keys.map((k) => q[k]()));
      const out = {};
      keys.forEach((k, i) => { out[k] = res[i]; });
      if (out.courses) out.courses = out.courses.map((x) => Object.assign(x, { start_time: x.start_time ? String(x.start_time).slice(0, 5) : null, fee: x.fee == null ? null : Number(x.fee) }));
      if (out.ops) out.ops.forEach((o) => { if (o.material_cost_amount != null) o.material_cost_amount = Number(o.material_cost_amount); });
      if (out.rattrapages) out.rattrapages.forEach((r) => { for (const k of ['original_time', 'replacement_time', 'replacement_end_time']) if (r[k]) r[k] = String(r[k]).slice(0, 5); });
      if (out.syncRuns) { const last = out.syncRuns.find((r) => r.status === 'success' || r.status === 'unchanged'); out.duplicateIds = last ? (last.duplicate_id_list || []) : []; }
      return out;
    }

    /* -- mutations -- */
    async saveVersioned(table, filter, version, patch, insertRow) {
      if (version) return this.client.patchVersioned(table, filter, version, patch);
      return this.client.insert(table, insertRow);
    }
    saveOps(courseId, version, patch) { return this.saveVersioned('trula_course_ops', `course_id=eq.${courseId}`, version, patch, Object.assign({ course_id: courseId }, patch)); }
    saveCertificate(courseId, version, patch) { return this.saveVersioned('trula_certificates', `course_id=eq.${courseId}`, version, patch, Object.assign({ course_id: courseId }, patch)); }
    saveTranslation(courseId, lang, version, patch) { return this.saveVersioned('trula_translations', `course_id=eq.${courseId}&lang=eq.${lang}`, version, patch, Object.assign({ course_id: courseId, lang }, patch)); }
    saveRattrapage(rec, version) { const { id, ...patch } = rec; return this.saveVersioned('trula_rattrapages', `id=eq.${id}`, id ? version : 0, patch, patch); }
    saveBuilding(rec, version) { const { id, ...patch } = rec; return this.saveVersioned('one_buildings', `id=eq.${encodeURIComponent(id)}`, id ? version : 0, patch, patch); }
    saveRoom(rec, version) { const { id, ...patch } = rec; return this.saveVersioned('one_rooms', `id=eq.${encodeURIComponent(id)}`, id ? version : 0, patch, patch); }
    addBuildingAlias(buildingId, alias, origin) { return this.client.insert('one_building_aliases', { building_id: buildingId, alias, alias_key: C.util.normKey(alias), origin: origin || 'manual' }); }
    removeBuildingAlias(id) { return this.client.remove('one_building_aliases', `id=eq.${id}`); }
    addRoomAlias(roomId, buildingId, alias, origin) { return this.client.insert('one_room_aliases', { room_id: roomId, building_id: buildingId, alias, alias_key: C.util.normKey(alias), origin: origin || 'manual' }); }
    removeRoomAlias(id) { return this.client.remove('one_room_aliases', `id=eq.${id}`); }
    saveTemplate(kind, lang, version, subject, body) { return this.saveVersioned('trula_templates', `kind=eq.${kind}&lang=eq.${lang}`, version, { subject, body }, { kind, lang, subject, body }); }
    saveSetting(key, version, value) { return this.saveVersioned('one_settings', `key=eq.${encodeURIComponent(key)}`, version, { value }, { key, value }); }
    saveModule(rec, version) { const { id, ...patch } = rec; return this.client.patchVersioned('one_modules', `id=eq.${encodeURIComponent(id)}`, version, patch); }
    claimReminder(id, release) { return this.client.rpc('trula_claim_reminder', { p_id: id, p_release: !!release }); }
    saveReminderDraft(id, version, draft) { return this.client.rpc('trula_save_reminder_draft', { p_id: id, p_version: version, p_draft: draft }); }
    markReminderSent(id, version, mode, subject, body, note) { return this.client.rpc('trula_mark_reminder_sent', { p_id: id, p_version: version, p_language_mode: mode, p_subject: subject, p_body: body, p_note: note || null }); }
    setReminderState(id, version, state, note) { return this.client.rpc('trula_set_reminder_state', { p_id: id, p_version: version, p_state: state, p_note: note || null }); }
    ackChanges(ids, reason, note) { return this.client.rpc('trula_ack_changes', { p_ids: ids, p_reason_code: reason || null, p_reason_note: note || null }); }
    setChangeComm(ids, status) { return this.client.rpc('trula_set_change_comm', { p_ids: ids, p_status: status }); }
    resolveTask(id, status, note) { return this.client.rpc('trula_resolve_task', { p_id: id, p_status: status, p_note: note || null }); }
    assignTask(id, userId) { return this.client.rpc('trula_assign_task', { p_id: id, p_user: userId || null }); }
    requestSync(opts) { return this.client.invoke(this.cfg.functions.sync, { mode: (opts && opts.mode) || 'sync', force: !!(opts && opts.force) }); }
    refreshDerived() { return this.requestSync({ mode: 'tasks' }); }
    listUsers() { return this.client.rpc('one_list_users'); }
    setUserRole(userId, role, active, name) { return this.client.rpc('one_set_user_role', { p_user: userId, p_role: role, p_active: active, p_display_name: name || null }); }
    createUser(payload) { return this.client.invoke(this.cfg.functions.adminUsers, Object.assign({ action: 'create' }, payload)); }
    resetPassword(userId, password) { return this.client.invoke(this.cfg.functions.adminUsers, { action: 'reset_password', user_id: userId, password }); }
    async loadPreferences() { const rows = await this.client.selectAll('one_user_preferences', 'select=key,value&app=eq.trula&order=key'); return Object.fromEntries(rows.map((r) => [r.key, r.value])); }
    savePreference(key, value) { return this.client.request('/rest/v1/one_user_preferences', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ user_id: this.session.user.id, app: 'trula', key, value }) }); }
    async loadCourseHistory(courseId) {
      const c = this.client;
      const [changes, audit, versions, comms] = await Promise.all([
        c.selectAll('trula_course_changes', `select=*&course_id=eq.${courseId}&order=id`),
        c.selectAll('one_audit_log', `select=*&course_id=eq.${courseId}&order=id`).catch(() => []),
        c.selectAll('trula_reminder_versions', `select=*&course_id=eq.${courseId}&order=id`),
        c.selectAll('trula_comm_logs', `select=*&course_id=eq.${courseId}&order=id`),
      ]);
      return { changes, audit, versions, comms };
    }
    loadAudit(limit) { return this.client.request(`/rest/v1/one_audit_log?select=*&order=id.desc&limit=${limit || 300}`, { method: 'GET' }); }
    async health() { await this.client.request('/rest/v1/one_settings?select=key&limit=1', { method: 'GET' }); return true; }
  }

  /* =====================================================================================
   * Demonstration (fictional data, this browser only)
   * ===================================================================================== */
  const DEMO_KEY = 'unipop-one.demo.v1';
  const DEMO_USER_KEY = 'unipop-one.demo.user';

  class DemoBackend {
    constructor(cfg) { this.mode = 'demo'; this.cfg = cfg; this.ls = UP.util.store('local'); this.rounds = 0; }

    async init() {
      const saved = this.ls.get(DEMO_KEY, null);
      const today = C.dates.todayInLuxembourg();
      if (saved && saved.demoToday && Math.abs(C.dates.diffDays(saved.demoToday, today)) <= 3 && saved.courses) {
        this.st = C.memory.createMemoryStore(saved);
      } else {
        this.st = await T.demo.build(new Date());
        this.persist();
      }
      const uid = this.ls.get(DEMO_USER_KEY, 'demo-admin');
      return this.setUser(uid);
    }
    setUser(uid) {
      const p = this.st.state.profiles.find((x) => x.user_id === uid) || this.st.state.profiles[0];
      this.ls.set(DEMO_USER_KEY, p.user_id);
      this.session = { user: { id: p.user_id, email: p.email, display_name: p.display_name }, role: p.role };
      return this.session;
    }
    async reset() { this.ls.remove(DEMO_KEY); this.st = await T.demo.build(new Date()); this.persist(); return this.setUser(this.session ? this.session.user.id : 'demo-admin'); }
    persist() { this.ls.set(DEMO_KEY, this.st.state); }
    async signIn() { return this.session; }
    async signOut() { }
    async changePassword() { throw err('demo', 'Non disponible en mode démonstration.'); }
    need(roles) { if (!this.session || !roles.includes(this.session.role)) throw err('42501', 'forbidden'); }
    staff() { this.need(['administrateur', 'gestionnaire']); }
    uid() { return this.session.user.id; }
    async derive() { await C.engine.refreshDerived(this.st.adapter, { now: new Date(), settings: T.settingsFromRows(this.settingRows()) }); }
    settingRows() { return Object.entries(this.st.state.settings || {}).map(([key, s]) => ({ key, value: s.value, version: s.version })); }
    async done(result) { this.persist(); return clone(result); }

    async load(names) {
      const s = this.st.state;
      const map = {
        courses: s.courses, ops: s.ops, reminders: s.reminders, changes: s.changes, rattrapages: s.rattrapages, certificates: s.certificates,
        translations: s.translations, buildings: s.buildings, buildingAliases: s.buildingAliases, rooms: s.rooms, roomAliases: s.roomAliases,
        tasks: s.tasks, syncRuns: s.syncRuns.slice().reverse().slice(0, 40), templates: s.templates, settings: this.settingRows(),
        modules: s.modules && s.modules.length ? s.modules : [], profiles: s.profiles.map(({ email, ...p }) => p), // eslint-disable-line no-unused-vars
      };
      const out = {};
      for (const k of Object.keys(map)) if (!names || names.includes(k)) out[k] = clone(map[k]);
      const last = s.syncRuns.slice().reverse().find((r) => r.status === 'success' || r.status === 'unchanged');
      out.duplicateIds = last ? last.duplicate_id_list || [] : [];
      return out;
    }

    async saveOps(courseId, version, patch) {
      this.staff();
      const p = Object.assign({}, patch);
      if ('material_status' in p || 'material_cost_amount' in p || 'material_cost_note' in p) {
        const c = this.st.find('courses', courseId);
        p.material_reviewed_hash = p.material_status === null ? null : (c ? c.renseignements_hash : null);
      }
      const row = this.st.upsertByKey('ops', courseId, version || 0, p, this.uid());
      if ('suivi' in p || 'building_override_id' in p || 'room_override_id' in p || 'material_status' in p) await this.derive();
      return this.done(row);
    }
    async saveCertificate(courseId, version, patch) {
      this.staff();
      const p = Object.assign({}, patch), now = iso();
      const cur = this.st.find('certificates', courseId) || {};
      if ('attendance_status' in p && p.attendance_status !== cur.attendance_status) Object.assign(p, p.attendance_status === 'unknown' ? { attendance_by: null, attendance_at: null } : { attendance_by: this.uid(), attendance_at: now });
      if ('cert_status' in p && p.cert_status !== cur.cert_status) {
        Object.assign(p, { cert_by: this.uid(), cert_at: now });
        if (p.cert_status === 'done') { const c = this.st.find('courses', courseId); p.course_fingerprint = C.workflows.certificateFingerprint(c); p.needs_review = false; }
      }
      if (p.needs_review === false && cur.needs_review !== false) { const c = this.st.find('courses', courseId); p.course_fingerprint = C.workflows.certificateFingerprint(c); }
      const row = this.st.upsertByKey('certificates', courseId, version || 0, p, this.uid());
      await this.derive();
      return this.done(row);
    }
    async saveTranslation(courseId, lang, version, patch) {
      this.staff();
      const s = this.st.state;
      let row = s.translations.find((t) => t.course_id === courseId && t.lang === lang);
      if (row && version && row.version !== version) throw err('conflict', 'conflict');
      if (!row && version) throw err('conflict', 'conflict');
      const before = clone(row);
      const p = Object.assign({}, patch);
      if (p.status === 'approved') Object.assign(p, { approved_by: this.uid(), approved_at: iso() }); else Object.assign(p, { approved_by: null, approved_at: null });
      if (!row) { row = Object.assign({ course_id: courseId, lang, version: 1, created_at: iso(), created_by: this.uid() }, p); s.translations.push(row); }
      else Object.assign(row, p, { version: row.version + 1, updated_at: iso(), updated_by: this.uid() });
      this.st.audit(before ? 'update' : 'insert', 'trula_translations', `${courseId}/${lang}`, before, row, this.uid());
      await this.derive();
      return this.done(row);
    }
    async saveRattrapage(rec, version) {
      this.staff();
      const errs = C.workflows.validateRattrapage(rec, C.dates.todayInLuxembourg());
      if (errs.length) throw Object.assign(err('validation', errs.join(' ')), { detail: errs.join(' ') });
      if (C.workflows.findDuplicate(this.st.state.rattrapages, rec)) throw err('23505', 'duplicate');
      const { id, ...patch } = rec;
      const row = id ? this.st.update('rattrapages', id, version, patch, this.uid()) : this.st.insert('rattrapages', patch, this.uid());
      await this.derive();
      return this.done(row);
    }
    async saveBuilding(rec, version) {
      this.need(['administrateur']);
      const { id, ...patch } = rec;
      if (patch.orientation_url && !/^https:\/\//.test(patch.orientation_url)) throw Object.assign(err('23514', 'URL'), { detail: 'Le lien d’orientation doit commencer par https://' });
      const dup = this.st.state.buildings.find((b) => b.id !== id && b.display_name.trim().toLowerCase() === String(patch.display_name || '').trim().toLowerCase());
      if (dup) throw err('23505', 'duplicate');
      const row = id ? this.st.update('buildings', id, version, patch, this.uid()) : this.st.insert('buildings', Object.assign({ id: 'demo-b-' + this.st.nid(), texts: {}, photos: [], active: true }, patch), this.uid());
      await this.derive();
      return this.done(row);
    }
    async saveRoom(rec, version) {
      this.need(['administrateur']);
      const { id, ...patch } = rec;
      const dup = this.st.state.rooms.find((r) => r.id !== id && r.building_id === patch.building_id && r.display_name.trim().toLowerCase() === String(patch.display_name || '').trim().toLowerCase());
      if (dup) throw err('23505', 'duplicate');
      const row = id ? this.st.update('rooms', id, version, patch, this.uid()) : this.st.insert('rooms', Object.assign({ id: 'demo-r-' + this.st.nid(), texts: {}, photos: [], active: true }, patch), this.uid());
      await this.derive();
      return this.done(row);
    }
    async addBuildingAlias(buildingId, alias, origin) {
      this.need(['administrateur']);
      const key = C.util.normKey(alias);
      if (!key) throw err('23514', 'empty');
      if (this.st.state.buildingAliases.some((a) => a.alias_key === key)) throw err('23505', 'duplicate');
      const row = this.st.insert('buildingAliases', { building_id: buildingId, alias: alias.trim(), alias_key: key, origin: origin || 'manual' }, this.uid());
      await this.derive();
      return this.done(row);
    }
    async removeBuildingAlias(id) { this.need(['administrateur']); this.st.remove('buildingAliases', id, this.uid()); await this.derive(); return this.done(true); }
    async addRoomAlias(roomId, buildingId, alias, origin) {
      this.need(['administrateur']);
      const key = C.util.normKey(alias);
      if (this.st.state.roomAliases.some((a) => a.building_id === buildingId && a.alias_key === key)) throw err('23505', 'duplicate');
      const row = this.st.insert('roomAliases', { room_id: roomId, building_id: buildingId, alias: alias.trim(), alias_key: key, origin: origin || 'manual' }, this.uid());
      await this.derive();
      return this.done(row);
    }
    async removeRoomAlias(id) { this.need(['administrateur']); this.st.remove('roomAliases', id, this.uid()); await this.derive(); return this.done(true); }
    async saveTemplate(kind, lang, version, subject, body) {
      this.need(['administrateur']);
      const s = this.st.state;
      let row = s.templates.find((t) => t.kind === kind && t.lang === lang);
      if ((row && row.version !== version) || (!row && version)) throw err('conflict', 'conflict');
      const before = clone(row);
      if (!row) { row = { kind, lang, subject, body, version: 1 }; s.templates.push(row); } else Object.assign(row, { subject, body, version: row.version + 1, updated_at: iso(), updated_by: this.uid() });
      this.st.audit(before ? 'update' : 'insert', 'trula_templates', `${kind}/${lang}`, before, row, this.uid());
      return this.done(row);
    }
    async saveSetting(key, version, value) {
      this.need(['administrateur']);
      const s = this.st.state;
      const cur = s.settings[key];
      if ((cur && cur.version !== version) || (!cur && version)) throw err('conflict', 'conflict');
      s.settings[key] = { value, version: (cur ? cur.version : 0) + 1 };
      this.st.audit(cur ? 'update' : 'insert', 'one_settings', key, cur ? { value: cur.value } : null, { value }, this.uid());
      await this.derive();
      return this.done({ key, value, version: s.settings[key].version });
    }
    async saveModule(rec, version) {
      this.need(['administrateur']);
      const s = this.st.state;
      if (!s.modules || !s.modules.length) s.modules = clone((root.UNIPOP_MODULES || []).filter((m) => !m.portal)).map((m) => Object.assign(m, { version: 1 }));
      // New modules can be added to an existing demo registry without resetting saved URLs.
      const def = (root.UNIPOP_MODULES || []).find((x) => x.id === rec.id && !x.portal);
      if (def && !s.modules.some((x) => x.id === rec.id)) s.modules.push(Object.assign(clone(def), { version: 1 }));
      const m = s.modules.find((x) => x.id === rec.id);
      if (!m || m.version !== version) throw err('conflict', 'conflict');
      if (rec.url && !UP.util.isSafeAppUrl(rec.url)) throw Object.assign(err('23514', 'url'), { detail: 'Adresse https:// ou chemin relatif uniquement.' });
      const before = clone(m);
      Object.assign(m, rec, { version: m.version + 1 });
      this.st.audit('update', 'one_modules', m.id, before, m, this.uid());
      return this.done(m);
    }
    async claimReminder(id, release) {
      this.staff();
      const r = this.st.find('reminders', id);
      if (release) { if (r.claimed_by === this.uid()) Object.assign(r, { claimed_by: null, claimed_at: null }); return this.done({ ok: true }); }
      if (r.claimed_by && r.claimed_by !== this.uid() && Date.now() - Date.parse(r.claimed_at) < 20 * 60000) return this.done({ ok: false, claimed_by: r.claimed_by, claimed_at: r.claimed_at });
      Object.assign(r, { claimed_by: this.uid(), claimed_at: iso() });
      return this.done({ ok: true });
    }
    async saveReminderDraft(id, version, draft) { this.staff(); return this.done(this.st.update('reminders', id, version, { draft }, this.uid(), 'draft')); }
    async markReminderSent(id, version, mode, subject, body, note) {
      this.staff();
      const r = this.st.find('reminders', id);
      if (!r) throw err('P0002', 'not found');
      if (r.version !== version) throw err('conflict', 'conflict');
      if (r.state === 'sent') throw err('40001', 'already_sent');
      if (r.claimed_by && r.claimed_by !== this.uid() && Date.now() - Date.parse(r.claimed_at) < 20 * 60000) throw err('40001', 'claimed');
      const row = this.st.update('reminders', id, version, Object.assign(C.reminders.markSentPatch(r, iso(), this.uid()), note ? { note } : {}), this.uid(), 'reminder_sent');
      const s = this.st.state;
      s.reminderVersions.push({ id: this.st.nid(), reminder_id: id, course_id: r.course_id, revision: r.revision, sent_at: iso(), sent_by: this.uid(), language_mode: mode, subject, body, fingerprint: r.fingerprint });
      s.commLogs.push({ id: this.st.nid(), course_id: r.course_id, entity_type: 'reminder', entity_id: id, action: 'marked_sent', language_mode: mode, note: note || null, created_by: this.uid(), created_at: iso() });
      for (const t of s.tasks) if (t.task_key === 'reminder:' + id && t.status === 'open') Object.assign(t, { status: 'resolved', resolved_at: iso(), resolved_by: this.uid(), source_rev: Math.max(t.source_rev || 0, r.revision) });
      await this.derive();
      return this.done(row);
    }
    async setReminderState(id, version, state, note) {
      this.staff();
      const r = this.st.find('reminders', id);
      const ok = (state === 'not_applicable' && ['open', 'resend_required'].includes(r.state)) || (state === 'open' && r.state === 'not_applicable');
      if (!ok || r.version !== version) throw err('conflict', 'conflict');
      const row = this.st.update('reminders', id, version, { state, note: note || r.note || null }, this.uid(), 'reminder_state');
      if (state === 'not_applicable') for (const t of this.st.state.tasks) if (t.task_key === 'reminder:' + id && t.status === 'open') Object.assign(t, { status: 'resolved', resolved_at: iso(), resolved_by: this.uid(), source_rev: Math.max(t.source_rev || 0, r.revision) });
      await this.derive();
      return this.done(row);
    }
    async ackChanges(ids, reason, note) {
      this.staff();
      let n = 0;
      for (const ch of this.st.state.changes) if (ids.includes(ch.id) && !ch.ack_at) {
        const before = clone(ch);
        Object.assign(ch, { ack_at: iso(), ack_by: this.uid(), reason_code: reason || ch.reason_code || null, reason_note: note || ch.reason_note || null });
        this.st.audit('update', 'trula_course_changes', ch.id, before, ch, this.uid()); n++;
      }
      const courses = new Set(this.st.state.changes.filter((c) => ids.includes(c.id)).map((c) => c.course_id));
      for (const t of this.st.state.tasks) {
        if (t.type !== 'change_ack' || t.status !== 'open' || !courses.has(t.course_id)) continue;
        const all = this.st.state.changes.filter((c) => c.course_id === t.course_id && c.requires_ack);
        if (all.every((c) => c.ack_at)) Object.assign(t, { status: 'resolved', resolved_at: iso(), resolved_by: this.uid(), source_rev: Math.max(...all.map((c) => c.id)) });
      }
      await this.derive();
      return this.done(n);
    }
    async setChangeComm(ids, status) {
      this.staff();
      for (const ch of this.st.state.changes) if (ids.includes(ch.id)) {
        const before = clone(ch);
        Object.assign(ch, { comm_status: status, comm_at: status === 'done' ? iso() : null, comm_by: status === 'done' ? this.uid() : null });
        this.st.audit('update', 'trula_course_changes', ch.id, before, ch, this.uid());
      }
      return this.done(ids.length);
    }
    async resolveTask(id, status, note) {
      this.staff();
      const t = this.st.find('tasks', id);
      if (!t || t.status !== 'open') throw err('conflict', 'conflict');
      const before = clone(t);
      Object.assign(t, { status, resolved_at: iso(), resolved_by: this.uid(), note: note || t.note || null });
      this.st.audit('update', 'trula_tasks', id, before, t, this.uid());
      return this.done(t);
    }
    async assignTask(id, userId) {
      this.staff();
      const t = this.st.find('tasks', id);
      if (!t || t.status !== 'open') throw err('conflict', 'conflict');
      const before = clone(t);
      t.assigned_to = userId || null;
      this.st.audit('update', 'trula_tasks', id, before, t, this.uid());
      return this.done(t);
    }
    async requestSync(opts) {
      this.staff();
      const o = opts || {};
      if (o.force && this.session.role !== 'administrateur') throw err('42501', 'forbidden');
      const settings = T.settingsFromRows(this.settingRows());
      if (o.mode === 'tasks') { await this.derive(); return this.done({ status: 'success', mode: 'tasks' }); }
      const today = C.dates.todayInLuxembourg();
      const fetchSource = o.simulateFailure
        ? async () => { throw new Error('délai dépassé (simulation)'); }
        : async () => ({ status: 200, json: T.demo.simulatedFeed(today, ++this.rounds) });
      const run = await C.engine.runSync({ adapter: this.st.adapter, now: new Date(), trigger: 'retry', userId: this.uid(), force: o.force, settings, fetchSource });
      return this.done(run);
    }
    async refreshDerived() { await this.derive(); return this.done({ ok: true }); }
    async listUsers() { this.need(['administrateur']); return clone(this.st.state.profiles); }
    async setUserRole(userId, role, active, name) {
      this.need(['administrateur']);
      if (userId === this.uid()) throw err('42501', 'self');
      const p = this.st.state.profiles.find((x) => x.user_id === userId);
      const before = clone(p);
      Object.assign(p, { role, active, display_name: name || p.display_name });
      this.st.audit('update', 'one_profiles', userId, before, p, this.uid());
      return this.done(true);
    }
    async createUser(payload) {
      this.need(['administrateur']);
      if (this.st.state.profiles.some((p) => p.email === payload.email)) throw err('23505', 'duplicate');
      const p = { user_id: 'demo-' + this.st.nid(), display_name: payload.display_name || payload.email.split('@')[0], email: payload.email, role: payload.role, active: true };
      this.st.state.profiles.push(p);
      this.st.audit('create_user', 'one_profiles', p.user_id, null, { email: p.email, role: p.role }, this.uid());
      return this.done({ ok: true, user_id: p.user_id });
    }
    async resetPassword() { this.need(['administrateur']); return { ok: true, demo: true }; }
    async loadPreferences() { return this.ls.get('unipop-one.demo.prefs.' + this.uid(), {}); }
    async savePreference(key, value) { const k = 'unipop-one.demo.prefs.' + this.uid(); const p = this.ls.get(k, {}); p[key] = value; this.ls.set(k, p); }
    async loadCourseHistory(courseId) {
      const s = this.st.state;
      return clone({ changes: s.changes.filter((c) => c.course_id === courseId), audit: s.audit.filter((a) => a.course_id === courseId || (a.entity === 'courses' && String(a.entity_id) === String(courseId))), versions: s.reminderVersions.filter((v) => v.course_id === courseId), comms: s.commLogs.filter((c) => c.course_id === courseId) });
    }
    async loadAudit(limit) { return clone(this.st.state.audit.slice().reverse().slice(0, limit || 300)); }
    async health() { return true; }
  }

  T.SupabaseBackend = SupabaseBackend;
  T.DemoBackend = DemoBackend;
  T.createBackend = (cfg) => (cfg.mode === 'supabase' ? new SupabaseBackend(cfg) : new DemoBackend(cfg));
})(typeof globalThis !== 'undefined' ? globalThis : this);
