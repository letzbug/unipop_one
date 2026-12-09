/*
 * UniPop ONE — default module registry (used when no shared registry is available).
 * When Supabase is configured, administrators edit the registry in TRULA › Administration ›
 * Registre des modules; those values override this file.
 *
 * url: https://… or a path relative to the UniPop ONE folder. A module is launchable only when
 * enabled, verified and url are all set. Never put a URL here that has not been checked.
 */
window.UNIPOP_MODULES = [
  { id: 'one', name: 'UniPop ONE', description: 'Accueil de l’espace de travail', icon: 'apps', accent: '#0D1C55', url: './index.html', enabled: true, verified: true, planned: false, sort_order: 0, portal: true },
  { id: 'trula', name: 'TRULA', description: 'Gestion opérationnelle des cours', icon: 'trula', accent: '#2F6F73', url: './apps/trula/index.html', enabled: true, verified: true, planned: false, sort_order: 10, counter_source: 'trula' },
  { id: 'command', name: 'COMMAND', description: 'Planification et coordination', icon: 'command', accent: '#33508F', url: null, enabled: true, verified: false, planned: false, sort_order: 20 },
  { id: 'go', name: 'GO', description: 'Orientation et informations pratiques', icon: 'go', accent: '#2D7D6E', url: null, enabled: true, verified: false, planned: false, sort_order: 30 },
  { id: 'boost', name: 'BOOST', description: 'Promotion et suivi des inscriptions', icon: 'boost', accent: '#9A6A2A', url: null, enabled: true, verified: false, planned: false, sort_order: 40 },
  { id: 'inventory', name: 'INVENTORY', description: 'Gestion du matériel et du stock', icon: 'inventory', accent: '#4D6B80', url: null, enabled: true, verified: false, planned: false, sort_order: 50 },
  { id: 'local', name: 'LOCAL', description: 'Gestion des locaux', icon: 'local', accent: '#70649A', url: 'https://letzbug.github.io/unipop_local/', enabled: true, verified: true, planned: false, sort_order: 70 },
  { id: 'studio', name: 'STUDIO', description: 'Communication et création', icon: 'studio', accent: '#8C4F6B', url: null, enabled: true, verified: false, planned: false, sort_order: 60 },
];
