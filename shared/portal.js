/*
 * UniPop ONE portal: module plates from the registry, honest states, "le fil UniPop" (the line
 * that continues the sigle's bar and connects every application), opening sequence, interactions.
 * No fake numbers: counters appear only from a real source (TRULA session or labelled demo data).
 */
(function (root) {
  'use strict';
  const { util, registry, icons, portalArt } = root.UniPop;
  const { esc, $ } = util;
  const cfg = root.UNIPOP_CONFIG || { mode: 'demo' };
  const reduced = () => root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const short = document.documentElement.classList.contains('intro-short');
  const counters = {};
  let introStarted = false, introDone = false;

  /* ---------------- date & welcome (Europe/Luxembourg) ---------------- */
  function luxParts(d) {
    const parts = {};
    try { for (const p of new Intl.DateTimeFormat('fr-LU', { timeZone: util.TZ, year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d)) parts[p.type] = p.value; }
    catch (e) { parts.year = d.getFullYear(); parts.month = d.getMonth() + 1; parts.day = d.getDate(); parts.hour = String(d.getHours()).padStart(2, '0'); parts.minute = String(d.getMinutes()).padStart(2, '0'); }
    return { y: +parts.year, m: +parts.month, d: +parts.day, hh: parts.hour, mm: parts.minute };
  }
  function isoWeek(y, m, d) {
    const t = new Date(Date.UTC(y, m - 1, d));
    const day = (t.getUTCDay() + 6) % 7;
    t.setUTCDate(t.getUTCDate() - day + 3);
    const firstThu = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
    return 1 + Math.round(((t - firstThu) / 86400000 - 3 + ((firstThu.getUTCDay() + 6) % 7)) / 7);
  }
  function renderToday() {
    const now = new Date(), p = luxParts(now);
    let long = '';
    try { long = new Intl.DateTimeFormat('fr-LU', { timeZone: util.TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now); } catch (e) { long = `${p.d}/${p.m}/${p.y}`; }
    const ay = p.m >= 9 ? `${p.y}/${p.y + 1}` : `${p.y - 1}/${p.y}`; // same rule and format as the feed's anneeScolaire (September → August)
    $('#greeting').textContent = +p.hh >= 18 || +p.hh < 5 ? 'Bonsoir.' : 'Bonjour.';
    $('#today').innerHTML = `<span class="date">${esc(long.charAt(0).toUpperCase() + long.slice(1))}</span>
      <span class="facts"><span>Semaine <b>${isoWeek(p.y, p.m, p.d)}</b></span><span>Année scolaire <b>${esc(ay)}</b></span><span><b>${esc(p.hh)}:${esc(p.mm)}</b></span></span>`;
  }

  /* ---------------- plates ---------------- */
  function signals(m) {
    const c = m.counter_source && counters[m.counter_source];
    if (!c) return '';
    if (c.error) return `<span class="sig">${esc(c.error)}</span>`;
    const out = [`<span class="sig"><b>${c.open}</b> tâche${c.open === 1 ? '' : 's'} ouverte${c.open === 1 ? '' : 's'}</span>`];
    if (c.critical) out.push(`<span class="sig alert"><b>${c.critical}</b> critique${c.critical === 1 ? '' : 's'}</span>`);
    if (c.syncFailed) out.push(`<span class="sig alert">dernière synchronisation ${esc(c.syncFailed)}</span>`);
    else if (c.sync) out.push(`<span class="sig">synchronisé ${esc(c.sync)}</span>`);
    if (c.demo) out.push('<span class="sig demo">données de démonstration</span>');
    return out.join('');
  }

  function render() {
    const mods = registry.list().filter((m) => !m.portal);
    $('#apps').innerHTML = mods.map((m, i) => {
      const st = registry.status(m);
      const href = st.launchable ? registry.resolve(m) : null;
      const cls = `app is-${st.key}${st.launchable ? '' : ' draft'}`;
      const style = `--accent:${esc(portalArt.accent(m))};--i:${i}`;
      const inner = `<span class="plate">${portalArt.art(m)}</span>
        <span class="meta"><span class="name">${esc(m.name)}</span><span class="state"><i class="led" aria-hidden="true"></i>${esc(st.launchable ? 'Ouvrir' : st.label)}</span>
          <span class="desc">${esc(m.description)}</span><span class="signals" data-signals="${esc(m.id)}">${signals(m)}</span></span>`;
      return href
        ? `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener noreferrer" style="${style}" data-id="${esc(m.id)}" aria-label="${esc(m.name)} — ${esc(m.description)}">${inner}</a>`
        : `<button type="button" class="${cls}" style="${style}" data-id="${esc(m.id)}" aria-label="${esc(m.name)} — ${esc(m.description)} — ${esc(st.label)}">${inner}</button>`;
    }).join('');
    requestAnimationFrame(drawFil);
  }

  function refreshSignals() {
    for (const m of registry.list()) { const el = document.querySelector(`[data-signals="${CSS.escape(m.id)}"]`); if (el) el.innerHTML = signals(m); }
    drawFil();
  }

  /* ---------------- le fil UniPop ---------------- */
  // The sigle's bar occupies the top 21.4 % of the image (measured on the original asset).
  const BAR_CENTER = 0.109;
  // The line is drawn like a plotter: one segment for the spine, one per row (bus + ticks, drawn
  // continuously because browsers restart dash patterns at every subpath), all at the same speed.
  const SPEED = 1250; // px per second of the full opening; the short repeat runs 3.3x faster
  function drawFil() {
    const stage = $('#stage'), base = $('#filBase'), group = $('#filTiles');
    const tiles = Array.from(document.querySelectorAll('.app'));
    if (!tiles.length) return;
    const S = stage.getBoundingClientRect();
    const rel = (r) => ({ left: r.left - S.left, top: r.top - S.top, right: r.right - S.left, bottom: r.bottom - S.top, width: r.width, height: r.height });
    const L = rel($('#sigle').getBoundingClientRect());
    const start = { x: L.left, y: L.top + L.height * BAR_CENTER };
    const rects = tiles.map((t) => rel(t.getBoundingClientRect()));
    const gridLeft = Math.min(...rects.map((r) => r.left));
    const spineX = Math.max(8, Math.min(start.x, gridLeft) - Math.min(26, Math.max(12, gridLeft * 0.45)));
    const rows = [];
    rects.forEach((r, i) => { const row = rows.find((x) => Math.abs(x.top - r.top) < 4); if (row) row.items.push(i); else rows.push({ top: r.top, items: [i] }); });
    rows.sort((a, b) => a.top - b.top);
    const gap = rows.length > 1 ? rows[1].top - Math.max(...rows[0].items.map((i) => rects[i].bottom)) : 30;
    const busOffset = Math.max(10, Math.min(17, gap / 2));
    const lead = Math.abs(start.x - spineX);
    const segs = [], reach = new Array(tiles.length).fill(0), tilePaths = new Array(tiles.length);
    const lastBus = rows[rows.length - 1].top - busOffset;
    segs.push({ d: `M${start.x} ${start.y}H${spineX}V${lastBus}`, at: 0, len: lead + (lastBus - start.y) });
    for (const row of rows) {
      const busY = row.top - busOffset, at = lead + (busY - start.y); // distance along the spine to this row
      const xs = row.items.map((i) => ({ i, x: rects[i].left + 23 })).sort((a, b) => a.x - b.x);
      let d = `M${spineX} ${busY}`, len = 0, x0 = spineX;
      for (const { i, x } of xs) { // along the bus, down into the plate and back up: one continuous stroke
        const tick = rects[i].top + 1 - busY;
        d += `H${x}v${tick}v${-tick}`;
        len += (x - x0); reach[i] = at + len + tick; len += 2 * tick; x0 = x;
        tilePaths[i] = `M${start.x} ${start.y}H${spineX}V${busY}H${x}V${rects[i].top + 1}`;
      }
      segs.push({ d, at, len });
    }
    const paths = base.querySelectorAll('path');
    if (paths.length !== segs.length) base.innerHTML = segs.map(() => '<path/>').join('');
    base.querySelectorAll('path').forEach((p, n) => {
      p.setAttribute('d', segs[n].d);
      p.style.setProperty('--len', Math.ceil(segs[n].len + 2));
      p.style.setProperty('--at', (segs[n].at / SPEED).toFixed(3));
      p.style.setProperty('--dur', (segs[n].len / SPEED).toFixed(3));
    });
    group.innerHTML = tilePaths.map((p, i) => `<path class="fil-tile" data-for="${esc(tiles[i].dataset.id)}" d="${p}"/>`).join('');
    group.querySelectorAll('.fil-tile').forEach((p) => p.style.setProperty('--len', Math.ceil(p.getTotalLength() + 2)));
    if (!introStarted) startIntro(tiles, reach, segs);
  }
  // Runs once per page: each plate rises when the line reaches it. Later redraws (resize, fonts,
  // registry updates) only move the geometry and never replay or cut the sequence.
  function startIntro(tiles, reach, segs) {
    introStarted = true;
    const finish = () => { introDone = true; $('#fil').classList.add('settled'); document.body.classList.add('intro-done'); util.store('session').set('unipop-one.intro', 1); };
    if (reduced()) { tiles.forEach((t) => t.style.setProperty('--delay', '0s')); finish(); return; }
    const k = parseFloat(getComputedStyle(document.body).getPropertyValue('--intro')) || (short ? 0.3 : 1), start = 0.45 * k; // one knob in portal.css scales the whole opening
    $('#fil').style.setProperty('--k', k);
    tiles.forEach((t, i) => t.style.setProperty('--delay', `${(start + k * reach[i] / SPEED - 0.06).toFixed(3)}s`));
    const end = Math.max(...segs.map((x) => x.at + x.len)) / SPEED;
    setTimeout(finish, (start + k * end + 0.75 * k) * 1000);
  }
  const light = (id, on) => { const p = document.querySelector(`.fil-tile[data-for="${CSS.escape(id)}"]`); if (p) p.classList.toggle('lit', on); };

  /* ---------------- registry dialog (unchanged behaviour) ---------------- */
  async function showRegistry(focusId) {
    const rows = registry.list().map((m) => {
      const st = registry.status(m);
      return `<tr${m.id === focusId ? ' style="background:var(--turq-soft)"' : ''}><td><b>${esc(m.name)}</b><br><span style="color:var(--muted)">${esc(m.description)}</span></td><td>${esc(st.label)}</td><td>${m.url ? `<code>${esc(m.url)}</code>` : '—'}</td></tr>`;
    }).join('');
    await util.dialog({
      title: 'Registre des modules', width: 'min(720px, 94vw)',
      html: `<table class="registry-table"><thead><tr><th>Module</th><th>État</th><th>Adresse</th></tr></thead><tbody>${rows}</tbody></table>
        <p style="margin-top:14px;color:var(--muted);font-size:13px">Seules les adresses vérifiées (https ou chemin relatif) peuvent être ouvertes.
        ${cfg.mode === 'supabase' ? 'Les administrateurs modifient le registre dans TRULA › Administration › Registre des modules.' : 'Les modifications en démonstration sont locales au navigateur. Pour une configuration commune sans serveur, utilisez <code>config/modules.js</code>.'}</p>
        <p><a class="btn" href="./apps/trula/index.html#/administration?tab=modules" target="_blank" rel="noopener noreferrer">Ouvrir la configuration des modules</a></p>`,
      buttons: [{ value: 'ok', label: 'Fermer', primary: true }],
    });
  }

  /* ---------------- interactions ---------------- */
  function wire() {
    const apps = $('#apps');
    apps.addEventListener('pointermove', (e) => {
      const t = e.target.closest('.app'); if (!t) return;
      const r = t.getBoundingClientRect();
      t.style.setProperty('--mx', `${e.clientX - r.left}px`); t.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
    apps.addEventListener('pointerover', (e) => { const t = e.target.closest('.app'); if (t && !t.contains(e.relatedTarget)) light(t.dataset.id, true); });
    apps.addEventListener('pointerout', (e) => { const t = e.target.closest('.app'); if (t && !t.contains(e.relatedTarget)) light(t.dataset.id, false); });
    apps.addEventListener('focusin', (e) => { const t = e.target.closest('.app'); if (t) light(t.dataset.id, true); });
    apps.addEventListener('focusout', (e) => { const t = e.target.closest('.app'); if (t) light(t.dataset.id, false); });
    apps.addEventListener('click', (e) => {
      const t = e.target.closest('.app'); if (!t) return;
      if (t.tagName === 'BUTTON') { showRegistry(t.dataset.id); return; }
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1 || reduced()) return;
      // Native target=_blank keeps the portal visible and avoids popup blockers.
      t.classList.add('launch');
      setTimeout(() => t.classList.remove('launch'), 300);
    });
    // Arrow keys move between plates by their visual position.
    apps.addEventListener('keydown', (e) => {
      const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
      const cur = e.target.closest('.app'); if (!dir || !cur) return;
      const c = cur.getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2;
      let best = null, bestScore = Infinity;
      for (const t of apps.querySelectorAll('.app')) {
        if (t === cur) continue;
        const r = t.getBoundingClientRect(), dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy;
        const along = dx * dir[0] + dy * dir[1]; if (along <= 4) continue;
        const score = along + Math.abs(dir[0] ? dy : dx) * 2;
        if (score < bestScore) { bestScore = score; best = t; }
      }
      if (best) { e.preventDefault(); best.focus(); }
    });
    root.addEventListener('pageshow', (e) => { if (e.persisted) { document.body.classList.remove('leaving'); document.querySelectorAll('.app.launch').forEach((t) => t.classList.remove('launch')); } });
    let raf = 0;
    const redo = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(drawFil); };
    if (root.ResizeObserver) new ResizeObserver(redo).observe($('#stage')); else root.addEventListener('resize', redo);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(redo);
    $('#registryBtn').addEventListener('click', () => showRegistry());
  }

  /* ---------------- counters (real sources only) ---------------- */
  function demoCounters() {
    const st = util.store('local').get('unipop-one.demo.v1', null);
    if (!st || !Array.isArray(st.tasks)) return null;
    const open = st.tasks.filter((t) => t.status === 'open');
    return { open: open.length, critical: open.filter((t) => t.priority === 1).length, demo: true };
  }
  async function remoteData() {
    let client;
    try { client = root.UniPop.supabase.create(cfg); } catch (e) { return; }
    if (!client.session) return;
    $('#who').innerHTML = `${icons.icon('user')}<span>${esc(client.session.user.email || '')}</span>`;
    try {
      const [mods, c] = await Promise.all([client.selectAll('one_modules', 'select=*&order=sort_order'), client.rpc('trula_counts')]);
      if (c) {
        const last = c.last_sync && c.last_sync.status;
        counters.trula = { open: +c.open_tasks || 0, critical: +c.critical || 0, sync: c.last_success ? util.ago(c.last_success) : 'jamais',
          syncFailed: last === 'failed' ? 'en échec' : last === 'rejected' ? 'refusée (flux suspect)' : '' };
      }
      if (mods && mods.length) registry.setRemote(mods); else refreshSignals();
    } catch (e) {
      counters.trula = { error: e.status === 401 ? 'Session expirée — reconnectez-vous dans TRULA.' : 'Compteurs indisponibles.' };
      refreshSignals();
    }
  }

  /* ---------------- boot ---------------- */
  renderToday();
  setInterval(renderToday, 30000);
  $('#registryBtn').innerHTML = `${icons.icon('columns')}<span>Registre</span>`;
  const b = root.UNIPOP_BUILD;
  $('#version').textContent = `UniPop ONE ${b ? b.version : 'source'}`;
  if (cfg.mode === 'demo') {
    const pill = $('#modePill'); pill.hidden = false; pill.textContent = 'Démonstration — données fictives';
    pill.title = 'Mode démonstration : TRULA utilise des données fictives enregistrées uniquement dans ce navigateur.';
    const d = demoCounters(); if (d) counters.trula = d;
  }
  document.addEventListener('unipop:registry', () => render());
  wire();
  render();
  function refreshRegistry() {
    if (cfg.mode === 'supabase') { remoteData(); return; }
    const saved = util.store('local').get('unipop-one.demo.v1', null);
    const d = demoCounters(); if (d) counters.trula = d;
    registry.setRemote(saved && Array.isArray(saved.modules) ? saved.modules : null);
  }
  root.addEventListener('focus', refreshRegistry);
  root.addEventListener('storage', (e) => { if (cfg.mode === 'demo' && e.key === 'unipop-one.demo.v1') refreshRegistry(); });
  refreshRegistry();
})(typeof globalThis !== 'undefined' ? globalThis : this);
