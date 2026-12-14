/* UniPop ONE — default module registry. Shared Supabase registry overrides these defaults. */
window.UNIPOP_MODULES = [
  { id: 'one', name: 'UniPop ONE', description: 'Accueil de l’espace de travail', icon: 'apps', accent: '#0D1C55', url: './index.html', enabled: true, verified: true, planned: false, sort_order: 0, portal: true },
  { id: 'trula', name: 'TRULA', description: 'Gestion opérationnelle des cours', icon: 'trula', accent: '#2F6F73', url: './apps/trula/index.html', enabled: true, verified: true, planned: false, sort_order: 10, counter_source: 'trula' },
  { id: 'command', name: 'COMMAND', description: 'Planification et coordination', icon: 'command', accent: '#33508F', url: 'https://letzbug.github.io/command', enabled: true, verified: true, planned: false, sort_order: 20 },
  { id: 'go', name: 'GO', description: 'Orientation et informations pratiques', icon: 'go', accent: '#2D7D6E', url: 'https://letzbug.github.io/unipopgo', enabled: true, verified: true, planned: false, sort_order: 30 },
  { id: 'boost', name: 'BOOST', description: 'Promotion et suivi des inscriptions', icon: 'boost', accent: '#9A6A2A', url: 'https://letzbug.github.io/boost/', enabled: true, verified: true, planned: false, sort_order: 40 },
  { id: 'inventory', name: 'INVENTORY', description: 'Gestion du matériel et du stock', icon: 'inventory', accent: '#4D6B80', url: 'https://letzbug.github.io/inventory', enabled: true, verified: true, planned: false, sort_order: 50 },
  { id: 'local', name: 'LOCAL', description: 'Gestion des écrans d’affichage', icon: 'local', accent: '#70649A', url: 'https://letzbug.github.io/unipop_local/', enabled: true, verified: true, planned: false, sort_order: 70 },
  { id: 'studio', name: 'STUDIO', description: 'Communication et création', icon: 'studio', accent: '#8C4F6B', url: 'https://letzbug.github.io/visual_studio', enabled: true, verified: true, planned: false, sort_order: 60 },
  { id: 'newsletter', name: 'NEWSLETTER', description: 'Création et préparation des newsletters', icon: 'newsletter', accent: '#307D99', url: 'https://letzbug.github.io/newsletter/', enabled: true, verified: true, planned: false, sort_order: 80 },
  { id: 'pictures', name: 'PICTURES', description: 'Redimensionnement et optimisation des images', icon: 'pictures', accent: '#A36545', url: 'https://letzbug.github.io/pictures/', enabled: true, verified: true, planned: false, sort_order: 90 },
];
