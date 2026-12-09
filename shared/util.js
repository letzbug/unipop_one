/* UniPop ONE — shared browser utilities (no dependencies, works under file://). */
(function (root) {
  'use strict';
  const U = (root.UniPop = root.UniPop || {});

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  /** Escape every value coming from the feed, the database or a user before it reaches innerHTML. */
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ESC[c]);
  const $ = (sel, rootEl) => (rootEl || document).querySelector(sel);
  const $$ = (sel, rootEl) => Array.from((rootEl || document).querySelectorAll(sel));

  function debounce(fn, ms) { let t; return function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms); }; }

  /** Storage that never throws (blocked storage, private mode, file:// quirks). */
  function store(kind) {
    let s = null;
    try { s = kind === 'session' ? root.sessionStorage : root.localStorage; const k = '__unipop_probe'; s.setItem(k, '1'); s.removeItem(k); } catch (e) { s = null; }
    const mem = new Map();
    return {
      available: !!s,
      get(k, fallback) { try { const v = s ? s.getItem(k) : mem.get(k); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; } },
      set(k, v) { const t = JSON.stringify(v); try { if (s) s.setItem(k, t); else mem.set(k, t); return true; } catch (e) { mem.set(k, t); return false; } },
      remove(k) { try { if (s) s.removeItem(k); mem.delete(k); } catch (e) { /* ignore */ } },
    };
  }

  /** Clipboard: async API when allowed, selection fallback otherwise (both work under file:// in Chromium). */
  async function copyText(text) {
    try {
      if (root.navigator && navigator.clipboard && root.isSecureContext) { await navigator.clipboard.writeText(text); return { ok: true, method: 'clipboard' }; }
    } catch (e) { /* fall back */ }
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return { ok, method: 'selection' };
  }

  function toast(message, opts) {
    const o = opts || {};
    let host = document.querySelector('.toasts');
    if (!host) { host = document.createElement('div'); host.className = 'toasts'; host.setAttribute('role', 'status'); host.setAttribute('aria-live', 'polite'); document.body.appendChild(host); }
    const t = document.createElement('div');
    t.className = 'toast' + (o.type ? ' ' + o.type : '');
    t.innerHTML = `<span>${esc(message)}</span>`;
    if (o.action) { const b = document.createElement('button'); b.type = 'button'; b.textContent = o.action.label; b.onclick = () => { o.action.run(); t.remove(); }; t.appendChild(b); }
    host.appendChild(t);
    setTimeout(() => t.remove(), o.duration || (o.type === 'error' ? 9000 : 4200));
    return t;
  }

  /** Modal dialog built on <dialog>. Returns a promise with the clicked button value. */
  function dialog(opts) {
    return new Promise((resolve) => {
      const d = document.createElement('dialog');
      d.className = 'one-dialog';
      if (opts.width) d.style.width = opts.width;
      d.innerHTML = `<form method="dialog">
        <div class="dialog-head"><h2>${esc(opts.title)}</h2><button class="btn quiet icon" value="cancel" aria-label="Fermer">${U.icons.icon('close')}</button></div>
        <div class="dialog-body">${opts.html || `<p>${esc(opts.text || '')}</p>`}</div>
        <div class="dialog-foot">${(opts.buttons || [{ value: 'cancel', label: 'Annuler' }, { value: 'ok', label: 'Confirmer', primary: true }])
          .map((b) => `<button class="btn${b.primary ? ' primary' : ''}${b.danger ? ' danger' : ''}" value="${esc(b.value)}">${esc(b.label)}</button>`).join('')}</div></form>`;
      document.body.appendChild(d);
      const form = d.querySelector('form');
      form.addEventListener('submit', (e) => {
        const v = e.submitter ? e.submitter.value : 'ok';
        if (v !== 'cancel' && opts.validate) {
          const err = opts.validate(form);
          if (err) { e.preventDefault(); const p = form.querySelector('.dialog-error') || Object.assign(document.createElement('p'), { className: 'dialog-error' }); p.style.color = 'var(--red-fg)'; p.textContent = err; form.querySelector('.dialog-body').appendChild(p); return; }
        }
        d._value = v; d._data = new FormData(form);
      });
      d.addEventListener('close', () => { const res = { value: d._value || 'cancel', data: d._data || null, form }; d.remove(); resolve(res); });
      d.showModal();
      if (opts.onOpen) opts.onOpen(d);
      const first = d.querySelector('[autofocus], .dialog-body input, .dialog-body select, .dialog-body textarea');
      if (first) first.focus();
    });
  }
  async function confirm(title, text, okLabel, danger) {
    const r = await dialog({ title, text, buttons: [{ value: 'cancel', label: 'Annuler' }, { value: 'ok', label: okLabel || 'Confirmer', primary: !danger, danger }] });
    return r.value === 'ok';
  }

  /** https://… or a relative path (./, ../, /). Everything else (javascript:, data:, http:) is refused. */
  function isSafeAppUrl(v) {
    if (typeof v !== 'string' || !v.trim()) return false;
    const s = v.trim();
    if (/^https:\/\/[^\s<>"']+$/i.test(s)) return true;
    if (/^(\.{1,2}\/|\/(?!\/))[^\s<>"':]*$/.test(s)) return true;
    return false;
  }

  const TZ = 'Europe/Luxembourg';
  let dtf = null, df = null;
  function formatDateTime(iso) {
    if (!iso) return '';
    const d = new Date(iso); if (isNaN(d)) return '';
    try {
      dtf = dtf || new Intl.DateTimeFormat('fr-LU', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      return dtf.format(d).replace(',', '');
    } catch (e) { return d.toISOString().slice(0, 16).replace('T', ' '); }
  }
  function formatDayTime(iso) {
    if (!iso) return '';
    const d = new Date(iso); if (isNaN(d)) return '';
    try { df = df || new Intl.DateTimeFormat('fr-LU', { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); return df.format(d); } catch (e) { return formatDateTime(iso); }
  }
  function ago(iso, now) {
    if (!iso) return '';
    const s = Math.round(((now || Date.now()) - new Date(iso).getTime()) / 1000);
    if (s < 60) return 'à l’instant';
    if (s < 3600) return `il y a ${Math.round(s / 60)} min`;
    if (s < 86400) return `il y a ${Math.round(s / 3600)} h`;
    return `il y a ${Math.round(s / 86400)} j`;
  }

  /** Error → French message for staff (never raw stack traces). */
  function messageOf(err) {
    if (!err) return 'Erreur inconnue.';
    if (err.code === 'conflict' || err.code === '40001' || /conflict/.test(err.message || '')) {
      if (/already_sent/.test(err.message)) return 'Ce rappel a déjà été marqué comme envoyé par une autre personne.';
      if (/claimed/.test(err.message)) return 'Un collègue est en train de traiter ce rappel. Réessayez dans quelques minutes ou coordonnez-vous.';
      return 'Cet élément a été modifié entre-temps par une autre personne. La version actuelle a été rechargée ; vos changements n’ont pas été enregistrés.';
    }
    if (err.code === '42501' || err.status === 401 || err.status === 403) return 'Action non autorisée pour votre rôle, ou session expirée.';
    if (err.code === '23505') return 'Cet élément existe déjà (doublon refusé).';
    if (err.code === '23514' || err.code === '22023' || err.code === 'validation') return 'Saisie refusée : ' + (err.detail || err.message || 'valeur invalide.');
    if (err.name === 'AbortError' || err.code === 'timeout') return 'Le serveur ne répond pas (délai dépassé). Vérifiez la connexion et réessayez.';
    if (err.code === 'network') return 'Connexion au serveur impossible. Vérifiez le réseau.';
    return err.message || String(err);
  }

  U.util = { esc, $, $$, debounce, store, copyText, toast, dialog, confirm, isSafeAppUrl, formatDateTime, formatDayTime, ago, messageOf, TZ };
})(typeof globalThis !== 'undefined' ? globalThis : this);
