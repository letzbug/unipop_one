/* TRULA shell: sign-in, top bar, navigation, router, global search, about. */
(function (root) {
  'use strict';
  const T = root.Trula, C = root.TrulaCore, UP = root.UniPop, util = UP.util, ui = T.ui, I = ui.I, esc = ui.esc;
  const S = T.state;
  const MEANING = 'Traitement des Rappels Unifiés et de la Logistique Administrative';
  T.MEANING = MEANING;

  const NAV = [
    ['dashboard', 'Tableau de bord', 'dashboard'],
    ['cours', 'Tous les cours', 'table'],
    ['rappels', 'Rappels', 'bell'],
    ['modifications', 'Modifications', 'diff'],
    ['rattrapages', 'Rattrapages', 'repeat'],
    ['certificats', 'Certificats', 'certificate'],
    ['batiments', 'Bâtiments et salles', 'building'],
    ['historique', 'Historique', 'history'],
    ['administration', 'Administration', 'settings'],
  ];
  T.views = T.views || {};

  /* ---------------- routing (hash: works under file://) ---------------- */
  function parseHash() {
    const h = location.hash.replace(/^#\/?/, '');
    const [path, query] = h.split('?');
    const params = Object.fromEntries(new URLSearchParams(query || ''));
    return { view: path || '', params };
  }
  T.navigate = (view, params) => {
    const q = new URLSearchParams(Object.entries(params || {}).filter(([, v]) => v != null && v !== '')).toString();
    const target = `#/${view}${q ? '?' + q : ''}`;
    if (location.hash === target) route(); else location.hash = target;
  };
  let current = null;
  function route() {
    if (!S.session) return;
    let { view, params } = parseHash();
    if (!view || !T.views[view]) { view = T.pref('home', 'dashboard') === 'cours' ? 'cours' : 'dashboard'; params = {}; }
    if (view === 'administration' && !T.can('edit')) { util.toast('L’administration est réservée aux gestionnaires et administrateurs.', { type: 'warn' }); view = 'dashboard'; }
    ui.closePanel(true);
    current = { view, params };
    document.querySelectorAll('.nav a').forEach((a) => a.setAttribute('aria-current', a.dataset.view === view ? 'page' : 'false'));
    renderView();
    document.title = `${T.views[view].title} — TRULA`;
  }
  T.currentRoute = () => current;
  function renderView() {
    const main = document.querySelector('.main');
    if (!main || !current || !S.ws) return;
    const scroll = main.scrollTop;
    const v = T.views[current.view];
    const el = document.createElement('div');
    el.className = 'view';
    try { v.render(el, current.params || {}); } catch (e) { console.error(e); el.innerHTML = `<div class="notice bad">${I('warning')}<div>Erreur d’affichage : ${esc(e.message)}</div></div>`; }
    const old = main.querySelector('.view');
    if (old) old.replaceWith(el); else main.prepend(el);
    if (T._keepScroll) { main.scrollTop = scroll; T._keepScroll = false; }
  }
  T.refreshView = () => { T._keepScroll = true; renderView(); };

  /* ---------------- shell ---------------- */
  function counts() {
    const ind = Object.fromEntries(S.indicators.map((i) => [i.key, i.count]));
    const openTasks = (S.data.tasks || []).filter((t) => t.status === 'open');
    return {
      dashboard: openTasks.filter((t) => t.priority === 1).length,
      rappels: (ind.rappels_a_envoyer || 0) + (ind.rappels_en_retard || 0) + (ind.rappels_a_renvoyer || 0),
      modifications: ind.cours_modifies || 0,
      rattrapages: (ind.rattrapages_a_organiser || 0) + (ind.rattrapages_a_communiquer || 0),
      certificats: (ind.certificats_a_preparer || 0) + (ind.presences_a_verifier || 0),
      batiments: openTasks.filter((t) => t.type === 'missing_building' || t.type === 'missing_room').length,
    };
  }

  function syncState() {
    const last = T.lastRun(), ok = T.lastSuccess();
    if (!ok) return { cls: 'bad', label: 'Jamais synchronisé', title: 'Aucune synchronisation réussie : les données ne sont pas disponibles.' };
    const ageH = (Date.now() - Date.parse(ok.finished_at || ok.started_at)) / 3600000;
    if (last && (last.status === 'failed' || last.status === 'rejected')) return { cls: 'bad', label: 'Échec · données du ' + util.formatDayTime(ok.finished_at || ok.started_at), title: 'Dernière tentative en échec. Données de la dernière synchronisation réussie affichées.' };
    if (ageH > 36) return { cls: 'warn', label: 'Synchronisé ' + util.ago(ok.finished_at || ok.started_at), title: 'Données anciennes : la synchronisation quotidienne ne s’est pas exécutée.' };
    return { cls: '', label: 'Synchronisé ' + util.ago(ok.finished_at || ok.started_at), title: 'Dernière synchronisation réussie : ' + util.formatDateTime(ok.finished_at || ok.started_at) };
  }

  /** The mandatory signature is a real element of index.html; keep it alive across re-renders. */
  function parkSignature() { const sig = document.getElementById('signature'); if (sig) document.body.appendChild(sig); return sig; }
  function renderShell() {
    parkSignature();
    const appRoot = document.getElementById('app-root');
    const u = S.session.user;
    const initials = (u.display_name || u.email || '?').split(/\s+/).map((x) => x[0]).join('').slice(0, 2).toUpperCase();
    const demo = S.backend.mode === 'demo';
    document.body.classList.toggle('has-demo', demo);
    document.body.classList.toggle('nav-collapsed', !!T.pref('navCollapsed', false));
    appRoot.innerHTML = `
      ${demo ? `<div class="demo-banner" role="note">Mode démonstration — données fictives enregistrées uniquement dans ce navigateur. Aucune donnée réelle n’est utilisée.<button class="btn small" data-act="demo-reset" type="button">Réinitialiser la démonstration</button></div>` : ''}
      <header class="topbar">
        <button class="btn quiet icon nav-toggle" data-act="nav" aria-label="Menu" style="color:#fff">${I('rows')}</button>
        <unipop-launcher current="trula"></unipop-launcher>
        <a class="app-name" href="#/dashboard" title="${esc(MEANING)}"><img src="../../assets/logo/unipop-sigle.png" alt="UniPop" width="30" height="22"><b>TRULA</b><small>Gestion opérationnelle des cours</small></a>
        <div class="search" role="search">
          <input type="search" id="globalSearch" placeholder="Rechercher un cours, un code, un formateur, un lieu…" aria-label="Recherche globale" autocomplete="off">
          ${I('search')}<kbd>Ctrl K</kbd>
          <div class="search-results" id="searchResults" hidden></div>
        </div>
        <div class="top-right">
          <button class="sync-pill" id="syncPill" type="button"><span class="dot"></span><span class="label"></span></button>
          <button class="user-btn" id="userBtn" type="button" aria-haspopup="true" aria-expanded="false"><span class="avatar">${esc(initials)}</span><span class="name"><span>${esc(u.display_name || u.email)}</span><br><span class="role">${esc(roleLabel(S.session.role))}</span></span>${I('chevronDown', 'i-tiny')}</button>
        </div>
      </header>
      <nav class="sidebar" aria-label="Navigation TRULA">
        <div class="nav">${NAV.map(([k, label, icon]) => `<a href="#/${k}" data-view="${k}" title="${esc(label)}">${I(icon)}<span>${esc(label)}</span><span class="count zero" data-count="${k}" hidden></span></a>`).join('')}</div>
        <div class="sidebar-foot">
          <button class="btn quiet small" data-act="about" type="button">${I('info')}<span>À propos de TRULA</span></button>
          <button class="btn quiet small icon collapse" data-act="collapse" type="button" aria-label="Réduire la navigation" title="Réduire la navigation">${I('chevronLeft')}</button>
        </div>
      </nav>
      <main class="main" id="main"></main>`;
    const sig = document.getElementById('signature');
    sig.hidden = false;
    appRoot.querySelector('.sidebar-foot').prepend(sig);
    wireShell(appRoot);
    updateChrome();
  }
  const roleLabel = (r) => ({ administrateur: 'Administrateur', gestionnaire: 'Gestionnaire', consultation: 'Consultation' }[r] || r);

  function updateChrome() {
    if (!document.querySelector('.topbar')) return;
    const c = counts();
    for (const [k, n] of Object.entries(c)) {
      const el = document.querySelector(`[data-count="${k}"]`);
      if (!el) continue;
      el.hidden = !n; el.textContent = n; el.className = 'count' + (k === 'dashboard' ? ' alert' : '');
    }
    const s = syncState();
    const pill = document.getElementById('syncPill');
    pill.className = 'sync-pill ' + s.cls; pill.title = s.title; pill.querySelector('.label').textContent = s.label;
  }

  function wireShell(appRoot) {
    appRoot.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-act]');
      if (!a) return;
      const act = a.dataset.act;
      if (act === 'about') about();
      if (act === 'collapse') { const v = !document.body.classList.contains('nav-collapsed'); document.body.classList.toggle('nav-collapsed', v); T.setPref('navCollapsed', v); }
      if (act === 'nav') document.body.classList.toggle('nav-open');
      if (act === 'demo-reset' && await util.confirm('Réinitialiser la démonstration', 'Toutes les actions faites dans la démonstration seront effacées et un jeu de données fictives neuf sera créé.', 'Réinitialiser')) {
        S.session = await S.backend.reset(); await T.load(); renderShell(); route(); util.toast('Démonstration réinitialisée.');
      }
    });
    document.querySelector('.nav').addEventListener('click', () => document.body.classList.remove('nav-open'));
    document.getElementById('syncPill').addEventListener('click', () => T.navigate('administration', { tab: 'sync' }));
    document.getElementById('userBtn').addEventListener('click', userMenu);
    wireSearch();
  }

  function userMenu(e) {
    e.stopPropagation();
    const btn = e.currentTarget;
    let m = document.querySelector('.menu');
    if (m) { m.remove(); btn.setAttribute('aria-expanded', 'false'); return; }
    m = document.createElement('div');
    m.className = 'menu'; m.setAttribute('role', 'menu');
    const demo = S.backend.mode === 'demo';
    const home = T.pref('home', 'dashboard');
    m.innerHTML = `
      <div class="menu-label">${esc(S.session.user.email || '')}</div>
      ${demo ? `<div class="menu-label">Changer d’utilisateur (démonstration)</div>${T.demo.USERS.map((p) => `<button role="menuitem" data-user="${p.user_id}">${p.user_id === S.session.user.id ? I('check') : I('user')}${esc(p.display_name)} — ${esc(roleLabel(p.role))}</button>`).join('')}<hr>` : ''}
      <div class="menu-label">Écran d’ouverture</div>
      <button role="menuitem" data-home="dashboard">${home === 'dashboard' ? I('check') : I('dashboard')}Vue tableau de bord</button>
      <button role="menuitem" data-home="cours">${home === 'cours' ? I('check') : I('table')}Vue tableau (tous les cours)</button>
      <hr>
      ${demo ? '' : `<button role="menuitem" data-m="password">${I('lock')}Changer le mot de passe</button>`}
      <button role="menuitem" data-m="about">${I('info')}À propos de TRULA</button>
      ${demo ? '' : `<button role="menuitem" data-m="logout">${I('logout')}Se déconnecter</button>`}`;
    document.querySelector('.topbar').appendChild(m);
    btn.setAttribute('aria-expanded', 'true');
    const close = () => { m.remove(); btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('click', close); };
    setTimeout(() => document.addEventListener('click', close));
    m.addEventListener('click', async (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.user) { S.session = S.backend.setUser(b.dataset.user); S.prefs = await S.backend.loadPreferences(); renderShell(); route(); util.toast(`Vous êtes maintenant ${T.userName(b.dataset.user)} (${roleLabel(S.session.role)}).`); }
      if (b.dataset.home) { T.setPref('home', b.dataset.home); util.toast(b.dataset.home === 'cours' ? 'TRULA s’ouvrira sur le tableau des cours.' : 'TRULA s’ouvrira sur le tableau de bord.'); }
      if (b.dataset.m === 'about') about();
      if (b.dataset.m === 'logout') { await S.backend.signOut(); location.hash = ''; location.reload(); }
      if (b.dataset.m === 'password') changePassword();
    });
  }

  async function changePassword() {
    const r = await util.dialog({
      title: 'Changer le mot de passe',
      html: `<label class="field"><span>Nouveau mot de passe</span><input type="password" name="p1" autocomplete="new-password" required minlength="12"></label>
             <label class="field"><span>Confirmer</span><input type="password" name="p2" autocomplete="new-password" required></label>
             <p class="muted" style="font-size:12.5px">Au moins 12 caractères, avec majuscule, minuscule et chiffre.</p>`,
      buttons: [{ value: 'cancel', label: 'Annuler' }, { value: 'ok', label: 'Enregistrer', primary: true }],
      validate: (f) => { const a = f.p1.value, b = f.p2.value; if (a !== b) return 'Les deux saisies diffèrent.'; if (a.length < 12 || !/[a-z]/.test(a) || !/[A-Z]/.test(a) || !/\d/.test(a)) return 'Mot de passe trop faible.'; return null; },
    });
    if (r.value !== 'ok') return;
    try { await S.backend.changePassword(r.data.get('p1')); util.toast('Mot de passe modifié.'); } catch (e) { util.toast(util.messageOf(e), { type: 'error' }); }
  }

  function about() {
    const b = root.UNIPOP_BUILD;
    const words = MEANING.split(' ');
    util.dialog({
      title: 'À propos de TRULA',
      html: `<div class="about-name">TRULA</div>
        <div class="about-meaning">${words.map((w) => (/^[A-ZÉ]/.test(w) ? `<span><b>${esc(w[0])}</b>${esc(w.slice(1))}</span>` : `<span>${esc(w)}</span>`)).join('')}</div>
        <p>Gestion opérationnelle des cours de UniPop : rappels J−${esc((S.settings.reminders && S.settings.reminders.leadDays) || 2)}, modifications de la source officielle, rattrapages, certificats, bâtiments et salles.</p>
        <dl class="kv" style="margin-top:12px">
          <dt>Version</dt><dd>${esc(b ? b.version : 'source')}${b ? ` (core ${esc(b.coreSha256)})` : ''}</dd>
          <dt>Données</dt><dd>${S.backend.mode === 'demo' ? 'Démonstration — données fictives dans ce navigateur' : 'Serveur partagé UniPop (Supabase)'}</dd>
          <dt>Source officielle</dt><dd>${esc(S.settings.sourceUrl || '')}</dd>
          <dt>Organisations</dt><dd>${esc(((S.settings.organizers || C.mapping.DEFAULT_ORGANIZERS).map((o) => o.label || o)).join(', '))}</dd>
          <dt>Espace de travail</dt><dd>UniPop ONE</dd>
        </dl>
        <p class="signature" style="margin-top:16px">Built by Frank G – Certified IBM AI Developer</p>`,
      buttons: [{ value: 'ok', label: 'Fermer', primary: true }],
    });
  }

  /* ---------------- global search ---------------- */
  function wireSearch() {
    const input = document.getElementById('globalSearch'), box = document.getElementById('searchResults');
    let hits = [], active = 0;
    const show = () => {
      const q = C.util.normKey(input.value);
      if (q.length < 2) { box.hidden = true; return; }
      hits = S.ws.views.filter((v) => C.util.normKey([v.course.code, v.course.title, v.course.trainer_names, v.course.loc_name, v.course.room_source, v.location.buildingRecord && v.location.buildingRecord.display_name].join(' ')).includes(q)).slice(0, 12);
      active = 0;
      box.innerHTML = hits.length ? hits.map((v, i) => `<button type="button" data-id="${v.course.id}" class="${i === 0 ? 'active' : ''}"><span class="code">${esc(v.course.code || v.course.id)}</span><span>${esc(v.course.title || '')}<br><span class="muted" style="font-size:12px">${esc(v.course.trainer_names || '')}</span></span><span class="muted" style="font-size:12px">${esc(ui.fmt(v.course.start_date))}</span></button>`).join('')
        : `<div class="empty" style="padding:12px">Aucun cours trouvé pour « ${esc(input.value)} ».</div>`;
      box.hidden = false;
    };
    input.addEventListener('input', util.debounce(show, 120));
    input.addEventListener('keydown', (e) => {
      const btns = Array.from(box.querySelectorAll('button'));
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, Math.min(btns.length - 1, active + (e.key === 'ArrowDown' ? 1 : -1))); btns.forEach((b, i) => b.classList.toggle('active', i === active)); }
      if (e.key === 'Enter' && hits[active]) { e.preventDefault(); open(hits[active].course.id); }
      if (e.key === 'Escape') { box.hidden = true; input.blur(); }
    });
    box.addEventListener('click', (e) => { const b = e.target.closest('button[data-id]'); if (b) open(+b.dataset.id); });
    input.addEventListener('blur', () => setTimeout(() => { box.hidden = true; }, 160));
    const open = (id) => { box.hidden = true; input.value = ''; T.openCourse(id); };
    document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.focus(); input.select(); } });
  }

  /* ---------------- sign-in ---------------- */
  function renderLogin(message) {
    parkSignature();
    const appRoot = document.getElementById('app-root');
    appRoot.innerHTML = `<div class="login"><form class="login-card" id="loginForm" autocomplete="on">
      <div class="brandline"><img src="../../assets/logo/unipop-sigle.png" alt="UniPop" width="38" height="28"><b>TRULA</b></div>
      <div class="meaning">${esc(MEANING)}</div>
      ${message ? `<div class="notice warn">${I('warning')}<div>${esc(message)}</div></div>` : ''}
      <label class="field"><span>Adresse e-mail professionnelle</span><input type="email" name="email" required autocomplete="username" autofocus></label>
      <label class="field"><span>Mot de passe</span><input type="password" name="password" required autocomplete="current-password"></label>
      <p id="loginError" role="alert" style="color:var(--red-fg);font-size:13px;min-height:1em"></p>
      <button class="btn primary" style="width:100%;justify-content:center;height:36px" type="submit">Se connecter</button>
      <p class="muted" style="font-size:12px;margin-top:12px">Les comptes sont créés par un administrateur. Session limitée à cet onglet ; déconnexion automatique après ${esc((S.cfg.session && S.cfg.session.idleMinutes) || 90)} minutes d’inactivité.</p>
    </form></div>`;
    const sig = document.getElementById('signature'); sig.hidden = false; appRoot.querySelector('.login-card').appendChild(sig);
    const form = document.getElementById('loginForm');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = form.querySelector('button[type=submit]');
      btn.disabled = true; btn.textContent = 'Connexion…';
      try { S.session = await S.backend.signIn(form.email.value.trim(), form.password.value); await start(); }
      catch (err) { document.getElementById('loginError').textContent = util.messageOf(err); btn.disabled = false; btn.textContent = 'Se connecter'; }
    });
  }

  function renderConfigError(e) {
    document.getElementById('app-root').innerHTML = `<div class="login"><div class="login-card"><div class="brandline"><img src="../../assets/logo/unipop-sigle.png" alt="UniPop" width="38" height="28"><b>TRULA</b></div>
      <div class="notice bad">${I('warning')}<div><b>Configuration à compléter.</b><br>${esc(e.message)}</div></div>
      <p style="font-size:13px">Ouvrez <code>config/unipop-config.js</code> dans le dossier UniPop ONE et renseignez l’adresse du projet Supabase et la clé publique, ou utilisez <code>mode: 'demo'</code>.</p></div></div>`;
  }

  async function start() {
    S.prefs = await S.backend.loadPreferences().catch(() => ({}));
    await T.load();
    renderShell();
    route();
    T.startPolling();
  }

  async function boot() {
    try { S.backend = T.createBackend(S.cfg); }
    catch (e) { renderConfigError(e); return; }
    T.on((why) => {
      if (why === 'data') {
        updateChrome();
        if (!document.querySelector('.main')) return;
        // Never re-render under someone who is typing: refresh once the field loses focus.
        const a = document.activeElement;
        if (a && a.closest('.view') && a.matches('input,textarea,select')) { if (!T._pending) { T._pending = true; a.addEventListener('blur', () => { T._pending = false; T.refreshView(); }, { once: true }); } }
        else T.refreshView();
      }
      if (why === 'signedOut') renderLogin('Votre session a expiré. Veuillez vous reconnecter.');
    });
    window.addEventListener('hashchange', route);
    try {
      S.session = await S.backend.init();
      if (!S.session) return renderLogin();
      await start();
    } catch (e) {
      if (e.code === 'inactive' || e.status === 401) return renderLogin(util.messageOf(e));
      document.getElementById('app-root').innerHTML = `<div class="login"><div class="login-card"><div class="notice bad">${I('warning')}<div><b>TRULA n’a pas pu charger les données.</b><br>${esc(util.messageOf(e))}</div></div><button class="btn" onclick="location.reload()">Réessayer</button></div></div>`;
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof globalThis !== 'undefined' ? globalThis : this);
