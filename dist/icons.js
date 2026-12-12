const paths = {
  scan: '<path d="M8 3H4a1 1 0 0 0-1 1v4m13-5h4a1 1 0 0 1 1 1v4M3 16v4a1 1 0 0 0 1 1h4m8 0h4a1 1 0 0 0 1-1v-4M4 12h16"/>',
  layers: '<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  book: '<path d="M3 4h6a4 4 0 0 1 3 2 4 4 0 0 1 3-2h6v14h-6a4 4 0 0 0-3 2 4 4 0 0 0-3-2H3zM12 6v14"/>',
  camera: '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="3.5"/>',
  upload: '<path d="M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5"/>',
  image:
    '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m3 17 5-4 3 2 4-5 6 7"/>',
  card: '<rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M9 16h6"/>',
  rotate: '<path d="M4 10a8 8 0 1 1 1 8M3 4v6h6"/>',
  zoom: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6M7 10h6m-3-3v6"/>',
  x: '<path d="m5 5 14 14M19 5 5 19"/>',
  folder: '<path d="M3 6h6l2 2h10v12H3zM3 6V4h7l2 2h8"/>',
  check: '<path d="m3 12 6 6L21 5"/>',
  ruler: '<path d="m3 16 13-13 5 5L8 21zM8 11l2 2m2-6 2 2"/>',
  tag: '<path d="M3 4h8l10 10-7 7L3 10z"/><circle cx="7" cy="7" r="1"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  box: '<path d="M3 8h18v13H3zM2 4h20v5H2zM9 13h6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  flask: '<path d="M9 3h6m-5 0v6l-6 10a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2L14 9V3M7 15h10"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
};
export const icon = (k) =>
  '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + (paths[k] || '') + '</svg>';
