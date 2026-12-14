/*
 * <unipop-launcher current="trula"></unipop-launcher>
 *
 * Reusable nine-square application launcher for every UniPop ONE module. Self-contained
 * (Shadow DOM: no CSS conflicts), so existing applications (COMMAND, GO, BOOST) can adopt it
 * later by adding two scripts — config/modules.js and this file — without being rewritten:
 *
 *   <script src="…/config/modules.js"></script>
 *   <script src="…/shared/app-launcher.js"></script>
 *   <unipop-launcher current="go"></unipop-launcher>
 *
 * Uses UniPop.registry when present (shared registry, status rules); otherwise reads
 * window.UNIPOP_MODULES directly with the same launchability rules.
 */
(function (root) {
  'use strict';
  if (!root.customElements || root.customElements.get('unipop-launcher')) return;

  const ICONS = {
    apps: '<rect x="3" y="3" width="3.2" height="3.2" rx=".6"/><rect x="8.4" y="3" width="3.2" height="3.2" rx=".6"/><rect x="13.8" y="3" width="3.2" height="3.2" rx=".6"/><rect x="3" y="8.4" width="3.2" height="3.2" rx=".6"/><rect x="8.4" y="8.4" width="3.2" height="3.2" rx=".6"/><rect x="13.8" y="8.4" width="3.2" height="3.2" rx=".6"/><rect x="3" y="13.8" width="3.2" height="3.2" rx=".6"/><rect x="8.4" y="13.8" width="3.2" height="3.2" rx=".6"/><rect x="13.8" y="13.8" width="3.2" height="3.2" rx=".6"/>',
    trula: '<path d="M4 4.5h12v11.5H4zM4 8h12"/><path d="m7 12 1.8 1.8L13 10"/>',
    command: '<rect x="3.5" y="4.5" width="13" height="12" rx="1"/><path d="M3.5 8.5h13M7 3v3M13 3v3M7 11.5h2M11 11.5h2M7 14h2"/>',
    go: '<path d="M10 17.5s5.5-5 5.5-9a5.5 5.5 0 0 0-11 0c0 4 5.5 9 5.5 9z"/><circle cx="10" cy="8.5" r="2"/>',
    boost: '<path d="M3.5 3.5v13h13M6.5 13l3-3.5 2.5 2 4-5.5"/>',
    inventory: '<path d="m10 3 6.5 3.5v7L10 17l-6.5-3.5v-7zM3.5 6.5 10 10l6.5-3.5M10 10v7"/>',
    local: '<path d="M3 17h14M4 17V7l6-4 6 4v10M8 17v-5h4v5M7 8h1M12 8h1"/>',
    newsletter: '<rect x="3" y="5" width="14" height="10.5" rx="1"/><path d="m3.5 5.8 6.5 5 6.5-5"/>',
    studio: '<rect x="3.5" y="3.5" width="13" height="13" rx="1"/><circle cx="13" cy="7" r="1.5"/><path d="m3.5 14 4-4 3.5 3.5 2-2 3.5 3.5"/>',
    pictures: '<rect x="3" y="4" width="14" height="12" rx="1"/><circle cx="13" cy="8" r="1.5"/><path d="m4 14 4-5 4 5 2-2 2 2"/>',
  };
  const svg = (name, size) => `<svg viewBox="0 0 20 20" width="${size || 20}" height="${size || 20}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.apps}</svg>`;
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function fallbackModules() {
    return (root.UNIPOP_MODULES || []).filter((m) => m.enabled !== false).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
  }
  function fallbackStatus(m) {
    if (m.planned) return { launchable: false, label: 'Bientôt disponible' };
    if (!m.url) return { launchable: false, label: 'À configurer' };
    const safe = /^https:\/\/[^\s<>"']+$/i.test(m.url) || /^(\.{1,2}\/|\/(?!\/))[^\s<>"':]*$/.test(m.url);
    if (!safe) return { launchable: false, label: 'Adresse non autorisée' };
    if (!m.verified) return { launchable: false, label: 'Lien à vérifier' };
    return { launchable: true, label: 'Ouvrir' };
  }
  function fallbackResolve(m) {
    const s = Array.from(document.scripts).find((x) => /\/config\/modules\.js(\?|$)/.test(x.src));
    try { return new URL(m.url, s ? new URL('../', s.src) : document.baseURI).href; } catch (e) { return null; }
  }

  const CSS = `
    :host { position: relative; display: inline-block; font: 14px/1.4 "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif; }
    button.trigger { width: 34px; height: 34px; display: grid; place-items: center; border: 0; border-radius: 5px; background: transparent; color: inherit; cursor: pointer; }
    button.trigger:hover, button.trigger[aria-expanded="true"] { background: rgba(182, 222, 223, .22); }
    button:focus-visible, a:focus-visible { outline: none; box-shadow: 0 0 0 2px #fff, 0 0 0 4px #0D1C55; }
    .panel { position: absolute; top: 42px; left: 0; z-index: 500; width: 344px; padding: 10px; background: #fff; color: #1B2440; border: 1px solid #D6DDDE; border-radius: 8px;
      box-shadow: 0 16px 40px rgba(13, 28, 85, .22); transform-origin: 18px 0; animation: pop .14s cubic-bezier(.2,.7,.2,1); }
    @keyframes pop { from { opacity: 0; transform: scale(.97) translateY(-4px); } to { opacity: 1; transform: none; } }
    .head { display: flex; justify-content: space-between; align-items: baseline; padding: 4px 6px 10px; border-bottom: 1px solid #E6EBEB; margin-bottom: 8px; }
    .head b { color: #0D1C55; font-size: 14px; }
    .head span { font-size: 11.5px; color: #56636A; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; }
    .app { position: relative; display: grid; justify-items: center; gap: 6px; padding: 12px 4px 10px; border-radius: 6px; text-decoration: none; color: #1B2440; border: 1px solid transparent; text-align: center; }
    a.app:hover { background: #F2F4F4; border-color: #E6EBEB; }
    .app .plate { width: 38px; height: 38px; display: grid; place-items: center; border-radius: 6px; color: #fff; background: var(--accent); position: relative; }
    .app[aria-current="page"] .plate::before { content: ""; position: absolute; left: -9px; top: 0; width: 14px; height: 4px; background: #B6DEDF; border-radius: 0 0 0 2px; }
    .app .name { font-size: 12px; font-weight: 700; letter-spacing: .02em; color: #0D1C55; }
    .app .state { font-size: 10.5px; color: #7D898E; line-height: 1.2; }
    .app.off { cursor: default; }
    .app.off .plate { background: #E8ECED; color: #7D898E; }
    .app.off .name { color: #56636A; }
    @media (prefers-reduced-motion: reduce) { .panel { animation: none; } }
  `;

  class Launcher extends HTMLElement {
    constructor() {
      super();
      this.root = this.attachShadow({ mode: 'open' });
      this.onDoc = (e) => { if (this.open && !e.composedPath().includes(this)) this.toggle(false); };
      this.onKey = (e) => this.key(e);
    }
    connectedCallback() {
      this.render();
      document.addEventListener('click', this.onDoc);
      document.addEventListener('unipop:registry', () => this.render());
    }
    disconnectedCallback() { document.removeEventListener('click', this.onDoc); }
    get open() { return this.hasAttribute('open'); }
    modules() {
      const R = root.UniPop && root.UniPop.registry;
      return (R ? R.list() : fallbackModules()).map((m) => ({ m, st: R ? R.status(m) : fallbackStatus(m), href: (R ? R.resolve(m) : fallbackResolve(m)) }));
    }
    render() {
      const cur = this.getAttribute('current') || '';
      const items = this.modules();
      this.root.innerHTML = `<style>${CSS}</style>
        <button class="trigger" type="button" aria-haspopup="true" aria-expanded="${this.open}" aria-label="Applications UniPop" title="Applications UniPop">${svg('apps')}</button>
        ${this.open ? `<div class="panel" role="menu" aria-label="Applications UniPop">
          <div class="head"><b>Applications</b><span>UniPop ONE</span></div>
          <div class="grid">${items.map(({ m, st, href }) => st.launchable && href
            ? `<a class="app" role="menuitem" href="${esc(href)}" target="_blank" rel="noopener noreferrer" ${m.id === cur ? 'aria-current="page"' : ''} style="--accent:${esc(m.accent)}"><span class="plate">${svg(m.icon, 20)}</span><span class="name">${esc(m.name)}</span><span class="state">${m.id === cur ? 'Application actuelle' : esc(m.description)}</span></a>`
            : `<span class="app off" role="menuitem" aria-disabled="true" tabindex="0" style="--accent:${esc(m.accent)}" title="${esc(m.description)}"><span class="plate">${svg(m.icon, 20)}</span><span class="name">${esc(m.name)}</span><span class="state">${esc(st.label)}</span></span>`).join('')}</div>
        </div>` : ''}`;
      this.root.querySelector('.trigger').addEventListener('click', (e) => { e.stopPropagation(); this.toggle(!this.open); });
      if (this.open) this.root.addEventListener('keydown', this.onKey);
    }
    toggle(v) {
      if (v) this.setAttribute('open', ''); else this.removeAttribute('open');
      this.render();
      if (v) { const first = this.root.querySelector('[aria-current="page"]') || this.root.querySelector('.app'); if (first) first.focus(); }
      else this.root.querySelector('.trigger').focus({ preventScroll: true });
    }
    key(e) {
      const apps = Array.from(this.root.querySelectorAll('.app'));
      const i = apps.indexOf(this.root.activeElement);
      const move = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[e.key];
      if (e.key === 'Escape') { e.preventDefault(); this.toggle(false); }
      else if (move && i >= 0) { e.preventDefault(); const n = apps[Math.max(0, Math.min(apps.length - 1, i + move))]; if (n) n.focus(); }
    }
  }
  root.customElements.define('unipop-launcher', Launcher);
})(typeof globalThis !== 'undefined' ? globalThis : this);
