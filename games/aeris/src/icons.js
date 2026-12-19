const speaker = '<path d="M3 9h4l5-4v14l-5-4H3z"/>';
const icons = {
  party:'<circle cx="9" cy="8" r="3.6"/><path d="M2 20v-2a7 5 0 0 1 14 0v2M15 5a3 3 0 0 1 0 6m2 3q5 1 5 6"/>',
  view: '<path d="M2 12C7 2 17 2 22 12 17 22 7 22 2 12Z"/><circle cx="12" cy="12" r="3.4"/>',
  journey: '<path d="m12 2 8 9-8 11-8-11zM4 11h16M12 2v20"/>',
  heart: '<path d="M12 20 3 11C-1 4 8 1 12 7c4-6 13-3 9 4Z" fill="currentColor"/>',
  fruit: '<path d="M12 8c4-3 9-1 8 5-1 6-4 9-8 7-4 2-7-1-8-7-1-6 4-8 8-5ZM12 8 10 3m3 2c0-2 2-3 5-3-1 3-3 4-5 3Z"/>',
  play:'<path d="M6 3 21 12 6 21Z" fill="currentColor" stroke="none"/>',
  keys:'<path d="M6 6h12q2 0 3 5l1 6q-1 5-6-1H8q-5 6-6 1l1-6q1-5 3-5ZM5 11h4m-2-2v4m9-1h.1m2-2h.1"/>',
  sound: speaker + '<path d="M15.7 8.6a5.1 5.1 0 0 1 0 6.8M18.7 5.7a9.3 9.3 0 0 1 0 12.6"/>',
  muted: speaker + '<path d="m16.5 9.5 5 5m0-5-5 5"/>',
  expand: '<path d="M3.5 9V4.5a1 1 0 0 1 1-1H9m6 0h4.5a1 1 0 0 1 1 1V9m0 6v4.5a1 1 0 0 1-1 1H15m-6 0H4.5a1 1 0 0 1-1-1V15"/>',
  compress: '<path d="M3 9h5a1 1 0 0 0 1-1V3m6 0v5a1 1 0 0 0 1 1h5m0 6h-5a1 1 0 0 0-1 1v5m-6 0v-5a1 1 0 0 0-1-1H3"/>',
  settings: '<path d="m10 2-.7 2.5-2.4 1.4-2.5-.6-2 3.4 1.8 1.9v2.8l-1.8 1.9 2 3.4 2.5-.6 2.4 1.4.7 2.5h4l.7-2.5 2.4-1.4 2.5.6 2-3.4-1.8-1.9v-2.8l1.8-1.9-2-3.4-2.5.6-2.4-1.4L14 2z"/><circle cx="12" cy="12" r="3.45"/>',
  home: '<path d="m3 10 9-7.5 9 7.5v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2z"/>',
  close: '<path d="m5.5 5.5 13 13m0-13-13 13"/>',
  up: '<path d="M12 20V4m-7 7 7-7 7 7"/>',
  down: '<path d="M12 4v16m-7-7 7 7 7-7"/>',
  wing: '<path d="M3 20v-3c0-5 2.9-8.1 7.1-9.5C14.5 6 18 5.3 21.5 3c-.4 5-3.4 8.2-8.5 9.5l5-.5c-.9 2.8-3.9 4.3-8 4.5l3.5.5c-1.7 2.3-4.6 3-8 3z"/>',
  cube: '<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
};

export function svg(name) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || ''}</svg>`;
}
