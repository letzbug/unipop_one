/*
 * Module registry: one source for the portal tiles and the shared launcher.
 * Defaults: config/modules.js. Shared registry (Supabase table one_modules) overrides them
 * when a signed-in session is available. URLs are resolved against the UniPop ONE root folder.
 */
(function (root) {
  'use strict';
  const U = (root.UniPop = root.UniPop || {});

  // Root folder of UniPop ONE = parent of the /config/ folder holding modules.js.
  function detectRoot() {
    const s = Array.from(document.scripts).find((x) => /\/config\/modules\.js(\?|$)/.test(x.src));
    if (s) return new URL('../', s.src).href;
    return new URL('./', document.baseURI).href;
  }
  let rootUrl = null;
  let remote = null;

  function normalize(m) {
    return {
      id: String(m.id), name: String(m.name || m.id), description: String(m.description || ''), icon: String(m.icon || 'apps'),
      accent: /^#[0-9A-Fa-f]{6}$/.test(m.accent || '') ? m.accent : '#0D1C55', url: m.url || null,
      enabled: m.enabled !== false, verified: !!m.verified, planned: !!m.planned, sort_order: Number.isFinite(+m.sort_order) ? +m.sort_order : 100,
      counter_source: m.counter_source || null, portal: !!m.portal, version: m.version,
    };
  }

  function list() {
    const base = (root.UNIPOP_MODULES || []).map(normalize);
    const byId = new Map(base.map((m) => [m.id, m]));
    for (const r of remote || []) byId.set(r.id, Object.assign({}, byId.get(r.id) || {}, normalize(r), { portal: (byId.get(r.id) || {}).portal || false }));
    return [...byId.values()].filter((m) => m.enabled).sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
  }

  /** Launchable only when planned=false, url set, url safe, verified=true. */
  function status(m) {
    if (m.planned) return { launchable: false, key: 'planned', label: 'Bientôt disponible' };
    if (!m.url) return { launchable: false, key: 'unconfigured', label: 'À configurer' };
    if (!U.util.isSafeAppUrl(m.url)) return { launchable: false, key: 'unsafe', label: 'Adresse non autorisée' };
    if (!m.verified) return { launchable: false, key: 'unverified', label: 'Lien à vérifier' };
    return { launchable: true, key: 'ready', label: 'Ouvrir' };
  }

  function resolve(m) {
    if (!rootUrl) rootUrl = detectRoot();
    try { return new URL(m.url, rootUrl).href; } catch (e) { return null; }
  }

  U.registry = {
    list, status, resolve, normalize,
    setRemote(rows) { remote = Array.isArray(rows) ? rows : null; document.dispatchEvent(new CustomEvent('unipop:registry')); },
    get rootUrl() { if (!rootUrl) rootUrl = detectRoot(); return rootUrl; },
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
