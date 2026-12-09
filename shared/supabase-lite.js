/*
 * Minimal Supabase client (Auth + PostgREST + Edge Functions) using fetch only.
 * No library download, works from file:// (requests carry no cookies; Supabase answers CORS with *).
 * The session lives in sessionStorage of this tab only: closing the browser signs the user out.
 */
(function (root) {
  'use strict';
  const U = (root.UniPop = root.UniPop || {});
  const KEY = 'unipop-one.session.v1';
  const ACTIVITY = 'unipop-one.activity.v1';

  class ApiError extends Error {
    constructor(message, props) { super(message); Object.assign(this, props || {}); this.name = 'ApiError'; }
  }

  function create(cfg) {
    const url = String(cfg.supabaseUrl || '').replace(/\/+$/, '');
    const key = cfg.supabasePublishableKey || '';
    if (!/^https:\/\/[a-z0-9.-]+$/i.test(url) || !key) throw new ApiError('Configuration Supabase incomplète (adresse https et clé publique requises).', { code: 'config' });
    if (/service_role|^sb_secret_/i.test(key)) throw new ApiError('Une clé secrète a été placée dans la configuration. Remplacez-la immédiatement par la clé publique (publishable) et régénérez la clé secrète.', { code: 'config' });
    const ss = U.util.store('session');
    const idleMs = ((cfg.session && cfg.session.idleMinutes) || 90) * 60000;
    let session = ss.get(KEY, null);
    let refreshing = null;

    async function raw(path, init, timeoutMs) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs || 20000);
      let res;
      try { res = await fetch(url + path, Object.assign({ signal: ctrl.signal, credentials: 'omit', cache: 'no-store' }, init)); }
      catch (e) { throw new ApiError(e.name === 'AbortError' ? 'Délai dépassé' : 'Réseau indisponible', { code: e.name === 'AbortError' ? 'timeout' : 'network' }); }
      finally { clearTimeout(timer); }
      const text = await res.text();
      let body = null; try { body = text ? JSON.parse(text) : null; } catch (e) { body = { message: text }; }
      if (!res.ok) {
        const msg = (body && (body.message || body.msg || body.error_description || body.error)) || `HTTP ${res.status}`;
        throw new ApiError(msg, { status: res.status, code: (body && body.code) || String(res.status), detail: body && (body.details || body.hint) });
      }
      return { body, res };
    }

    function save(s) { session = s; if (s) ss.set(KEY, s); else ss.remove(KEY); }
    function touch() { ss.set(ACTIVITY, Date.now()); }
    function fromAuth(b) { return { access_token: b.access_token, refresh_token: b.refresh_token, expires_at: Date.now() + (b.expires_in || 3600) * 1000, user: { id: b.user && b.user.id, email: b.user && b.user.email } }; }

    async function refresh() {
      if (!session) throw new ApiError('Session expirée.', { status: 401 });
      if (refreshing) return refreshing;
      refreshing = (async () => {
        try {
          const { body } = await raw('/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: session.refresh_token }) });
          save(fromAuth(body));
        } catch (e) { save(null); throw new ApiError('Session expirée. Veuillez vous reconnecter.', { status: 401 }); }
      })();
      try { await refreshing; } finally { refreshing = null; }
    }

    async function token() {
      if (!session) throw new ApiError('Non connecté.', { status: 401 });
      const last = ss.get(ACTIVITY, Date.now());
      if (Date.now() - last > idleMs) { await signOut(); throw new ApiError('Déconnexion automatique après inactivité.', { status: 401, code: 'idle' }); }
      if (Date.now() > session.expires_at - 60000) await refresh();
      touch();
      return session.access_token;
    }

    async function request(path, init) {
      const go = async () => raw(path, Object.assign({}, init, { headers: Object.assign({ apikey: key, Authorization: 'Bearer ' + (await token()), 'Content-Type': 'application/json', Accept: 'application/json' }, (init && init.headers) || {}) }), init && init.timeout);
      try { return (await go()).body; }
      catch (e) { if (e.status === 401 && session && e.code !== 'idle') { await refresh(); return (await go()).body; } throw e; }
    }

    async function signIn(email, password) {
      const { body } = await raw('/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      save(fromAuth(body)); touch();
      return session;
    }
    async function signOut() {
      const s = session; save(null);
      if (s) { try { await raw('/auth/v1/logout', { method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + s.access_token } }, 5000); } catch (e) { /* local sign-out always succeeds */ } }
    }
    async function updatePassword(password) { return request('/auth/v1/user', { method: 'PUT', body: JSON.stringify({ password }) }); }

    const PAGE = 1000;
    async function selectAll(table, query) {
      const out = [];
      for (let offset = 0; ; offset += PAGE) {
        const rows = await request(`/rest/v1/${table}?${query || 'select=*'}&limit=${PAGE}&offset=${offset}`, { method: 'GET' });
        out.push(...rows);
        if (rows.length < PAGE) break;
      }
      return out;
    }
    const rpc = (name, params) => request(`/rest/v1/rpc/${name}`, { method: 'POST', body: JSON.stringify(params || {}) });
    /** PATCH with optimistic concurrency: filter on the version read; 0 rows = conflict. */
    async function patchVersioned(table, filter, version, patch) {
      const rows = await request(`/rest/v1/${table}?${filter}&version=eq.${encodeURIComponent(version)}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(Object.assign({}, patch, { version })) });
      if (!rows || !rows.length) throw new ApiError('conflict', { code: 'conflict' });
      return rows[0];
    }
    async function insert(table, row, upsert) {
      const rows = await request(`/rest/v1/${table}`, { method: 'POST', headers: { Prefer: 'return=representation' + (upsert ? ',resolution=merge-duplicates' : '') }, body: JSON.stringify(row) });
      return rows && rows[0];
    }
    const remove = (table, filter) => request(`/rest/v1/${table}?${filter}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
    const invoke = (fn, body) => request(`/functions/v1/${fn}`, { method: 'POST', body: JSON.stringify(body || {}), timeout: 120000 });

    return { url, signIn, signOut, refresh, updatePassword, request, selectAll, rpc, patchVersioned, insert, remove, invoke, get session() { return session; }, touch };
  }

  U.supabase = { create, ApiError };
})(typeof globalThis !== 'undefined' ? globalThis : this);
