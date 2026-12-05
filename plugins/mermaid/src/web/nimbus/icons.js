// Copied from nimbus-markdown content/mermaid.js: the toolbar and player icons

export const icons = {
  fullscreen: '<path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"/>',
  exit: '<path d="M6 2v4H2M14 6h-4V2M10 14v-4h4M2 10h4v4"/>',
  zoomIn: '<path d="M8 3v10M3 8h10"/>',
  zoomOut: '<path d="M3 8h10"/>',
  reset: '<path d="M3 8a5 5 0 1 0 1.5-3.5M3 2v3h3"/>',
  play: '<path d="M5 3l8 5-8 5z"/>',
  pause: '<path d="M5 3v10M11 3v10"/>',
  prev: '<path d="M10 3L5 8l5 5"/>',
  next: '<path d="M6 3l5 5-5 5"/>',
  // Kaneo: the copy and show-source actions of the editor
  copy: '<rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 3.5v-.5A1.5 1.5 0 0 0 9 1.5H3A1.5 1.5 0 0 0 1.5 3v6A1.5 1.5 0 0 0 3 10.5h.5"/>',
  check: '<path d="M3 8.5l3 3 7-7"/>',
  source: '<path d="M5.5 4L1.5 8l4 4M10.5 4l4 4-4 4"/>',
};
export const icon = (name) =>
  `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
