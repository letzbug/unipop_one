/* TRULA view helpers: status chips, side panel, tabs, Excel-like data grid. */
(function (root) {
  'use strict';
  const T = (root.Trula = root.Trula || {});
  const C = root.TrulaCore, UP = root.UniPop, util = UP.util, I = UP.icons.icon;
  const esc = util.esc;

  const fmt = (iso) => (iso ? C.dates.formatShort(iso) : '');
  const fmtLong = (iso) => { const s = iso ? C.dates.formatLong(iso, 'fr') : ''; return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; };
  const chip = (tone, text, title) => `<span class="chip ${tone || ''}"${title ? ` title="${esc(title)}"` : ''}>${esc(text)}</span>`;

  const reminderChip = (st) => (st ? chip(C.reminders.STATUS[st].tone, C.reminders.STATUS[st].label) : '<span class="muted">—</span>');
  const enrollChip = (e) => chip(e.tone === 'neutral' ? '' : e.tone, C.enrollment.describe(e), e.label);
  const CERT_TONE = { not_ended: '', awaiting_attendance: 'yellow', attendance_complete: 'blue', to_prepare: 'blue', in_progress: 'violet', done: 'green', not_applicable: '' };
  const certChip = (cs) => chip(CERT_TONE[cs.stage], C.workflows.CERT_STAGES[cs.stage].label + (cs.needs_review ? ' · à revoir' : ''), cs.blockers.length ? cs.blockers.map((b) => b.label).join(', ') : '');
  const SUIVI_TONE = { a_confirmer: 'yellow', reporte: 'violet', annule: 'red', supprime: 'red' };
  const suiviChip = (s) => (s ? chip(SUIVI_TONE[s], C.workspace.SUIVI[s]) : '');
  const IMPACT = { high: ['red', 'Importante'], medium: ['yellow', 'Moyenne'], low: ['', 'Faible'], info: ['', 'Information'] };
  const impactChip = (i) => chip(IMPACT[i][0], IMPACT[i][1]);
  const RT_TONE = { a_organiser: 'red', en_preparation: 'yellow', date_confirmee: 'yellow', salle_confirmee: 'blue', a_communiquer: 'violet', communique: 'blue', realise: 'green', annule: '' };
  const rattChip = (s) => chip(RT_TONE[s], C.workflows.RATTRAPAGE_STATUS[s].label);
  const PRIO_TONE = { 1: 'red', 2: 'yellow', 3: 'blue', 4: '' };
  const prioChip = (p) => chip(PRIO_TONE[p], C.tasks.PRIORITY_LABEL[p]);

  function locationCell(v) {
    const b = v.location.building, r = v.location.room;
    const bName = v.location.buildingRecord ? v.location.buildingRecord.display_name : v.course.loc_name;
    const rName = v.location.roomRecord ? v.location.roomRecord.display_name : v.course.room_source;
    return {
      building: b.status === 'matched' ? `<span>${esc(bName)}</span>${b.via === 'manual' ? ' <span class="tag">manuel</span>' : ''}`
        : b.status === 'missing' ? '<span class="na">Non disponible</span>' : `<span class="warn-text" title="${b.status === 'ambiguous' ? 'Plusieurs bâtiments possibles' : 'Bâtiment non associé'}">${I('warning', 'i-inline')}${esc(v.course.loc_name || '')}</span>`,
      room: r.status === 'matched' ? `<span>${esc(rName)}</span>${r.via === 'manual' ? ' <span class="tag">manuel</span>' : ''}`
        : r.status === 'missing' ? '<span class="na">Non disponible</span>'
        : r.status === 'building_unresolved' ? `<span class="muted">${esc(v.course.room_source || '')}</span>`
        : `<span class="warn-text" title="${r.status === 'ambiguous' ? 'Plusieurs salles possibles' : 'Salle non associée'}">${I('warning', 'i-inline')}${esc(v.course.room_source || '')}</span>`,
    };
  }

  /* ---------- side panel (detail views without stacking modals) ---------- */
  let panelEl = null, lastFocus = null, onPanelClose = null;
  function openPanel(title, html, opts) {
    const o = opts || {};
    closePanel(true);
    lastFocus = document.activeElement;
    panelEl = document.createElement('aside');
    panelEl.className = 'side-panel' + (o.wide ? ' wide' : '');
    panelEl.setAttribute('role', 'dialog'); panelEl.setAttribute('aria-label', title);
    panelEl.innerHTML = `<div class="panel-head"><div class="panel-title">${o.titleHtml || `<h2>${esc(title)}</h2>`}</div><button class="btn quiet icon" data-close aria-label="Fermer le panneau">${I('close')}</button></div><div class="panel-body">${html}</div>`;
    document.querySelector('.main').appendChild(panelEl);
    const bar = document.querySelector('.topbar');
    if (bar) panelEl.style.top = Math.round(bar.getBoundingClientRect().bottom) + 'px';
    requestAnimationFrame(() => panelEl && panelEl.classList.add('open'));
    panelEl.querySelector('[data-close]').addEventListener('click', () => closePanel());
    onPanelClose = o.onClose || null;
    const f = panelEl.querySelector('[autofocus]') || panelEl.querySelector('[data-close]');
    if (f) f.focus();
    return panelEl;
  }
  function closePanel(silent) {
    if (!panelEl) return;
    const el = panelEl; panelEl = null;
    el.remove();
    if (onPanelClose) { const f = onPanelClose; onPanelClose = null; f(); }
    if (!silent && lastFocus && document.contains(lastFocus)) lastFocus.focus();
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panelEl && !document.querySelector('dialog[open]')) closePanel(); });

  function tabs(items, active, attr) {
    return `<div class="tabs" role="tablist">${items.map(([k, label, count]) => `<button type="button" role="tab" class="tab" ${attr || 'data-tab'}="${esc(k)}" aria-selected="${k === active}">${esc(label)}${count != null ? ` <span class="count ${count ? '' : 'zero'}">${count}</span>` : ''}</button>`).join('')}</div>`;
  }

  function options(list, value, empty) {
    return (empty != null ? `<option value="">${esc(empty)}</option>` : '') + list.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(value == null ? '' : value) ? ' selected' : ''}>${esc(l)}</option>`).join('');
  }

  /* ---------- Excel-like data grid ----------
   * columns: [{ key, label, width, group: 'source'|'ops', sort: (row)=>value, html: (row)=>string, text: (row)=>string (search/filter),
   *            filter: 'text'|'select', align, sticky, hidden(default) }]
   */
  function createGrid(host, cfg) {
    const g = {
      cols: cfg.columns, rows: [], sort: cfg.sort || null, filters: {}, widths: Object.assign({}, cfg.widths || {}), hidden: new Set(cfg.hidden || []), density: cfg.density || 'compact',
      onChange: cfg.onChange || (() => {}), onRow: cfg.onRow || (() => {}), onCell: cfg.onCell || null, emptyHtml: cfg.emptyHtml || '<div class="empty"><strong>Aucun cours ne correspond aux filtres.</strong>Élargissez la période ou effacez un filtre.</div>',
    };
    const visible = () => g.cols.filter((c) => !g.hidden.has(c.key));
    const textOf = (c, r) => (c.text ? c.text(r) : String(c.sort ? c.sort(r) ?? '' : ''));

    function filtered() {
      let rows = g.rows;
      for (const [k, v] of Object.entries(g.filters)) {
        if (!v) continue;
        const c = g.cols.find((x) => x.key === k); if (!c) continue;
        const needle = C.util.normKey(v);
        rows = rows.filter((r) => C.util.normKey(textOf(c, r)).includes(needle));
      }
      if (g.sort) {
        const c = g.cols.find((x) => x.key === g.sort.key);
        if (c && c.sort) {
          const dir = g.sort.dir === 'desc' ? -1 : 1;
          rows = rows.slice().sort((a, b) => {
            const va = c.sort(a), vb = c.sort(b);
            if (va == null && vb == null) return 0; if (va == null) return 1; if (vb == null) return -1;
            return (typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'fr', { numeric: true })) * dir;
          });
        }
      }
      return rows;
    }

    function renderHead() {
      const cols = visible();
      return `<colgroup>${cols.map((c) => `<col style="width:${g.widths[c.key] || c.width || 120}px">`).join('')}</colgroup>
        <thead><tr class="head-row">${cols.map((c) => {
          const s = g.sort && g.sort.key === c.key ? g.sort.dir : null;
          return `<th class="${c.group === 'ops' ? 'ops' : ''}${c.align ? ' ' + c.align : ''}" data-key="${c.key}" aria-sort="${s === 'asc' ? 'ascending' : s === 'desc' ? 'descending' : 'none'}" scope="col">
            <button type="button" class="th-btn" data-sort="${c.key}" ${c.sort ? '' : 'disabled'} title="${c.group === 'ops' ? 'Saisie TRULA (modifiable)' : 'Source officielle (lecture seule)'}">${c.group === 'ops' ? I('pencil', 'i-tiny') : ''}<span>${esc(c.label)}</span>${s ? I(s === 'asc' ? 'chevronDown' : 'chevronDown', 'i-tiny' + (s === 'desc' ? ' flip' : '')) : ''}</button>
            <span class="resize" data-resize="${c.key}" aria-hidden="true"></span></th>`;
        }).join('')}</tr>
        <tr class="filter-row">${cols.map((c) => `<th>${c.filter ? `<input type="search" data-filter="${c.key}" value="${esc(g.filters[c.key] || '')}" placeholder="Filtrer" aria-label="Filtrer ${esc(c.label)}">` : ''}</th>`).join('')}</tr></thead>`;
    }
    function renderBody() {
      const rows = filtered();
      const cols = visible();
      g.lastCount = rows.length;
      if (!rows.length) return `<tbody><tr><td colspan="${cols.length}">${g.emptyHtml}</td></tr></tbody>`;
      return `<tbody>${rows.map((r) => `<tr data-id="${esc(cfg.rowId(r))}" tabindex="-1"${cfg.rowClass ? ` class="${cfg.rowClass(r)}"` : ''}>${cols.map((c) => `<td class="${c.group === 'ops' ? 'ops' : ''}${c.align ? ' ' + c.align : ''}" data-key="${c.key}">${c.html(r)}</td>`).join('')}</tr>`).join('')}</tbody>`;
    }
    function render() {
      host.innerHTML = `<div class="grid-scroll ${g.density}"><table class="grid">${renderHead()}${renderBody()}</table></div>`;
      if (cfg.onRendered) cfg.onRendered(g.lastCount);
    }
    function renderRows() {
      const t = host.querySelector('table.grid'); if (!t) return render();
      t.querySelector('tbody').outerHTML = renderBody();
      if (cfg.onRendered) cfg.onRendered(g.lastCount);
    }

    host.addEventListener('click', (e) => {
      const sb = e.target.closest('[data-sort]');
      if (sb && !sb.disabled) {
        const k = sb.dataset.sort;
        g.sort = !g.sort || g.sort.key !== k ? { key: k, dir: 'asc' } : g.sort.dir === 'asc' ? { key: k, dir: 'desc' } : null;
        render(); g.onChange('sort'); return;
      }
      if (e.target.closest('.resize')) return;
      const td = e.target.closest('tbody td');
      if (td && g.onCell && td.classList.contains('ops') && !e.target.closest('a,button.row-link')) { const tr = td.parentElement; if (g.onCell(tr.dataset.id, td.dataset.key, td)) return; }
      const tr = e.target.closest('tbody tr[data-id]');
      if (tr && !e.target.closest('input,select,textarea,a,.cell-edit')) g.onRow(tr.dataset.id, tr);
    });
    host.addEventListener('keydown', (e) => {
      const tr = e.target.closest('tbody tr[data-id]');
      if (!tr) return;
      if (e.key === 'Enter') { e.preventDefault(); g.onRow(tr.dataset.id, tr); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = e.key === 'ArrowDown' ? tr.nextElementSibling : tr.previousElementSibling; if (n) n.focus(); }
    });
    host.addEventListener('input', util.debounce((e) => {
      const f = e.target.closest('[data-filter]'); if (!f) return;
      g.filters[f.dataset.filter] = f.value; renderRows(); g.onChange('filter');
    }, 200));
    host.addEventListener('pointerdown', (e) => {
      const h = e.target.closest('[data-resize]'); if (!h) return;
      e.preventDefault();
      const key = h.dataset.resize, th = h.parentElement, idx = Array.from(th.parentElement.children).indexOf(th);
      const col = host.querySelectorAll('col')[idx];
      const startX = e.clientX, startW = th.getBoundingClientRect().width;
      h.setPointerCapture(e.pointerId);
      const move = (ev) => { const w = Math.max(48, Math.min(700, Math.round(startW + ev.clientX - startX))); col.style.width = w + 'px'; g.widths[key] = w; };
      const up = () => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); g.onChange('widths'); };
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', up);
    });

    g.setRows = (rows) => { g.rows = rows; if (host.querySelector('table.grid')) renderRows(); else render(); };
    g.render = render;
    g.visibleRows = filtered;
    return g;
  }

  function emptyState(title, text, actionHtml) {
    return `<div class="empty"><strong>${esc(title)}</strong>${esc(text || '')}${actionHtml ? `<div style="margin-top:12px">${actionHtml}</div>` : ''}</div>`;
  }

  T.views = T.views || {};
  T.ui = { esc, I, fmt, fmtLong, chip, reminderChip, enrollChip, certChip, suiviChip, impactChip, rattChip, prioChip, locationCell, openPanel, closePanel, tabs, options, createGrid, emptyState,
    get panel() { return panelEl; } };
})(typeof globalThis !== 'undefined' ? globalThis : this);
