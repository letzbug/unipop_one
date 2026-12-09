/*
 * TRULA demonstration data — FICTIONAL courses, trainers and people.
 * Building names follow UniPop's usual venues so the demo is recognisable; addresses and texts are
 * illustrative. The dataset is produced by the REAL engine: a baseline synchronization three days
 * ago, staff actions, then today's synchronization with modifications.
 */
(function (root) {
  'use strict';
  const T = (root.Trula = root.Trula || {});
  const C = root.TrulaCore, D = C.dates;

  const USERS = [
    { user_id: 'demo-admin', display_name: 'Alex Muller', email: 'alex.muller@demo.invalid', role: 'administrateur', active: true },
    { user_id: 'demo-gest', display_name: 'Sam Weber', email: 'sam.weber@demo.invalid', role: 'gestionnaire', active: true },
    { user_id: 'demo-gest2', display_name: 'Nora Kayser', email: 'nora.kayser@demo.invalid', role: 'gestionnaire', active: true },
    { user_id: 'demo-read', display_name: 'Lou Schmit', email: 'lou.schmit@demo.invalid', role: 'consultation', active: true },
  ];

  const t3 = (fr, de, en) => ({ fr, de, en });
  const BUILDINGS = [
    { id: 'demo-b-belval', source_name: 'UniPop Belval', display_name: 'UniPop Belval', address: '', postal_code: '4365', city: 'Esch-sur-Alzette', country: 'LU', active: true, orientation_url: null, go_location_id: null,
      texts: { access: t3('Accueil au rez-de-chaussée, suivre la signalétique UniPop.', 'Empfang im Erdgeschoss, bitte der UniPop-Beschilderung folgen.', 'Reception on the ground floor, follow the UniPop signs.'),
        transport: t3('Gare Belval-Université, puis 5 minutes à pied.', 'Bahnhof Belval-Université, danach 5 Minuten zu Fuß.', 'Belval-Université station, then a 5-minute walk.'),
        parking: t3('Parking public payant à proximité.', 'Kostenpflichtiges öffentliches Parkhaus in der Nähe.', 'Paid public car park nearby.'),
        accessibility: t3('Accès de plain-pied et ascenseur.', 'Stufenloser Zugang und Aufzug.', 'Step-free access and lift.') } },
    { id: 'demo-b-ifen-e', source_name: 'IFEN (Bâtiment E)', display_name: 'IFEN – Bâtiment E', address: '', postal_code: '4362', city: 'Esch-sur-Alzette', country: 'LU', active: true, texts: { access: t3('Entrée par le bâtiment E.', 'Eingang über Gebäude E.', 'Entrance through building E.') } },
    { id: 'demo-b-enad-f', source_name: 'ENAD (Bâtiment F)', display_name: 'ENAD – Bâtiment F', address: '', postal_code: '4362', city: 'Esch-sur-Alzette', country: 'LU', active: true, texts: {} },
    { id: 'demo-b-bonnevoie', source_name: 'Lycée de Bonnevoie', display_name: 'Lycée de Bonnevoie', address: '', postal_code: '1260', city: 'Luxembourg', country: 'LU', active: true, texts: { access: t3('Entrée des ateliers, côté cour.', 'Eingang der Werkstätten, auf der Hofseite.', 'Workshop entrance, courtyard side.') } },
    { id: 'demo-b-nordstad', source_name: 'UniPop Nordstad', display_name: 'UniPop Nordstad', address: '', postal_code: '', city: 'Ettelbruck', country: 'LU', active: true, texts: {} },
    { id: 'demo-b-cnfpc-sommet', source_name: 'CNFPC-Esch-sur-Alzette - Site Sommet', display_name: 'CNFPC Esch – Site Sommet', address: '', postal_code: '', city: 'Esch-sur-Alzette', country: 'LU', active: true, texts: {} },
    { id: 'demo-b-cnfpc-belval', source_name: 'CNFPC Esch – Site Belval', display_name: 'CNFPC Esch – Site Belval', address: '', postal_code: '', city: 'Esch-sur-Alzette', country: 'LU', active: true, texts: {} },
  ];
  const BUILDING_ALIASES = [
    { id: 1, building_id: 'demo-b-belval', alias: 'Université Populaire Belval', origin: 'excel' },
    { id: 2, building_id: 'demo-b-nordstad', alias: 'UniPop Nordtstad', origin: 'excel' },
    { id: 3, building_id: 'demo-b-bonnevoie', alias: 'Lycée Bonnevoie', origin: 'excel' },
  ].map((a) => Object.assign(a, { alias_key: C.util.normKey(a.alias) }));

  let rid = 0;
  const room = (b, name, extra) => Object.assign({ id: 'demo-r-' + (++rid), building_id: b, source_name: name, display_name: name, floor: '', room_number: '', capacity: null, texts: {}, active: true }, extra || {});
  const ROOMS = [
    room('demo-b-belval', 'C1.03.07', { floor: '3', texts: { orientation: t3('3e étage, aile C.', '3. Stock, Flügel C.', '3rd floor, wing C.') } }),
    room('demo-b-belval', 'C2.06.01', { floor: '6', texts: { orientation: t3('6e étage, première salle à droite de l’ascenseur.', '6. Stock, erster Raum rechts vom Aufzug.', '6th floor, first room right of the lift.') } }),
    room('demo-b-belval', 'C2.06.02', { floor: '6' }), room('demo-b-belval', 'C2.06.03', { floor: '6' }), room('demo-b-belval', 'C2.06.04', { floor: '6' }),
    room('demo-b-belval', 'C2.05.01', { floor: '5' }), room('demo-b-belval', 'D.02.13', { floor: '2' }),
    room('demo-b-ifen-e', 'E.00.02 Yoga', { display_name: 'E.00.02 (Yoga)', floor: 'rez-de-chaussée' }), room('demo-b-ifen-e', 'E.00.12 (Musekssall)', { floor: 'rez-de-chaussée' }),
    room('demo-b-enad-f', 'F.01.01 (Cuisine)', { floor: '1' }), room('demo-b-enad-f', 'F.01.08 Salle Poly', { display_name: 'F.01.08 (Salle polyvalente)', floor: '1' }), room('demo-b-enad-f', 'F.02.01 Artistique', { display_name: 'F.02.01 (Salle artistique)', floor: '2' }),
    room('demo-b-bonnevoie', 'ART 1'), room('demo-b-bonnevoie', 'ART 2'),
    room('demo-b-cnfpc-sommet', 'Hall 1'), room('demo-b-cnfpc-sommet', 'Hall 2'), room('demo-b-cnfpc-belval', 'Ferronnerie'),
  ];

  const LOC = {
    belval: { nom: 'Université Populaire Belval', localite: 'Esch-sur-Alzette', codePostal: '4365' },
    ifen: { nom: 'IFEN (Bâtiment E)', localite: 'Esch-sur-Alzette' },
    enad: { nom: 'ENAD (Bâtiment F)', localite: 'Esch-sur-Alzette' },
    bonnevoie: { nom: 'Lycée de Bonnevoie', localite: 'Luxembourg' },
    nordstad: { nom: 'UniPop Nordstad', localite: 'Ettelbruck' },
    cnfpc: { nom: 'CNFPC-Esch/Alzette', localite: 'Esch-sur-Alzette' },
  };
  const TRAINERS = [['Claire', 'MARTIN'], ['Luc', 'DUPONT'], ['Sofia', 'RICCI'], ['Jonas', 'KELLER'], ['Elena', 'COSTA'], ['Paul', 'BECKER'], ['Nadia', 'HADDAD'], ['Tom', 'REUTER'], ['Inès', 'FERREIRA'], ['Marie', 'LENTZ'], ['David', 'NEY'], ['Julie', 'FABER']];
  const DAYS_FR = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

  /** Raw record in the official feed format (DD/MM/YYYY, French schedule text …). */
  function course(today, s) {
    const start = D.addDays(today, s.d);
    const end = D.addDays(start, 7 * ((s.weeks || 1) - 1));
    const dmy = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
    const day = DAYS_FR[D.weekdayIndex(start)];
    const dur = s.dur || '2h30';
    const r = {
      id: s.id, coursId: s.code, coursCode: s.code, coursType: 'CLASSIQUE', anneeScolaire: D.academicYearOf(start),
      intitule: s.title, dateDebut: dmy(start), dateFin: dmy(end), duree: `${s.lessons || (s.weeks || 1) * 3} leçons`,
      horairePrevu: (s.weeks || 1) === 1 ? `${day} ${start.slice(8, 10)}-${start.slice(5, 7)}-${start.slice(0, 4)} à ${s.time || '18:00'} (durée ${dur})` : `${day} à ${s.time || '18:00'} (durée ${dur})`,
      horaires: [{ jour: day, heure: s.time || '18:00', duree: dur }],
      enseignants: (s.trainers || [0]).map((i) => ({ prenom: TRAINERS[i][0], nom: TRAINERS[i][1] })),
      nbPlaces: s.cap == null ? 10 : s.cap, cout: s.fee == null ? 60 : s.fee, format: 'PRESENTIEL', langueCoursCode: s.lang || 'FR',
      categorieCodeUnipop: s.cat || 'SCH', niveau: 'Tous les niveaux', onlineRegistration: true,
      adresseCours: Object.assign({}, LOC[s.loc || 'belval']), organisateur: s.org || { code: 'UNIPOP', nom: 'UniPop' },
    };
    if (s.enr !== undefined) r.nbInscrits = s.enr; // property absent ⇒ "Non disponible"
    if (s.room) r.adresseCours.salle = s.room;
    if (s.rens) r.renseignements = s.rens;
    return r;
  }

  const CERAMIQUE_RENS = 'Prévoir une tenue qui peut être salie. L’argile est fournie ; une participation de 15 € pour la cuisson est à régler sur place.';
  const YOGA_RENS_V1 = 'Apporter un tapis de yoga et une tenue confortable.';
  const YOGA_RENS_V2 = 'Apporter un tapis de yoga, une couverture et une tenue confortable.';

  function specs(version) {
    const v2 = version === 2;
    const list = [
      { id: 900101, code: 'AR-CER-12', title: 'Céramique : tournage pour débutants', cat: 'ART', d: 2, weeks: 8, enr: 6, cap: 10, room: 'C2.06.03', trainers: [0], rens: CERAMIQUE_RENS },
      { id: 900102, code: 'SO-STR-31', title: 'Gérer son stress au quotidien', cat: 'SCH', d: 2, weeks: 4, enr: 2, cap: 12, loc: 'ifen', room: 'E.00.02 (Yoga)', trainers: [1], dur: '1h40' },
      { id: 900103, code: 'LA-LUX-208', title: 'Luxembourgeois A1.1', cat: 'LAN', d: 1, weeks: 14, enr: 12, cap: 12, room: 'C2.06.01', trainers: [2], lang: 'LB', dur: '1h40' },
      { id: 900104, code: 'TIC-PY-7', title: 'Python pour tous : premiers programmes', cat: 'TIC', d: 3, weeks: 6, enr: v2 ? 13 : 12, cap: 12, room: 'C1.03.07', trainers: [3], rens: 'Apporter son ordinateur portable.' },
      { id: 900105, code: 'AR-AQU-19', title: 'Initiation à l’aquarelle', cat: 'ART', d: 5, weeks: 5, enr: 4, cap: 10, loc: 'bonnevoie', room: '..ART 1', trainers: [4], time: '14:00', rens: 'Matériel de base fourni. Un carnet d’aquarelle personnel est recommandé.' },
      { id: 900106, code: 'AR-CUIS-84', title: 'Cuisine végétarienne de saison', cat: 'ART', d: 6, weeks: 1, cap: 8, loc: 'enad', room: 'F.01.01 (Cuisine)', trainers: [5], dur: '3h20', rens: 'Participation aux ingrédients : 12 € à régler au formateur. Prévoir un tablier et des boîtes pour emporter.' },
      { id: 900107, code: 'SO-PHI-11', title: 'Café philo : le temps libre', cat: 'SCH', d: 4, weeks: 1, enr: 9, cap: 15, loc: 'nordstad', trainers: [6], dur: '1h40' },
      { id: 900108, code: 'SO-NAT-22', title: 'Balade botanique en Nordstad', cat: 'SCM', d: 9, weeks: 1, enr: 11, cap: 14, loc: 'nordstad', trainers: [7], time: '10:00', dur: '2h', org: { code: 'UNIPOP NORDSTAD', nom: 'UniPop Nordstad' } },
      { id: 900109, code: 'AR-MET-21', title: 'Ferronnerie d’art', cat: 'ART', d: 3, weeks: 10, enr: 10, cap: 12, loc: 'cnfpc', room: 'Hall 1', trainers: [8, 9], dur: '3h20' },
      { id: 900110, code: 'SCM-AST-5', title: 'Astronomie : le ciel d’hiver', cat: 'SCM', d: 12, weeks: 3, enr: 8, cap: 16, room: 'D2.19   C2.06.01', trainers: [10], time: '19:00' },
      { id: 900111, code: 'SO-PAR-40', title: 'Parentalité : apaiser les tensions', cat: 'SCH', d: 8, weeks: 1, enr: 1, cap: 10, room: 'C2.06.04', trainers: [11], dur: '1h40' },
      { id: 900112, code: 'AR-PHO-58', title: 'Photographie de nuit', cat: 'ART', d: v2 ? 9 : 2, weeks: 4, enr: 7, cap: 10, room: 'C2.06.02', trainers: [0] },
      { id: 900113, code: 'SO-YOG-130', title: 'Yoga du rire', cat: 'ACP', d: 4, weeks: 1, enr: 5, cap: 10, loc: 'ifen', room: v2 ? 'E.00.12 (Musekssall)' : 'E.00.02 (Yoga)', trainers: [1], time: '10:20', dur: '1h40', rens: v2 ? YOGA_RENS_V2 : YOGA_RENS_V1 },
      { id: 900114, code: 'AR-BIJ-50', title: 'Atelier de création de bijoux', cat: 'ART', d: 20, weeks: 12, enr: 10, cap: 10, room: 'C1.03.07', trainers: [2] },
      { id: 900115, code: 'LA-EN-77', title: 'English conversation B1', cat: 'LAN', d: 15, weeks: 10, enr: v2 ? 8 : 7, cap: 12, room: 'C2.06.02', trainers: [3], lang: 'EN', dur: '1h40' },
      { id: 900116, code: 'TIC-IA-3', title: 'Comprendre l’intelligence artificielle', cat: 'TIC', d: 25, weeks: 3, enr: 9, cap: 14, room: 'C2.04.02', trainers: [4] },
      { id: 900117, code: 'SO-COM-28', title: 'Communication bienveillante', cat: 'SCH', d: 30, weeks: 2, enr: 0, cap: 10, room: 'C2.06.04', trainers: v2 ? [9] : [5] },
      { id: 900118, code: 'LA-FR-112', title: 'Français A2', cat: 'LAN', d: -30, weeks: 16, enr: 11, cap: 14, room: 'C2.06.01', trainers: [6], dur: '1h40' },
      { id: 900119, code: 'AR-COU-121', title: 'Couture : les bases', cat: 'ART', d: -20, weeks: 10, enr: 8, cap: 8, loc: 'enad', room: 'F.02.01 (Salle artistique)', trainers: [7], dur: '3h20' },
      { id: 900120, code: 'SCM-JAR-9', title: 'Jardinage urbain', cat: 'SCM', d: -10, weeks: 6, enr: 9, cap: 12, room: 'C2.05.01', trainers: [8] },
      { id: 900121, code: 'AR-POT-44', title: 'Poterie du week-end', cat: 'ART', d: -21, weeks: 1, enr: 6, cap: 8, room: 'C2.06.03', trainers: [0], time: '09:00', dur: '3h20' },
      { id: 900122, code: 'SO-MED-38', title: 'Méditation de pleine conscience', cat: 'ACP', d: -54, weeks: 6, enr: 10, cap: 12, loc: 'ifen', room: 'E.00.02 (Yoga)', trainers: [1] },
      { id: 900123, code: 'LA-DE-91', title: 'Deutsch A1', cat: 'LAN', d: -98, weeks: 12, enr: 13, cap: 14, room: 'C2.06.02', trainers: [10], lang: 'DE', dur: '1h40' },
      { id: 900124, code: 'SCI-HIS-23', title: 'Histoire du Luxembourg', cat: 'SCH', d: -50, weeks: 6, enr: 12, cap: 16, room: 'D.02.13', trainers: [11] },
      { id: 900125, code: 'AR-CUIS-79', title: 'Pâtisserie de Noël', cat: 'ART', d: -5, weeks: 1, enr: 8, cap: 8, loc: 'enad', room: 'F.01.01 (Cuisine)', trainers: [5], time: '09:00', dur: '3h20' },
      { id: 900127, code: 'SO-COA-34', title: 'Coaching de carrière', cat: 'SCH', d: 3, weeks: 3, enr: 1, cap: 10, room: 'C2.06.04', trainers: [2] },
    ];
    if (!v2) list.push({ id: 900126, code: 'SO-BE-26', title: 'Sophrologie', cat: 'ACP', d: 18, weeks: 6, enr: 3, cap: 10, loc: 'ifen', room: 'E.00.02 (Yoga)', trainers: [6] });
    if (v2) list.push({ id: 900128, code: 'TIC-WEB-2', title: 'Créer son site web', cat: 'TIC', d: 40, weeks: 5, enr: 2, cap: 12, room: 'C1.03.07', trainers: [3] });
    // A wider catalogue so the table has realistic density.
    const FILL = [['Espagnol A1', 'LAN', 'LA-ES-'], ['Italien A2', 'LAN', 'LA-IT-'], ['Tricot et crochet', 'ART', 'AR-TRI-'], ['Excel : tableaux croisés', 'TIC', 'TIC-XL-'], ['Pilates', 'ACP', 'SO-PIL-'],
      ['Œnologie : vins de Moselle', 'ART', 'AR-OEN-'], ['Généalogie', 'SCH', 'SCI-GEN-'], ['Smartphone au quotidien', 'TIC', 'IN-DIG-'], ['Chant choral', 'ART', 'AR-MU-'], ['Portugais A1', 'LAN', 'LA-PT-'],
      ['Théâtre d’improvisation', 'ART', 'AR-THE-'], ['Premiers secours', 'SCM', 'SCM-SAN-'], ['Peinture acrylique', 'ART', 'AR-PEI-'], ['Lecture rapide', 'SCH', 'SCI-LEC-']];
    const rooms = ['C2.06.01', 'C2.06.02', 'C2.06.03', 'C2.06.04', 'C1.03.07', 'C2.05.01'];
    FILL.forEach(([title, cat, prefix], i) => {
      const enr = [9, 4, 12, 6, 0, 7, 10, 3, 11, 5, 8, 2, 6, 10][i];
      list.push({ id: 900200 + i, code: prefix + (20 + i * 3), title, cat, d: 11 + i * 4, weeks: 1 + (i % 6) * 2, enr: v2 && i === 3 ? enr + 2 : enr, cap: 12, room: rooms[i % rooms.length], trainers: [i % TRAINERS.length], time: ['18:00', '17:10', '19:00', '09:30'][i % 4], dur: ['1h40', '2h30', '3h20'][i % 3] });
    });
    return list;
  }

  /** Builds the demo store with the real engine. Returns a memory store. */
  async function build(nowDate) {
    const now = nowDate || new Date();
    const today = D.todayInLuxembourg(now);
    let clock = new Date(now.getTime() - 3 * 86400000);
    const st = C.memory.createMemoryStore({
      buildings: JSON.parse(JSON.stringify(BUILDINGS)), buildingAliases: JSON.parse(JSON.stringify(BUILDING_ALIASES)), rooms: JSON.parse(JSON.stringify(ROOMS)), roomAliases: [],
      profiles: JSON.parse(JSON.stringify(USERS)), settings: {},
    }, { clock: () => clock });
    const otherOrg = (today0) => { const r = course(today0, { id: 990001, code: 'X-OTHER-1', title: 'Cours d’un autre organisme', d: 5 }); r.organisateur = { code: 'A.C. DUDE ', nom: 'Ville de Dudelange' }; return r; };
    const feed = (v) => specs(v).map((s) => course(today, s)).concat([otherOrg(today)]);
    const at = (daysAgo, h, m) => new Date(now.getTime() - daysAgo * 86400000 + ((h || 0) * 60 + (m || 0)) * 60000);

    // 1) Baseline synchronization three days ago
    clock = at(3);
    await C.engine.runSync({ adapter: st.adapter, now: clock, trigger: 'cron', fetchSource: async () => ({ status: 200, json: feed(1) }) });

    // 2) What staff did since then
    clock = at(2, 1);
    const rem = (cid) => st.state.reminders.find((r) => r.course_id === cid);
    for (const [cid, who] of [[900112, 'demo-gest'], [900113, 'demo-gest2'], [900104, 'demo-gest'], [900109, 'demo-gest']]) {
      const r = rem(cid); if (!r) continue;
      st.update('reminders', r.id, r.version, C.reminders.markSentPatch(r, clock.toISOString(), who), who, 'reminder_sent');
      st.state.reminderVersions.push({ id: st.nid(), reminder_id: r.id, course_id: cid, revision: r.revision, sent_at: clock.toISOString(), sent_by: who, language_mode: 'multi', subject: 'Rappel / Erinnerung / Reminder', body: '(texte envoyé — démonstration)', fingerprint: r.fingerprint });
      st.state.commLogs.push({ id: st.nid(), course_id: cid, entity_type: 'reminder', entity_id: r.id, action: 'marked_sent', language_mode: 'multi', created_by: who, created_at: clock.toISOString() });
    }
    const ops = (cid, patch, who) => st.upsertByKey('ops', cid, 0, patch, who || 'demo-gest');
    ops(900105, { suivi: 'a_confirmer', responsable_id: 'demo-gest2', remarks: 'Salle ART 1 à confirmer avec le lycée.' });
    ops(900111, { responsable_id: 'demo-gest', remarks: 'Peu d’inscrits : relancer la communication avant décision.' });
    ops(900127, { suivi: 'annule', responsable_id: 'demo-admin', remarks: 'Annulé faute d’inscriptions (décision de la direction).' }, 'demo-admin');
    ops(900118, { responsable_id: 'demo-gest' });
    ops(900109, { remarks: 'Atelier ferronnerie : badge à demander à l’accueil.' });
    const c = (id) => st.state.courses.find((x) => x.id === id);
    st.state.translations.push(
      { course_id: 900101, lang: 'de', source_hash: c(900101).renseignements_hash, text: 'Bitte Kleidung tragen, die schmutzig werden darf. Der Ton wird gestellt; für das Brennen ist ein Beitrag von 15 € vor Ort zu zahlen.', status: 'approved', approved_by: 'demo-gest2', approved_at: clock.toISOString(), version: 1 },
      { course_id: 900113, lang: 'de', source_hash: c(900113).renseignements_hash, text: 'Bitte eine Yogamatte und bequeme Kleidung mitbringen.', status: 'approved', approved_by: 'demo-gest2', approved_at: clock.toISOString(), version: 1 },
      { course_id: 900113, lang: 'en', source_hash: c(900113).renseignements_hash, text: 'Please bring a yoga mat and comfortable clothes.', status: 'approved', approved_by: 'demo-gest2', approved_at: clock.toISOString(), version: 1 },
    );
    st.insert('certificates', { course_id: 900122, attendance_status: 'complete', attendance_by: 'demo-gest', attendance_at: clock.toISOString(), cert_status: 'pending' }, 'demo-gest');
    st.insert('certificates', { course_id: 900123, attendance_status: 'complete', attendance_by: 'demo-gest', attendance_at: at(10).toISOString(), cert_status: 'done', cert_by: 'demo-gest2', cert_at: at(6).toISOString(), course_fingerprint: C.workflows.certificateFingerprint(c(900123)) }, 'demo-gest2');
    st.insert('certificates', { course_id: 900124, attendance_status: 'complete', attendance_by: 'demo-gest', attendance_at: clock.toISOString(), cert_status: 'pending' }, 'demo-gest');
    st.insert('certificates', { course_id: 900125, attendance_status: 'complete', attendance_by: 'demo-gest2', attendance_at: clock.toISOString(), cert_status: 'in_progress', cert_by: 'demo-gest2', cert_at: clock.toISOString() }, 'demo-gest2');
    const rt = (r) => st.insert('rattrapages', Object.assign({ original_time: null, reason_note: '', replacement_time: null, replacement_end_time: null, building_id: null, room_id: null, location_note: '', responsible_id: 'demo-gest', remarks: '', trainer_comm: 'a_faire', participant_comm: 'a_faire', room_reservation: 'a_faire' }, r), 'demo-gest');
    rt({ course_id: 900118, original_date: D.addDays(today, -7), original_time: '18:00', reason_code: 'indisponibilite_formateur', replacement_date: D.addDays(today, 6), replacement_time: '18:00', replacement_end_time: '19:40', building_id: 'demo-b-belval', room_id: 'demo-r-2', trainer_comm: 'fait', room_reservation: 'confirmee', status: 'a_communiquer' });
    rt({ course_id: 900124, original_date: D.addDays(today, -15), reason_code: 'salle_indisponible', replacement_date: D.addDays(today, 5), replacement_time: '18:00', room_reservation: 'demandee', status: 'date_confirmee', remarks: 'Salle D.02.13 occupée ce jour-là.' });
    rt({ course_id: 900119, original_date: D.addDays(today, -6), reason_code: 'report_organisationnel', status: 'a_organiser' });
    rt({ course_id: 900120, original_date: D.addDays(today, -9), reason_code: 'indisponibilite_formateur', replacement_date: D.addDays(today, -2), replacement_time: '18:00', building_id: 'demo-b-belval', room_id: 'demo-r-6', trainer_comm: 'fait', participant_comm: 'fait', room_reservation: 'confirmee', status: 'realise' });

    // 3) Today's synchronization with modifications from the source
    clock = new Date(now.getTime() - 25 * 60000);
    await C.engine.runSync({ adapter: st.adapter, now: clock, trigger: 'cron', fetchSource: async () => ({ status: 200, json: feed(2) }) });
    // one change already acknowledged by a colleague
    const ack = st.state.changes.find((x) => x.course_id === 900117 && x.requires_ack);
    if (ack) Object.assign(ack, { ack_at: clock.toISOString(), ack_by: 'demo-gest2', reason_code: 'indisponibilite_formateur' });
    clock = now;
    await C.engine.refreshDerived(st.adapter, { now });
    st.state.demoBuiltAt = now.toISOString();
    st.state.demoToday = today;
    return st;
  }

  /** Feed used by "Simuler une synchronisation" (another postponement + enrollment movements). */
  function simulatedFeed(today, round) {
    const list = specs(2).map((s) => {
      const x = Object.assign({}, s);
      if (x.id === 900115) x.d = 15 + 7 * round; // English B1 postponed again
      if (x.id === 900102 && x.enr != null) x.enr += round; // more enrollments
      if (x.id === 900116) x.room = round % 2 ? 'C2.06.03' : 'C2.04.02';
      return course(today, x);
    });
    return list;
  }

  T.demo = { USERS, BUILDINGS, ROOMS, build, simulatedFeed };
})(typeof globalThis !== 'undefined' ? globalThis : this);
