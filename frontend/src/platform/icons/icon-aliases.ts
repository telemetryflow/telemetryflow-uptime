// Icon aliases — safety net for icon names that DO NOT exist in the Carbon
// collection. Carbon renamed/dropped many names over the years; any usage of
// a dead name silently rendered nothing (missing icons everywhere, most
// visibly in the Postmortem detail panel). Every alias target below is
// verified against @iconify-json/carbon (or logos:) at authoring time.
//
// Resolution applies AFTER the brand-SVG bundle check and BEFORE the
// Iconify lookup, so hand-tuned brand marks are unaffected.
export const CARBON_ALIASES: Record<string, string> = {
  // ── renamed/legacy chart names ──
  'chart-areaspline': 'chart-area',
  'chart-heatmap': 'grid',
  'chart-interactive': 'chart-line-data',
  'chart-timeline-variant': 'timeline',
  'data-series': 'chart-line-data',
  'data-vis--4': 'chart-bar',
  'pie-chart': 'chart-pie',
  'trend-up': 'chart-line',
  'heatmap': 'grid',
  'waterfall': 'flow',

  // ── infra / database ──
  'database': 'data-base',
  'server': 'bare-metal-server',
  'server-rack': 'bare-metal-server',
  'cache': 'data-base',
  'backup': 'data-backup',
  'memory': 'chip',
  'memory-server': 'chip',
  'cpu': 'chip',
  'deployment-unit': 'deployment-unit-data',
  'pod': 'cube',
  'node': 'dot-mark',
  'namespace': 'folder-shared',
  'cluster': 'network-4',
  'network-topology': 'network-4',
  'connector': 'plug',
  'ip-network': 'network-3',
  'virus': 'coronavirus',
  'network-3--reference': 'network-3',
  'computer': 'mac',
  'desktop': 'screen',
  'browser': 'application-web',

  // ── status / lifecycle ──
  'status': 'status-change',
  'sync': 'renew',
  'refresh': 'renew',
  'loading': 'progress-bar',
  'stopwatch': 'timer',
  'block': 'locked-and-blocked',
  'no-data': 'data-error',
  'task-denied': 'task-complete',
  'document-checked': 'document-tasks',
  'event-incidents': 'incident-reporter',
  'conflict': 'warning-alt',
  'anomaly-detection': 'warning-alt',
  'audit': 'task-approved',
  'shield-check': 'security',
  'session': 'user-online',

  // ── data / files ──
  'aggregate': 'chart-multitype',
  'data-editor': 'edit',
  'data-viewer': 'edit',
  'data-transfer': 'data-share',
  'journal': 'notebook',
  'read': 'book',
  'write': 'edit',
  'inbox': 'mail-all',
  'sum': 'calculator',

  // ── ui actions ──
  'adjust': 'settings',
  'advanced': 'settings-adjust',
  'overflow-menu': 'overflow-menu-horizontal',
  'sort': 'caret-sort',
  'toggle': 'radio-button',
  'reveal': 'view',
  'mask': 'view-off',
  'resize': 'move',
  'compress': 'minimize',
  'rewind': 'undo',
  'two-way': 'arrows-horizontal',
  'link-broken': 'unlink',

  // ── misc semantic ──
  'ai-governance': 'ai-status',
  'impact': 'ai-business-impact-assessment',
  'rescue': 'stethoscope',
  'operations': 'settings-services',
  'queue': 'list-numbered',
  'ping': 'activity',
  'pulse': 'activity',
  'speed': 'operation-gauge',
  'route': 'flow',
  'score': 'star',
  'save-money': 'finance',
  'fingerprint': 'identification',
  'bullseye': 'target',
  'layer': 'layers',
  'layer-group': 'layers',
  'text-annotation': 'text-annotation-toggle',
  'ibm-cloud-pak--business-automation': 'settings',

  // ── brands that never existed in carbon ──
  'logo-docker': 'logos:docker-icon',
  'logo-linux': 'logos:linux-tux',
  'logo-percona': 'data-base',
}

/** Resolve an icon name through the alias table (one hop, then as-is). */
export function resolveIconAlias(name: string): string {
  const aliased = CARBON_ALIASES[name]
  return aliased ?? name
}
