// =============================================================================
// Device / service node icons — shared SVG icon set for the node-graph family
// (TfoServiceNodeGraph + TfoClassicNodeGraph). Single source of truth so the
// circular "service" graph and the classic "card" graph draw identical glyphs.
// Icons are line-art on a 32×32 viewBox, tinted by the passed accent colour.
// =============================================================================

/** Accent colour per node/device type (network devices + K8s resource types). */
export const DEVICE_COLORS: Record<string, string> = {
  server: "#3b82f6",
  router: "#f59e0b",
  switch: "#22c55e",
  firewall: "#ef4444",
  load_balancer: "#8b5cf6",
  database: "#06b6d4",
  cache: "#14b8a6",
  cdn: "#ec4899",
  dns: "#6366f1",
  gateway: "#f97316",
  // K8S resource types
  pod: "#10b981",
  service: "#6366f1",
  ingress: "#f59e0b",
  deployment: "#3b82f6",
  namespace: "#64748b",
  container: "#22d3ee",
  external: "#ef4444",
  vm: "#8b5cf6",
  queue: "#f97316",
};

export const DEVICE_TYPES: readonly string[] = [
  "router", "switch", "firewall", "load_balancer", "server", "database", "cache",
  "cdn", "dns", "gateway", "pod", "service", "ingress", "deployment", "namespace",
  "container", "external", "vm", "queue",
];

export function getDeviceColor(type: string): string {
  return DEVICE_COLORS[type] || DEVICE_COLORS.server;
}

/** Inner SVG markup (no <svg> wrapper) for a type, stroked/filled with `color`. */
export function getDeviceSvgContent(type: string, color: string): string {
  switch (type) {
    case "router":
      return `
        <circle cx="16" cy="16" r="11" fill="none" stroke="${color}" stroke-width="1.6"/>
        <line x1="16" y1="5" x2="16" y2="27" stroke="${color}" stroke-width="1.4"/>
        <line x1="5" y1="16" x2="27" y2="16" stroke="${color}" stroke-width="1.4"/>
        <polygon points="16,5 13.5,9 18.5,9" fill="${color}"/>
        <polygon points="16,27 13.5,23 18.5,23" fill="${color}"/>
        <polygon points="5,16 9,13.5 9,18.5" fill="${color}"/>
        <polygon points="27,16 23,13.5 23,18.5" fill="${color}"/>`;
    case "switch":
      return `
        <rect x="3" y="9" width="26" height="14" rx="2" fill="none" stroke="${color}" stroke-width="1.6"/>
        <circle cx="9" cy="16" r="2" fill="${color}"/>
        <circle cx="16" cy="16" r="2" fill="${color}"/>
        <circle cx="23" cy="16" r="2" fill="${color}"/>
        <line x1="9" y1="23" x2="9" y2="28" stroke="${color}" stroke-width="1.4" stroke-linecap="round"/>
        <line x1="16" y1="23" x2="16" y2="28" stroke="${color}" stroke-width="1.4" stroke-linecap="round"/>
        <line x1="23" y1="23" x2="23" y2="28" stroke="${color}" stroke-width="1.4" stroke-linecap="round"/>`;
    case "firewall":
      return `
        <path d="M16 3C11 5 7 6 4 7v10c0 7 12 12 12 12s12-5 12-12V7c-3-1-7-2-12-4z" fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round"/>
        <line x1="4" y1="16" x2="28" y2="16" stroke="${color}" stroke-width="1.2" opacity="0.6"/>
        <line x1="16" y1="7" x2="16" y2="25" stroke="${color}" stroke-width="1.2" opacity="0.6"/>`;
    case "load_balancer":
      return `
        <circle cx="16" cy="6" r="3.5" fill="none" stroke="${color}" stroke-width="1.6"/>
        <line x1="16" y1="9.5" x2="16" y2="14" stroke="${color}" stroke-width="1.4"/>
        <path d="M16 14L7 20M16 14L16 20M16 14L25 20" stroke="${color}" stroke-width="1.4" stroke-linecap="round"/>
        <circle cx="7" cy="26" r="3" fill="none" stroke="${color}" stroke-width="1.5"/>
        <circle cx="16" cy="26" r="3" fill="none" stroke="${color}" stroke-width="1.5"/>
        <circle cx="25" cy="26" r="3" fill="none" stroke="${color}" stroke-width="1.5"/>
        <line x1="7" y1="20" x2="7" y2="23" stroke="${color}" stroke-width="1.4"/>
        <line x1="16" y1="20" x2="16" y2="23" stroke="${color}" stroke-width="1.4"/>
        <line x1="25" y1="20" x2="25" y2="23" stroke="${color}" stroke-width="1.4"/>`;
    case "server":
      return `
        <rect x="6" y="3" width="20" height="7" rx="1.5" fill="none" stroke="${color}" stroke-width="1.5"/>
        <rect x="6" y="12" width="20" height="7" rx="1.5" fill="none" stroke="${color}" stroke-width="1.5"/>
        <rect x="6" y="21" width="20" height="7" rx="1.5" fill="none" stroke="${color}" stroke-width="1.5"/>
        <circle cx="10" cy="6.5" r="1.2" fill="${color}"/>
        <circle cx="10" cy="15.5" r="1.2" fill="${color}"/>
        <circle cx="10" cy="24.5" r="1.2" fill="${color}"/>
        <line x1="14" y1="6.5" x2="22" y2="6.5" stroke="${color}" stroke-width="1.2" stroke-linecap="round"/>
        <line x1="14" y1="15.5" x2="22" y2="15.5" stroke="${color}" stroke-width="1.2" stroke-linecap="round"/>
        <line x1="14" y1="24.5" x2="22" y2="24.5" stroke="${color}" stroke-width="1.2" stroke-linecap="round"/>`;
    case "database":
      return `
        <ellipse cx="16" cy="8" rx="10" ry="4.5" fill="none" stroke="${color}" stroke-width="1.6"/>
        <path d="M6 8v16c0 2.5 4.5 4.5 10 4.5s10-2 10-4.5V8" fill="none" stroke="${color}" stroke-width="1.6"/>
        <path d="M6 16c0 2.5 4.5 4.5 10 4.5s10-2 10-4.5" fill="none" stroke="${color}" stroke-width="1" opacity="0.4"/>`;
    case "cache":
      return `
        <rect x="5" y="6" width="22" height="20" rx="2" fill="none" stroke="${color}" stroke-width="1.6"/>
        <path d="M18 11l-5 6h4l-3 5" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
        <line x1="2" y1="12" x2="5" y2="12" stroke="${color}" stroke-width="1.2" stroke-linecap="round"/>
        <line x1="2" y1="16" x2="5" y2="16" stroke="${color}" stroke-width="1.2" stroke-linecap="round"/>
        <line x1="2" y1="20" x2="5" y2="20" stroke="${color}" stroke-width="1.2" stroke-linecap="round"/>
        <line x1="27" y1="12" x2="30" y2="12" stroke="${color}" stroke-width="1.2" stroke-linecap="round"/>
        <line x1="27" y1="16" x2="30" y2="16" stroke="${color}" stroke-width="1.2" stroke-linecap="round"/>
        <line x1="27" y1="20" x2="30" y2="20" stroke="${color}" stroke-width="1.2" stroke-linecap="round"/>`;
    case "cdn":
      return `
        <path d="M9 24c-3.3 0-6-2.2-6-5s2.2-4.5 5-4.8C9.2 10.8 12.3 8 16 8c4 0 7.2 2.8 7.8 6.5C26.3 15 28 17 28 19.5c0 2.5-2.2 4.5-5 4.5H9z" fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round"/>`;
    case "dns":
      return `
        <circle cx="16" cy="16" r="11" fill="none" stroke="${color}" stroke-width="1.6"/>
        <ellipse cx="16" cy="16" rx="5" ry="11" fill="none" stroke="${color}" stroke-width="1"/>
        <line x1="5" y1="16" x2="27" y2="16" stroke="${color}" stroke-width="1"/>
        <path d="M7 10h18" stroke="${color}" stroke-width="0.8" opacity="0.5"/>
        <path d="M7 22h18" stroke="${color}" stroke-width="0.8" opacity="0.5"/>`;
    case "gateway":
      return `
        <path d="M5 28V11L16 4l11 7v17" fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M11 28v-9a5 5 0 0110 0v9" fill="none" stroke="${color}" stroke-width="1.6"/>
        <circle cx="16" cy="11" r="2" fill="${color}" opacity="0.6"/>`;
    case "pod":
      return `
        <path d="M16 3L27 9v14l-11 6L5 23V9z" fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round"/>
        <circle cx="16" cy="16" r="4" fill="${color}" opacity="0.3"/>
        <circle cx="16" cy="16" r="2" fill="${color}"/>`;
    case "service":
      return `
        <rect x="5" y="8" width="22" height="16" rx="8" fill="none" stroke="${color}" stroke-width="1.6"/>
        <circle cx="11" cy="16" r="2.5" fill="${color}"/>
        <circle cx="21" cy="16" r="2.5" fill="${color}"/>
        <line x1="13.5" y1="16" x2="18.5" y2="16" stroke="${color}" stroke-width="1.4"/>`;
    case "ingress":
      return `
        <rect x="10" y="8" width="18" height="16" rx="2" fill="none" stroke="${color}" stroke-width="1.6"/>
        <path d="M4 16h10" stroke="${color}" stroke-width="1.6" stroke-linecap="round"/>
        <polygon points="14,12 14,20 19,16" fill="${color}"/>`;
    case "deployment":
      return `
        <rect x="8" y="3" width="16" height="10" rx="2" fill="none" stroke="${color}" stroke-width="1.3" opacity="0.4"/>
        <rect x="6" y="6" width="16" height="10" rx="2" fill="none" stroke="${color}" stroke-width="1.3" opacity="0.6"/>
        <rect x="4" y="9" width="16" height="10" rx="2" fill="none" stroke="${color}" stroke-width="1.6"/>
        <circle cx="12" cy="14" r="2" fill="${color}"/>`;
    case "namespace":
      return `
        <rect x="4" y="4" width="24" height="24" rx="3" fill="none" stroke="${color}" stroke-width="1.4" stroke-dasharray="3,2"/>
        <text x="16" y="18" text-anchor="middle" fill="${color}" font-size="8" font-weight="bold">NS</text>`;
    case "container":
      return `
        <rect x="6" y="10" width="20" height="14" rx="2" fill="none" stroke="${color}" stroke-width="1.6"/>
        <rect x="9" y="6" width="4" height="4" fill="${color}" opacity="0.6"/>
        <rect x="14" y="6" width="4" height="4" fill="${color}" opacity="0.6"/>
        <rect x="19" y="6" width="4" height="4" fill="${color}" opacity="0.6"/>`;
    case "external":
      return `
        <circle cx="16" cy="16" r="11" fill="none" stroke="${color}" stroke-width="1.6"/>
        <ellipse cx="16" cy="16" rx="6" ry="11" fill="none" stroke="${color}" stroke-width="1" opacity="0.5"/>
        <line x1="5" y1="12" x2="27" y2="12" stroke="${color}" stroke-width="1" opacity="0.5"/>
        <line x1="5" y1="20" x2="27" y2="20" stroke="${color}" stroke-width="1" opacity="0.5"/>`;
    case "queue":
      return `
        <rect x="5" y="8" width="22" height="16" rx="2" fill="none" stroke="${color}" stroke-width="1.6"/>
        <path d="M10 13h8M10 16h12M10 19h6" stroke="${color}" stroke-width="1.2" stroke-linecap="round"/>
        <polygon points="25,12 25,20 29,16" fill="${color}" opacity="0.6"/>`;
    default:
      return `
        <rect x="5" y="5" width="22" height="22" rx="3" fill="none" stroke="${color}" stroke-width="1.6"/>
        <circle cx="16" cy="16" r="4" fill="none" stroke="${color}" stroke-width="1.2"/>`;
  }
}

/** Data-URL for an <img>-drawable icon of `type` tinted `color`. */
export function createIconDataUrl(type: string, color: string): string {
  const content = getDeviceSvgContent(type, color);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${content}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Preload every device icon as an HTMLImageElement, resolving when all load. */
export function loadDeviceIconImages(
  colorFor: (type: string) => string = getDeviceColor,
): Promise<Map<string, HTMLImageElement>> {
  const images = new Map<string, HTMLImageElement>();
  return new Promise((resolve) => {
    let loaded = 0;
    DEVICE_TYPES.forEach((type) => {
      const img = new Image();
      img.onload = () => {
        images.set(type, img);
        if (++loaded === DEVICE_TYPES.length) resolve(images);
      };
      img.onerror = () => {
        if (++loaded === DEVICE_TYPES.length) resolve(images);
      };
      img.src = createIconDataUrl(type, colorFor(type));
    });
  });
}
