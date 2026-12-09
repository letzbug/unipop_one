/* UniPop ONE icon set — drawn on a 20 × 20 grid, 1.6 px strokes, no external icon font. */
(function (root) {
  'use strict';
  const U = (root.UniPop = root.UniPop || {});
  const P = {
    apps: '<rect x="3" y="3" width="3.2" height="3.2" rx=".6"/><rect x="8.4" y="3" width="3.2" height="3.2" rx=".6"/><rect x="13.8" y="3" width="3.2" height="3.2" rx=".6"/><rect x="3" y="8.4" width="3.2" height="3.2" rx=".6"/><rect x="8.4" y="8.4" width="3.2" height="3.2" rx=".6"/><rect x="13.8" y="8.4" width="3.2" height="3.2" rx=".6"/><rect x="3" y="13.8" width="3.2" height="3.2" rx=".6"/><rect x="8.4" y="13.8" width="3.2" height="3.2" rx=".6"/><rect x="13.8" y="13.8" width="3.2" height="3.2" rx=".6"/>',
    dashboard: '<path d="M3.5 10.5h5v6h-5zM3.5 3.5h5v4h-5zM11.5 3.5h5v7h-5zM11.5 13.5h5v3h-5z"/>',
    table: '<path d="M3 4.5h14v11H3zM3 8.2h14M3 11.8h14M7.6 4.5v11"/>',
    bell: '<path d="M5.5 13.5V9a4.5 4.5 0 0 1 9 0v4.5l1.3 1.5H4.2zM8.4 16.8a1.7 1.7 0 0 0 3.2 0"/>',
    diff: '<path d="M4 6h7.5M8.5 3l3 3-3 3M16 14H8.5M11.5 11l-3 3 3 3"/>',
    repeat: '<path d="M4 6.5h9.5a2.5 2.5 0 0 1 2.5 2.5v.5M13 4l2.6 2.5L13 9M16 13.5H6.5A2.5 2.5 0 0 1 4 11v-.5M7 16l-2.6-2.5L7 11"/>',
    certificate: '<path d="M4 3.5h12v9H4zM7 6.5h6M7 9h4"/><circle cx="12.5" cy="14" r="2"/><path d="M11.3 15.6 10.8 18l1.7-.9 1.7.9-.5-2.4"/>',
    building: '<path d="M4 17V4.5L11 3v14M11 7.5l5 1.5V17M3 17h14M6.5 7h2M6.5 10h2M6.5 13h2M13.3 11h1M13.3 13.5h1"/>',
    history: '<path d="M3.6 10a6.4 6.4 0 1 0 1.9-4.6M3.5 3.5v3h3M10 6.5V10l2.5 1.6"/>',
    settings: '<path d="M4 5.5h5M13 5.5h3M4 10h2M10 10h6M4 14.5h7M15 14.5h1"/><circle cx="11" cy="5.5" r="1.7"/><circle cx="8" cy="10" r="1.7"/><circle cx="13" cy="14.5" r="1.7"/>',
    search: '<circle cx="8.7" cy="8.7" r="5"/><path d="m12.4 12.4 4.1 4.1"/>',
    sync: '<path d="M16 9.5A6 6 0 0 0 5.2 6.3M4 10.5a6 6 0 0 0 10.8 3.2M5 3v3.5h3.5M15 17v-3.5h-3.5"/>',
    user: '<circle cx="10" cy="7" r="3.2"/><path d="M3.8 17a6.2 6.2 0 0 1 12.4 0"/>',
    chevronDown: '<path d="m5.5 8 4.5 4.5L14.5 8"/>',
    chevronRight: '<path d="m8 5.5 4.5 4.5L8 14.5"/>',
    chevronLeft: '<path d="M12 5.5 7.5 10l4.5 4.5"/>',
    close: '<path d="m5.5 5.5 9 9M14.5 5.5l-9 9"/>',
    copy: '<rect x="6.5" y="6.5" width="9.5" height="10" rx="1.2"/><path d="M4 13V4.8C4 4.4 4.4 4 4.8 4H12"/>',
    check: '<path d="m4.5 10.5 3.5 3.5 7.5-8"/>',
    pencil: '<path d="m4 16 1-3.8 8.3-8.3a1.9 1.9 0 0 1 2.7 2.7L7.7 15zM12 5.2 14.8 8"/>',
    filter: '<path d="M3.5 4.5h13l-5 6v5l-3 1.5v-6.5z"/>',
    columns: '<path d="M3.5 4h13v12h-13zM8 4v12M12 4v12"/>',
    expand: '<path d="M4 8V4h4M16 8V4h-4M4 12v4h4M16 12v4h-4"/>',
    collapse: '<path d="M8 4v4H4M12 4v4h4M8 16v-4H4M12 16v-4h4"/>',
    rows: '<path d="M3.5 5h13M3.5 10h13M3.5 15h13"/>',
    plus: '<path d="M10 4v12M4 10h12"/>',
    trash: '<path d="M4 6h12M8 6V4h4v2M5.5 6l.8 10.5h7.4L14.5 6"/>',
    warning: '<path d="M10 3.5 17 16H3zM10 8v3.5M10 13.6v.4"/>',
    info: '<circle cx="10" cy="10" r="6.8"/><path d="M10 9v4.5M10 6.6v.3"/>',
    external: '<path d="M11 4h5v5M16 4l-7 7M14 12v4H4V6h4"/>',
    mail: '<rect x="3" y="5" width="14" height="10.5" rx="1"/><path d="m3.5 5.8 6.5 5 6.5-5"/>',
    lock: '<rect x="4.5" y="9" width="11" height="8" rx="1"/><path d="M7 9V7a3 3 0 0 1 6 0v2"/>',
    logout: '<path d="M8 4H4.5v12H8M12 6.5 15.5 10 12 13.5M15.5 10H8"/>',
    calendar: '<rect x="3.5" y="4.5" width="13" height="12" rx="1"/><path d="M3.5 8.5h13M7 3v3M13 3v3"/>',
    pin: '<path d="M10 17.5s5.5-5 5.5-9a5.5 5.5 0 0 0-11 0c0 4 5.5 9 5.5 9z"/><circle cx="10" cy="8.5" r="2"/>',
    chart: '<path d="M3.5 3.5v13h13M6.5 13l3-3.5 2.5 2 4-5.5"/>',
    box: '<path d="m10 3 6.5 3.5v7L10 17l-6.5-3.5v-7zM3.5 6.5 10 10l6.5-3.5M10 10v7"/>',
    frame: '<rect x="3.5" y="3.5" width="13" height="13" rx="1"/><circle cx="13" cy="7" r="1.5"/><path d="m3.5 14 4-4 3.5 3.5 2-2 3.5 3.5"/>',
    local: '<path d="M3 17h14M4 17V7l6-4 6 4v10M8 17v-5h4v5M7 8h1M12 8h1"/>',
    trula: '<path d="M4 4.5h12v11.5H4zM4 8h12"/><path d="m7 12 1.8 1.8L13 10"/>',
    dot: '<circle cx="10" cy="10" r="3" fill="currentColor" stroke="none"/>',
    eye: '<path d="M2.5 10S5.2 5 10 5s7.5 5 7.5 5-2.7 5-7.5 5-7.5-5-7.5-5z"/><circle cx="10" cy="10" r="2.2"/>',
    link: '<path d="M8.5 11.5a3 3 0 0 0 4.2 0l2.4-2.4a3 3 0 0 0-4.2-4.2l-.8.8M11.5 8.5a3 3 0 0 0-4.2 0l-2.4 2.4a3 3 0 0 0 4.2 4.2l.8-.8"/>',
    upload: '<path d="M10 13V4M6.5 7.5 10 4l3.5 3.5M4 13.5V16h12v-2.5"/>',
    question: '<circle cx="10" cy="10" r="6.8"/><path d="M8 8.2a2 2 0 1 1 2.8 1.8c-.6.3-.8.7-.8 1.3v.4M10 13.8v.3"/>',
  };
  function icon(name, cls) {
    const p = P[name] || P.dot;
    return `<svg class="ico${cls ? ' ' + cls : ''}" viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${p}</svg>`;
  }
  U.icons = { paths: P, icon };
})(typeof globalThis !== 'undefined' ? globalThis : this);
