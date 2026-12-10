// =============================================================================
// TFO SVG Icon Registry — COMPLETE, self-contained, NO Iconify, NO CDN.
// Every icon is inline SVG. Ported verbatim from rebuild-demo/assets/js/icons.js.
// 24×24 viewBox, stroke="currentColor" (outline) or fill (solid).
// =============================================================================

/** Outline icon builder — stroke=currentColor, theme-aware. */
const S = (paths: string): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">${paths}</svg>`

/** Solid icon builder — fill=currentColor. */
const F = (paths: string): string =>
  `<svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">${paths}</svg>`

export const ICON_SVGS: Record<string, string> = {
  // ── Navigation / domains ──
  dashboard: S(
    '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/>',
  ),
  analytics: S(
    '<path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="6"/><rect x="13" y="8" width="3" height="10"/><rect x="19" y="5" width="0.1" height="13"/>',
  ),
  document: S(
    '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>',
  ),
  application: S(
    '<rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
  ),
  'cloud-services': S(
    '<path d="M17.5 19a4.5 4.5 0 0 0 0-9 6 6 0 0 0-11.5 1.5A4 4 0 0 0 6 19z"/><polyline points="9 14 12 11 9 8"/>',
  ),
  kubernetes: S(
    '<path d="M12 2L3 7v8l9 5 9-5V7z"/><path d="M12 7v10"/><path d="M8 9.5l8 5"/><path d="M16 9.5l-8 5"/>',
  ),
  'network-3': S(
    '<circle cx="12" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><line x1="12" y1="7" x2="6.5" y2="17"/><line x1="12" y1="7" x2="17.5" y2="17"/><line x1="7" y1="19" x2="17" y2="19"/>',
  ),
  screen: S(
    '<rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
  ),
  plug: S(
    '<path d="M9 2v6"/><path d="M15 2v6"/><path d="M6 8h12v3a6 6 0 0 1-12 0z"/><path d="M12 17v5"/>',
  ),
  time: S('<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/>'),
  earth: S(
    '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18"/><path d="M12 3a14 14 0 0 0 0 18"/>',
  ),
  'data-base': S(
    '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
  ),
  report: S(
    '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M8 13h2v5H8z"/><path d="M12 11h2v7h-2z"/><path d="M16 14h2v4h-2z"/>',
  ),
  finance: S('<path d="M12 1v22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>'),
  'event-incidents': S(
    '<path d="M21 14l-9-12-9 12"/><circle cx="12" cy="16" r="5"/><path d="M12 14v4"/>',
  ),

  // ── AI ──
  'machine-learning-model': S(
    '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1.5"/><circle cx="16" cy="8" r="1.5"/><circle cx="8" cy="16" r="1.5"/><circle cx="16" cy="16" r="1.5"/><circle cx="12" cy="12" r="2"/><line x1="9" y1="9" x2="10.5" y2="10.5"/><line x1="15" y1="9" x2="13.5" y2="10.5"/><line x1="9" y1="15" x2="10.5" y2="13.5"/><line x1="15" y1="15" x2="13.5" y2="13.5"/>',
  ),
  bot: S(
    '<rect x="4" y="8" width="16" height="12" rx="2"/><circle cx="9" cy="14" r="1"/><circle cx="15" cy="14" r="1"/><line x1="12" y1="4" x2="12" y2="8"/>',
  ),
  chat: S(
    '<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H3l2-2.5A8.5 8.5 0 1 1 21 11.5z"/><line x1="8" y1="11" x2="12" y2="11"/><line x1="8" y1="14" x2="10" y2="14"/>',
  ),
  idea: S(
    '<path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.1h6c0-.8.4-1.6 1-2.1A7 7 0 0 0 12 2z"/>',
  ),

  // ── Platform management ──
  'user-profile': S(
    '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
  ),
  'user-avatar': S(
    '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
  ),
  'user-role': S(
    '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/><path d="M16 3l4 4-4 4"/>',
  ),
  user: S('<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>'),
  enterprise: S(
    '<path d="M3 21V8l9-5 9 5v13"/><path d="M3 21h18"/><path d="M9 21v-6h6v6"/><line x1="9" y1="11" x2="9" y2="11.1"/><line x1="15" y1="11" x2="15" y2="11.1"/>',
  ),
  'document-attachment': S(
    '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M8 13h8"/><path d="M8 16h8"/>',
  ),
  'settings-adjust': S(
    '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
  ),
  settings: S(
    '<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  ),

  // ── Signals extra ──
  'logo-kubernetes': S(
    '<path d="M12 2L3 7v8l9 5 9-5V7z"/><path d="M12 7v10"/><path d="M8 9.5l8 5"/><path d="M16 9.5l-8 5"/>',
  ),
  query: S(
    '<circle cx="11" cy="11" r="7"/><line x1="16" y1="16" x2="21" y2="21"/><path d="M8 11h6M11 8v6"/>',
  ),
  'query-queue': S(
    '<path d="M3 6h18M3 12h18M3 18h18"/><circle cx="6" cy="6" r="1" fill="currentColor"/><circle cx="6" cy="12" r="1" fill="currentColor"/><circle cx="6" cy="18" r="1" fill="currentColor"/>',
  ),
  catalog: S(
    '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  ),

  // ── Operations ──
  'alarm-add': S(
    '<circle cx="12" cy="13" r="8"/><line x1="12" y1="9" x2="12" y2="17"/><line x1="8" y1="13" x2="16" y2="13"/><path d="M5 3L2 6M19 3l3 3"/>',
  ),
  warning: S(
    '<path d="M10.3 3.8L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.8a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><circle cx="12" cy="17" r="0.5" fill="currentColor"/>',
  ),
  'warning-alt': S(
    '<path d="M10.3 3.8L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.8a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><circle cx="12" cy="17" r="0.5" fill="currentColor"/>',
  ),
  list: S(
    '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  ),
  checkmark: S('<polyline points="20 6 9 17 4 12"/>'),
  'checkmark-outline': S('<circle cx="12" cy="12" r="9"/><polyline points="16 10 11 15 8 12"/>'),
  target: S(
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>',
  ),
  tag: S('<path d="M20 12l-8 8-9-9V3h8z"/><circle cx="8" cy="8" r="1.5"/>'),
  cpu: S(
    '<rect x="6" y="6" width="12" height="12" rx="1"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="2" x2="9" y2="6"/><line x1="15" y1="2" x2="15" y2="6"/><line x1="9" y1="18" x2="9" y2="22"/><line x1="15" y1="18" x2="15" y2="22"/><line x1="2" y1="9" x2="6" y2="9"/><line x1="2" y1="15" x2="6" y2="15"/><line x1="18" y1="9" x2="22" y2="9"/><line x1="18" y1="15" x2="22" y2="15"/>',
  ),
  memory: S(
    '<rect x="2" y="6" width="20" height="12" rx="1"/><rect x="6" y="9" width="3" height="6"/><rect x="11" y="9" width="3" height="6"/><rect x="16" y="9" width="2" height="6"/><line x1="4" y1="18" x2="4" y2="21"/><line x1="8" y1="18" x2="8" y2="21"/><line x1="16" y1="18" x2="16" y2="21"/><line x1="20" y1="18" x2="20" y2="21"/>',
  ),
  'memory-server': S(
    '<rect x="2" y="6" width="20" height="12" rx="1"/><rect x="6" y="9" width="3" height="6"/><rect x="11" y="9" width="3" height="6"/><rect x="16" y="9" width="2" height="6"/><line x1="4" y1="18" x2="4" y2="21"/><line x1="8" y1="18" x2="8" y2="21"/><line x1="16" y1="18" x2="16" y2="21"/><line x1="20" y1="18" x2="20" y2="21"/>',
  ),
  flash: S('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'),
  meter: S(
    '<path d="M12 21a9 9 0 1 0-9-9"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><line x1="12" y1="12" x2="16" y2="8"/>',
  ),
  node: S(
    '<circle cx="12" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="19" r="2"/><line x1="12" y1="7" x2="6.5" y2="17"/><line x1="12" y1="7" x2="17.5" y2="17"/>',
  ),
  cube: S('<path d="M12 2L3 7v10l9 5 9-5V7z"/><path d="M3 7l9 5 9-5"/><path d="M12 12v10"/>'),
  'cube-view': S(
    '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/>',
  ),
  grid: S(
    '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  ),
  layer: S('<path d="M12 2L2 8l10 6 10-6z"/><path d="M2 14l10 6 10-6"/>'),
  'dot-mark': S(
    '<circle cx="6" cy="6" r="2"/><circle cx="12" cy="6" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="6" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="18" cy="12" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="12" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  ),
  circle: S('<circle cx="12" cy="12" r="9"/>'),
  computer: S(
    '<rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
  ),
  connector: S(
    '<path d="M9 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/><path d="M15 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/><line x1="9" y1="12" x2="15" y2="12"/>',
  ),
  connect: S(
    '<circle cx="12" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><line x1="12" y1="7" x2="6.5" y2="17"/><line x1="12" y1="7" x2="17.5" y2="17"/>',
  ),
  api: S(
    '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 9l-3 6M5 9l3 6"/><path d="M11 9v6h3M17 9v6M17 9h3M17 12h2.5"/>',
  ),
  'chart-line': S('<path d="M3 3v18h18"/><polyline points="7 14 11 10 14 13 21 6"/>'),
  'chart-bar': S(
    '<path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="6"/><rect x="13" y="8" width="3" height="10"/><rect x="19" y="5" width="0.1" height="13"/>',
  ),
  'chart-donut': S(
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3a9 9 0 0 1 7.8 4.5L15 9.5"/>',
  ),
  waterfall: S('<line x1="3" y1="4" x2="3" y2="20"/><path d="M3 4h18v3h-6v4h-6v4H6v4"/>'),
  rule: S('<path d="M3 7h18M3 12h18M3 17h12"/><path d="M20 15l2 2-2 2"/>'),
  widget: S(
    '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>',
  ),
  cloud: S('<path d="M17.5 19a4.5 4.5 0 0 0 0-9 6 6 0 0 0-11.5 1.5A4 4 0 0 0 6 19z"/>'),
  'cloud-app': S(
    '<path d="M17.5 16a4.5 4.5 0 0 0 0-9 6 6 0 0 0-11.5 1.5A4 4 0 0 0 6 16z"/><circle cx="10" cy="14" r="1"/><circle cx="14" cy="14" r="1"/>',
  ),
  savings: S(
    '<path d="M19 9a7 7 0 0 0-14 0c0 2 1 4 3 5v4h3v-2h4v2h3v-4a7 7 0 0 0 1-5z"/><circle cx="9" cy="9" r="1"/>',
  ),
  money: S(
    '<rect x="2" y="6" width="20" height="12" rx="1"/><circle cx="12" cy="12" r="3"/><line x1="6" y1="12" x2="6" y2="12.1"/><line x1="18" y1="12" x2="18" y2="12.1"/>',
  ),
  share: S(
    '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.5" y1="10.5" x2="15.5" y2="6.5"/><line x1="8.5" y1="13.5" x2="15.5" y2="17.5"/>',
  ),
  link: S(
    '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  ),

  // ── Cache & Queue ──
  cache: S(
    '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v4c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 13v4c0 1.7 3.6 3 8 3s8-1.3 8-3v-4"/><path d="M4 21c0 1 3.6 1.5 8 1.5s8-.5 8-1.5"/>',
  ),
  queue: S(
    '<rect x="3" y="4" width="18" height="4" rx="1"/><rect x="3" y="10" width="18" height="4" rx="1"/><rect x="3" y="16" width="18" height="4" rx="1"/><circle cx="7" cy="6" r="1" fill="currentColor"/><circle cx="7" cy="12" r="1" fill="currentColor"/><circle cx="7" cy="18" r="1" fill="currentColor"/>',
  ),
  database: S(
    '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
  ),

  // ── Auth ──
  // reveal: text-lines = "show plain text" (click when password is masked)
  reveal: S('<line x1="3" y1="7" x2="21" y2="7"/><line x1="3" y1="12" x2="17" y2="12"/><line x1="3" y1="17" x2="13" y2="17"/>'),
  // mask: three bullet dots = "hide as dots" (click when password is visible)
  mask: S('<circle cx="5" cy="12" r="2.5" fill="currentColor"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/><circle cx="19" cy="12" r="2.5" fill="currentColor"/>'),
  email: S('<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>'),
  at: S('<circle cx="12" cy="12" r="4"/><path d="M20 12v1.5a2.5 2.5 0 0 1-5 0V12A8 8 0 1 0 12 20a8 8 0 0 0 5.5-2.2"/>'),
  'add-alt': S('<circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>'),
  'rotate-clockwise': S('<path d="M21 12a9 9 0 1 0-2.3 6L21 12"/><polyline points="21 5 21 12 14 12"/>'),
  'user-admin': S('<circle cx="10" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h2"/><polygon points="17 15 20 18 17 21"/>'),
  demo: S('<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/><polyline points="9 16 12 14 15 16"/>'),
  auth0: F('<path d="M12 2L4 6.5v5c0 4.4 3.4 8.5 8 9.5 4.6-1 8-5.1 8-9.5v-5L12 2z"/><path d="M12 6l2 4h4l-3 2.5 1 4L12 14l-4 2.5 1-4L6 10h4l2-4z" fill="currentColor" opacity="0.6"/>'),

  // ── UI actions ──
  'table-view': S(
    '<rect x="3" y="4" width="18" height="16" rx="1.5"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="9" x2="9" y2="20"/><line x1="15" y1="9" x2="15" y2="20"/>',
  ),
  search: S('<circle cx="11" cy="11" r="7"/><line x1="16" y1="16" x2="21" y2="21"/>'),
  notification: S('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>'),
  calendar: S(
    '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="16" y1="2" x2="16" y2="6"/>',
  ),
  renew: S('<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><polyline points="21 3 21 8 16 8"/>'),
  sun: S(
    '<circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/><line x1="5" y1="5" x2="7" y2="7"/><line x1="17" y1="17" x2="19" y2="19"/><line x1="5" y1="19" x2="7" y2="17"/><line x1="17" y1="7" x2="19" y2="5"/>',
  ),
  moon: S('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
  menu: S(
    '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
  ),
  close: S('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'),
  'chevron-right': S('<polyline points="9 6 15 12 9 18"/>'),
  'chevron-down': S('<polyline points="6 9 12 15 18 9"/>'),
  'chevron-up': S('<polyline points="18 15 12 9 6 15"/>'),
  'arrow-left': S('<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>'),
  'arrow-right': S('<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>'),
  'arrow-up': S('<line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/>'),
  'arrow-down': S('<line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>'),
  subtract: S('<line x1="5" y1="12" x2="19" y2="12"/>'),
  add: S('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>'),
  'add-large': S(
    '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>',
  ),
  save: S(
    '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
  ),
  filter: S('<polygon points="22 3 2 3 10 12.5 10 19 14 21 14 12.5 22 3"/>'),
  edit: S(
    '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4z"/>',
  ),
  download: S(
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  ),
  play: S('<polygon points="5 3 19 12 5 21 5 3"/>'),
  information: S(
    '<circle cx="12" cy="12" r="9"/><line x1="12" y1="11" x2="12" y2="16"/><circle cx="12" cy="8" r="0.5" fill="currentColor"/>',
  ),
  locked: S(
    '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  ),
  lock: S('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
  logout: S(
    '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  ),
  fingerprint: S(
    '<path d="M12 11a2 2 0 0 0-2 2c0 2 .5 4 .5 4"/><path d="M8 7a6 6 0 0 1 8 0"/><path d="M6 11a6 6 0 0 1 12 0c0 3-1 5-1 5"/><path d="M12 15v3"/><path d="M14 21c1-1 2-3 2-6"/>',
  ),
  password: S(
    '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/><circle cx="12" cy="16" r="1.5"/>',
  ),
  login: S(
    '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/>',
  ),
  'user-avatar-filled': F(
    '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1z"/>',
  ),
  github: F(
    '<path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-2c-2.8.6-3.4-1.2-3.4-1.2-.5-1.1-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.4-2.2-.2-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.2.1-2.5 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.3.2 2.2.1 2.5.6.7 1 1.6 1 2.7 0 3.9-2.4 4.8-4.6 5 .3.3.6.9.6 1.8v2.6c0 .3.2.6.7.5A10 10 0 0 0 12 2z"/>',
  ),
  'panel-left': S(
    '<rect x="2" y="3" width="20" height="18" rx="2"/><line x1="8" y1="3" x2="8" y2="21"/>',
  ),
  'panel-right': S(
    '<rect x="2" y="3" width="20" height="18" rx="2"/><line x1="16" y1="3" x2="16" y2="21"/>',
  ),
  'side-panel-open': S(
    '<rect x="2" y="4" width="20" height="16" rx="2"/><rect x="2" y="4" width="7" height="16" fill="currentColor" opacity="0.2"/><line x1="9" y1="4" x2="9" y2="20"/><polyline points="14 10 17 13 14 16"/>',
  ),
  'side-panel-close': S(
    '<rect x="2" y="4" width="20" height="16" rx="2"/><rect x="2" y="4" width="7" height="16" fill="currentColor" opacity="0.2"/><line x1="9" y1="4" x2="9" y2="20"/><polyline points="17 10 14 13 17 16"/>',
  ),
  'pin-filled': F('<path d="M14 2l-1.5 5.5L17 12l-5.5-1.5L6 14l4-6L6 4l6 4 2-6z"/>'),
  'checkmark-filled': F(
    '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-2 15l-5-5 1.4-1.4L10 14.2l7.6-7.6L19 8l-9 9z"/>',
  ),
  'data-error': S(
    '<path d="M3 3v18h18"/><circle cx="12" cy="12" r="3"/><line x1="10" y1="10" x2="14" y2="14"/><line x1="14" y1="10" x2="10" y2="14"/>',
  ),
  'user-certification': S(
    '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/><polyline points="9 14 12 17 15 14"/>',
  ),
  'send-alt': S(
    '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
  ),
  copy: S(
    '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  ),
  workspace: S(
    '<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="6" y="6" width="5" height="5"/><rect x="13" y="6" width="5" height="5"/><rect x="6" y="13" width="5" height="5"/><rect x="13" y="13" width="5" height="5"/>',
  ),
  home: S('<path d="M3 12l9-9 9 9"/><path d="M5 10v10h14V10"/>'),
  'zoom-in': S('<circle cx="11" cy="11" r="7"/><line x1="16" y1="16" x2="21" y2="21"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/>'),

  // ── Chart interactions ──
  // Crosshair — hover cursor sync: mirrors the pointer position across all chart panels
  crosshair: S(
    '<circle cx="12" cy="12" r="3"/><line x1="12" y1="2" x2="12" y2="9"/><line x1="12" y1="15" x2="12" y2="22"/><line x1="2" y1="12" x2="9" y2="12"/><line x1="15" y1="12" x2="22" y2="12"/>',
  ),
}

const FALLBACK_SVG = S('<circle cx="12" cy="12" r="9"/>')

/** Strip a known collection prefix, returning the bare icon name. */
function bareName(name: string): string {
  return name.replace(/^(carbon:|tfo:|logos:|simple-icons:|mdi:|ph:|ion:)/, '')
}

/** True when `name` is one of the hand-tuned brand icons bundled here.
 *  Callers use this to decide whether to fall back to the offline Iconify
 *  collections (see TfoIcon.vue). */
export function hasBundledIcon(name: string): boolean {
  if (!name) return false
  const bare = bareName(name)
  return bare in ICON_SVGS || name in ICON_SVGS
}

/** Resolve an icon name to its SVG string.
 *  Strips any "carbon:" / "tfo:" / "logos:" prefix, then looks up the bare name. */
export function getIconSvg(name: string): string {
  if (!name) return FALLBACK_SVG
  return ICON_SVGS[bareName(name)] || ICON_SVGS[name] || FALLBACK_SVG
}
