/*
 * TRULA application state: one place that loads data, builds the workspace (shared core),
 * runs mutations with honest feedback and notifies views. Views never talk to a backend directly.
 */
(function (root) {
  'use strict';
  const T = (root.Trula = root.Trula || {});
  const C = root.TrulaCore, UP = root.UniPop, util = UP.util;

  /** one_settings rows → engine settings (same mapping as the Edge Function adapter). */
  T.settingsFromRows = function (rows) {
    const m = Object.fromEntries((rows || []).map((r) => [r.key, r.value]));
    return {
      sourceUrl: typeof m['source.url'] === 'string' ? m['source.url'] : 'https://www.unipop.lu/private/trainings.json',
      organizers: Array.isArray(m['source.organizers']) ? m['source.organizers'] : undefined,
      guards: m['source.guards'] || undefined,
      enrollment: m['enrollment.thresholds'] || undefined,
      reminders: m['reminders'] || undefined,
      tasks: Object.assign({}, m['tasks'] || {}, m['dashboard'] || {}),
      goSitesUrl: typeof m['go.sites_url'] === 'string' ? m['go.sites_url'] : 'https://raw.githubusercontent.com/letzbug/unipop_go_sites/main/sites.json',
    };
  };

  const S = {
    cfg: root.UNIPOP_CONFIG || { mode: 'demo' },
    backend: null, session: null, data: null, ws: null, indicators: [], today: null, settings: {}, prefs: {}, busy: 0, loadedAt: null, error: null,
  };
  const listeners = new Set();
  T.state = S;
  T.on = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
  T.emit = (why) => { for (const fn of listeners) { try { fn(why); } catch (e) { console.error(e); } } };

  T.role = () => (S.session ? S.session.role : null);
  T.can = (what) => {
    const r = T.role();
    if (what === 'edit') return r === 'administrateur' || r === 'gestionnaire';
    if (what === 'admin') return r === 'administrateur';
    return !!r;
  };
  T.userName = (id) => {
    if (!id) return '';
    const p = (S.data && S.data.profiles || []).find((x) => x.user_id === id);
    return p ? p.display_name : 'Utilisateur ' + String(id).slice(0, 6);
  };

  T.rebuild = function () {
    S.today = C.dates.todayInLuxembourg();
    S.settings = T.settingsFromRows(S.data.settings);
    const eng = { enrollment: S.settings.enrollment, reminders: S.settings.reminders };
    S.ws = C.workspace.build(S.data, S.today, eng);
    S.indicators = C.workspace.indicators(S.ws, S.today, S.settings.tasks);
    S.templates = {};
    for (const t of S.data.templates || []) { (S.templates[t.kind] = S.templates[t.kind] || {})[t.lang] = t; }
    if (S.data.modules && S.data.modules.length && UP.registry) UP.registry.setRemote(S.data.modules);
    T.emit('data');
  };

  T.load = async function (names) {
    S.busy++; T.emit('busy');
    try {
      const part = await S.backend.load(names);
      S.data = Object.assign(S.data || {}, part);
      S.loadedAt = Date.now(); S.error = null;
      T.rebuild();
    } catch (e) {
      S.error = e; T.emit('error');
      if (e.status === 401) T.emit('signedOut');
      throw e;
    } finally { S.busy--; T.emit('busy'); }
  };

  /** Tables to reload after each kind of mutation (no full reload on every interaction). */
  const AFTER = {
    ops: ['ops', 'reminders', 'tasks'], certificate: ['certificates', 'tasks'], translation: ['translations', 'tasks'], rattrapage: ['rattrapages', 'tasks'],
    reminder: ['reminders', 'tasks'], changes: ['changes', 'tasks'], task: ['tasks'], master: ['buildings', 'buildingAliases', 'rooms', 'roomAliases', 'tasks', 'ops'],
    template: ['templates'], setting: ['settings', 'reminders', 'tasks'], module: ['modules'], sync: null, profiles: ['profiles'],
  };
  /** Changes that alter derived reminders/tasks; server recomputes them (debounced). */
  const DERIVE = new Set(['ops', 'certificate', 'translation', 'rattrapage', 'master', 'setting']);

  /**
   * Runs a mutation. Success is shown only after the backend confirmed it.
   * Conflicts reload the current version and keep the user's text in the message.
   */
  T.act = async function (kind, label, fn, opts) {
    const o = opts || {};
    S.busy++; T.emit('busy');
    try {
      const res = await fn(S.backend);
      if (S.backend.mode === 'supabase' && DERIVE.has(kind)) { try { await S.backend.refreshDerived(); } catch (e) { /* next sync will recompute */ } }
      await T.load(AFTER[kind] === undefined ? null : AFTER[kind]);
      if (label) util.toast(label);
      return res;
    } catch (e) {
      const msg = util.messageOf(e);
      util.toast(msg, { type: 'error' });
      if (e.code === 'conflict' || e.code === '40001') { try { await T.load(AFTER[kind] || null); } catch (x) { /* already reported */ } }
      if (o.rethrow) throw e;
      return undefined;
    } finally { S.busy--; T.emit('busy'); }
  };

  /* ---------- preferences (per user, remembered) ---------- */
  T.pref = (key, fallback) => (S.prefs && key in S.prefs ? S.prefs[key] : fallback);
  const pending = new Map();
  function flushPrefs() {
    const items = [...pending.entries()]; pending.clear();
    for (const [key, value] of items) S.backend.savePreference(key, value).catch(() => util.toast('Préférence non enregistrée sur le serveur (conservée pour cette session).', { type: 'warn' }));
  }
  const flushLater = util.debounce(flushPrefs, 500);
  T.setPref = (key, value) => { S.prefs[key] = value; pending.set(key, value); flushLater(); };
  root.addEventListener('pagehide', flushPrefs);

  /* ---------- background refresh (visible tab only, light) ---------- */
  let timer = null;
  T.startPolling = function () {
    const min = (S.cfg.refreshMinutes || 5) * 60000;
    clearInterval(timer);
    timer = setInterval(() => { if (document.visibilityState === 'visible' && !S.busy && S.session) T.load().catch(() => {}); }, min);
  };

  /* ---------- helpers used by several views ---------- */
  T.course = (id) => S.ws && S.ws.byId.get(id);
  T.buildingName = (id) => { const b = (S.data.buildings || []).find((x) => x.id === id); return b ? b.display_name : ''; };
  T.roomName = (id) => { const r = (S.data.rooms || []).find((x) => x.id === id); return r ? r.display_name : ''; };
  T.lastRun = () => (S.data && S.data.syncRuns && S.data.syncRuns[0]) || null;
  T.lastSuccess = () => (S.data && S.data.syncRuns || []).find((r) => r.status === 'success' || r.status === 'unchanged') || null;
})(typeof globalThis !== 'undefined' ? globalThis : this);
