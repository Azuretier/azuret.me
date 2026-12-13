const speaker = '<path d="M3 9h4l5-4v14l-5-4H3z"/>';
const icons = {
  party:'<circle cx="9" cy="8" r="3.6"/><path d="M2 20v-2a7 5 0 0 1 14 0v2M15 5a3 3 0 0 1 0 6m2 3q5 1 5 6"/>',
  dash:'<path d="M2 18q6-10 20-15-1 8-9 14l-5 1 2-4-8 7m5-11 9-7M2 13l3-2"/>',
  focus:'<path d="M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M7 12l5-5 5 5-5 5z"/>',
  skill:'<path d="M4 20 21 4 15 14l4-1q-8 6-15 7ZM3 6h6m-3-3v6m-4 4h3m11 6h5m-2.5-2.5v5"/>',
  ultimate:'<path d="m12 1 2.5 7 5-3-3 5 6.5 2-6.5 2 3 5-5-3-2.5 7-2.5-7-5 3 3-5L1 12l6.5-2-3-5 5 3Z"/><path d="m12 8 2 4-2 4-2-4Z" fill="currentColor"/>',
  view: '<path d="M2 12C7 2 17 2 22 12 17 22 7 22 2 12Z"/><circle cx="12" cy="12" r="3.4"/>',
  journey: '<path d="m12 2 8 9-8 11-8-11zM4 11h16M12 2v20"/>',
  heart: '<path d="M12 20 3 11C-1 4 8 1 12 7c4-6 13-3 9 4Z" fill="currentColor"/>',
  fruit: '<path d="M12 8c4-3 9-1 8 5-1 6-4 9-8 7-4 2-7-1-8-7-1-6 4-8 8-5ZM12 8 10 3m3 2c0-2 2-3 5-3-1 3-3 4-5 3Z"/>',
  kit: '<path d="m4 20 3-3m-3-4 7 7M8 14 16 4l5-1-1 5-10 8M5 4l4 1 2 3-3 3-3-3zM14 17l3-3 4 5-2 2z"/>',
  play:'<path d="M6 3 21 12 6 21Z" fill="currentColor" stroke="none"/>',
  ruins:'<path d="M3 21h18M5 21V9h3v12m8 0V9h3v12M3 8V6l9-4 9 4v2zM10 21v-7l2-2 2 2v7"/>',
  flask:'<path d="M8 3h8m-6 1v6l-6 8 2 3h12l2-3-6-8V4m-6 9c3-1 5 2 8 0M11 17h2"/>',
  keys:'<path d="M6 6h12q2 0 3 5l1 6q-1 5-6-1H8q-5 6-6 1l1-6q1-5 3-5ZM5 11h4m-2-2v4m9-1h.1m2-2h.1"/>',
  crest:'<path d="m12 2 9 4v5c0 5-6 9-9 11-3-2-9-6-9-11V6ZM12 7l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/>',
  mouse: '<rect x="5.25" y="2" width="13.5" height="20" rx="6.75"/><path d="M12 6v3.25"/>',
  touch: '<path d="M5 9a5.5 5.5 0 1 1 10.8-1M9 14V7.5a1.6 1.6 0 0 1 3.2 0V11l6 1.5c1.7.4 2.2 1.7 2 3.4L19 22h-9l-6-7a1.6 1.6 0 0 1 2.2-2.3L9 15"/>',
  sound: speaker + '<path d="M15.7 8.6a5.1 5.1 0 0 1 0 6.8M18.7 5.7a9.3 9.3 0 0 1 0 12.6"/>',
  muted: speaker + '<path d="m16.5 9.5 5 5m0-5-5 5"/>',
  expand: '<path d="M3.5 9V4.5a1 1 0 0 1 1-1H9m6 0h4.5a1 1 0 0 1 1 1V9m0 6v4.5a1 1 0 0 1-1 1H15m-6 0H4.5a1 1 0 0 1-1-1V15"/>',
  compress: '<path d="M3 9h5a1 1 0 0 0 1-1V3m6 0v5a1 1 0 0 0 1 1h5m0 6h-5a1 1 0 0 0-1 1v5m-6 0v-5a1 1 0 0 0-1-1H3"/>',
  settings: '<path d="m10 2-.7 2.5-2.4 1.4-2.5-.6-2 3.4 1.8 1.9v2.8l-1.8 1.9 2 3.4 2.5-.6 2.4 1.4.7 2.5h4l.7-2.5 2.4-1.4 2.5.6 2-3.4-1.8-1.9v-2.8l1.8-1.9-2-3.4-2.5.6-2.4-1.4L14 2z"/><circle cx="12" cy="12" r="3.45"/>',
  pin: '<path d="M19.5 9.6C19.5 15.1 12 22 12 22S4.5 15.1 4.5 9.6a7.5 7.5 0 1 1 15 0Z"/><circle cx="12" cy="9.5" r="2.6"/>',
  home: '<path d="m3 10 9-7.5 9 7.5v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2z"/>',
  close: '<path d="m5.5 5.5 13 13m0-13-13 13"/>',
  up: '<path d="M12 20V4m-7 7 7-7 7 7"/>',
  down: '<path d="M12 4v16m-7-7 7 7 7-7"/>',
  wing: '<path d="M3 20v-3c0-5 2.9-8.1 7.1-9.5C14.5 6 18 5.3 21.5 3c-.4 5-3.4 8.2-8.5 9.5l5-.5c-.9 2.8-3.9 4.3-8 4.5l3.5.5c-1.7 2.3-4.6 3-8 3z"/>',
  cube: '<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
  sunset: '<path d="M2 15h20M5 19h14M6.5 15a5.5 5.5 0 0 1 11 0M12 3.5V6M4 7l1.8 1.8M20 7l-1.8 1.8"/>',
  sun: '<circle cx="12" cy="12" r="4.3"/><path d="M12 1.8V4m0 16v2.2M1.8 12H4m16 0h2.2M4.8 4.8l1.6 1.6m11.2 11.2 1.6 1.6m0-14.4-1.6 1.6M6.4 17.6l-1.6 1.6"/>',
  moon: '<path d="M21 14.2A9.3 9.3 0 0 1 9.8 3 9.25 9.25 0 1 0 21 14.2Z"/>',
};

export function svg(name) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || ''}</svg>`;
}

const spellPaths=[
  '<path d="M12 2 4 5v6q0 7 8 11 8-4 8-11V5Z"/><path d="m12 6 1.2 4 4 1.2-4 1.2-1.2 4-1.2-4-4-1.2 4-1.2Z" fill="currentColor"/>',
  '<path d="m14 2-10 12h7l-1 8 10-13h-7Z" fill="currentColor"/><path d="M3 9a9 9 0 0 1 6-6m12 12a9 9 0 0 1-6 6"/>',
  '<path d="M19 6a9 9 0 1 0-1 13Q4 15 19 6Z" fill="currentColor"/><path d="m18 9 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z"/>',
  '<path d="M4 20 18 6M4 14l6 6M10 7l9-4-3 10-6-6Z"/><path d="m3 8 4-4m9 17 5-5"/>',
  '<path d="M2 7h20v5H2ZM8 5l4-3 4 3M12 12v7m-4-4-5 5m13-5 5 5m-12 1h6"/>',
  '<path d="m5 2 3 4v9l-3-3-3 3V6ZM18 2l3 4v9l-3-3-3 3V6Z"/><path d="M12 6v16m-3-3 3 3 3-3"/>'
]
export function spellIcon(job){
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+spellPaths[job]+'</svg>'
}
