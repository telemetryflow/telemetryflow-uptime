/**
 * White Label Configuration
 * Customize branding, logo, and copyright information
 */
import defaultLogoLight from "@/assets/tfo-logo-light.svg";
import defaultLogoDark from "@/assets/tfo-logo-dark.svg";
import defaultLogoIcon from "@/assets/favicon.svg";
import { rt } from "./runtime";

export interface WhiteLabelConfig {
  // Brand Information
  brandName: string;
  /** Compact wordmark used next to the logo mark (e.g. login header). */
  brandShortName: string;
  brandTagline: string;

  // Domain (used for placeholder URLs and example emails)
  domain: string;

  // GitHub/Source URL
  githubUrl: string;

  // Logo Configuration
  logo: {
    light: string; // Path to light theme logo
    dark: string; // Path to dark theme logo
    icon: string; // Path to icon/favicon
    width?: string; // Optional logo width
    height?: string; // Optional logo height
  };

  // Copyright & Footer
  copyright: {
    companyName: string;
    /** Legal entity shown in the copyright line (may differ from the product brand). */
    legalName?: string;
    /** Software license shown in the footer (e.g. "Apache 2.0"). */
    license?: string;
    year: number | string; // Can be "2024" or "2020-2024"
    text?: string; // Custom copyright text (overrides default)
    showPoweredBy: boolean; // Show "Powered by <companyName>"
  };

  // Links
  links: {
    website?: string;
    documentation?: string;
    support?: string;
    privacy?: string;
    terms?: string;
  };

  // Theme Colors (optional - override default theme)
  theme?: {
    primaryColor?: string;
    accentColor?: string;
  };
}

// Default TelemetryFlow branding
const defaultConfig: WhiteLabelConfig = {
  brandName: "TelemetryFlow Observability",
  brandShortName: "TelemetryFlow",
  brandTagline: "AI-Powered Observability & Incident Response Management (IRM) Platform",
  domain: "telemetryflow.id",
  githubUrl: "https://github.com/telemetryflow/overview",

  logo: {
    light: defaultLogoLight,
    dark: defaultLogoDark,
    icon: defaultLogoIcon,
    width: "180px",
    height: "auto",
  },

  copyright: {
    companyName: "TelemetryFlow",
    legalName: "Telemetri Data Indonesia",
    license: "Apache 2.0",
    year: "2026",
    showPoweredBy: false,
  },

  links: {
    website: "https://telemetryflow.id",
    documentation: "https://docs.telemetryflow.id",
    support: "https://support.telemetryflow.id",
  },

  // TelemetryFlow base palette (teal-600 / indigo-500 — matches the compiled
  // _tokens.scss defaults). Declared explicitly so the whitelabel surface is
  // complete: applyWhiteLabelTheme() projects these onto the CSS custom
  // properties (--tfo-primary, --tfo-primary-hover, --tfo-glow-primary, …)
  // at startup, and downstream brands override them via
  // TELEMETRYFLOW_THEME_PRIMARY_COLOR / TELEMETRYFLOW_THEME_ACCENT_COLOR
  // without touching the base.
  theme: {
    primaryColor: "#0d9488", // teal-600  ($tfo-primary)
    accentColor: "#646cff",  // indigo-500 ($tfo-accent)
  },
};

/**
 * Resolve logo path: use env var only if it's an external URL or absolute public path.
 * Source paths like "src/assets/..." won't work in production builds,
 * so fall back to the Vite-imported default.
 */
function resolveLogoPath(
  envValue: string | undefined,
  fallback: string,
): string {
  if (!envValue) return fallback;
  // External URLs or absolute public paths work in production
  if (envValue.startsWith("http") || envValue.startsWith("/assets/"))
    return envValue;
  // Source paths (e.g. "src/assets/...") only work in dev — use imported fallback
  return fallback;
}

/**
 * Build-time white-label values.
 *
 * Each `import.meta.env.TELEMETRYFLOW_*` below is a STATIC member expression that
 * Vite's `define` (see vite.config.ts) replaces with the `.env` value at build
 * time. This matters because `rt()`'s build-time branch uses DYNAMIC access
 * (`import.meta.env[key]`), which Vite cannot statically replace — so without
 * this table, local `.env` / `vite build` overrides would be ignored and only
 * container runtime-injection or defaults would apply.
 *
 * Resolution order stays: runtime injection (container) → build-time `.env` → default.
 */
const bt: Record<string, string | undefined> = {
  TELEMETRYFLOW_BRAND_NAME: import.meta.env.TELEMETRYFLOW_BRAND_NAME,
  TELEMETRYFLOW_BRAND_SHORT_NAME: import.meta.env.TELEMETRYFLOW_BRAND_SHORT_NAME,
  TELEMETRYFLOW_BRAND_TAGLINE: import.meta.env.TELEMETRYFLOW_BRAND_TAGLINE,
  TELEMETRYFLOW_DOMAIN: import.meta.env.TELEMETRYFLOW_DOMAIN,
  TELEMETRYFLOW_GITHUB_URL: import.meta.env.TELEMETRYFLOW_GITHUB_URL,
  TELEMETRYFLOW_LOGO_LIGHT: import.meta.env.TELEMETRYFLOW_LOGO_LIGHT,
  TELEMETRYFLOW_LOGO_DARK: import.meta.env.TELEMETRYFLOW_LOGO_DARK,
  TELEMETRYFLOW_LOGO_ICON: import.meta.env.TELEMETRYFLOW_LOGO_ICON,
  TELEMETRYFLOW_LOGO_WIDTH: import.meta.env.TELEMETRYFLOW_LOGO_WIDTH,
  TELEMETRYFLOW_LOGO_HEIGHT: import.meta.env.TELEMETRYFLOW_LOGO_HEIGHT,
  TELEMETRYFLOW_COPYRIGHT_COMPANY: import.meta.env.TELEMETRYFLOW_COPYRIGHT_COMPANY,
  TELEMETRYFLOW_COPYRIGHT_LEGAL_NAME:
    import.meta.env.TELEMETRYFLOW_COPYRIGHT_LEGAL_NAME,
  TELEMETRYFLOW_COPYRIGHT_LICENSE:
    import.meta.env.TELEMETRYFLOW_COPYRIGHT_LICENSE,
  TELEMETRYFLOW_COPYRIGHT_YEAR: import.meta.env.TELEMETRYFLOW_COPYRIGHT_YEAR,
  TELEMETRYFLOW_COPYRIGHT_TEXT: import.meta.env.TELEMETRYFLOW_COPYRIGHT_TEXT,
  TELEMETRYFLOW_SHOW_POWERED_BY: import.meta.env.TELEMETRYFLOW_SHOW_POWERED_BY,
  TELEMETRYFLOW_LINK_WEBSITE: import.meta.env.TELEMETRYFLOW_LINK_WEBSITE,
  TELEMETRYFLOW_LINK_DOCS: import.meta.env.TELEMETRYFLOW_LINK_DOCS,
  TELEMETRYFLOW_LINK_SUPPORT: import.meta.env.TELEMETRYFLOW_LINK_SUPPORT,
  TELEMETRYFLOW_LINK_PRIVACY: import.meta.env.TELEMETRYFLOW_LINK_PRIVACY,
  TELEMETRYFLOW_LINK_TERMS: import.meta.env.TELEMETRYFLOW_LINK_TERMS,
  TELEMETRYFLOW_THEME_PRIMARY_COLOR:
    import.meta.env.TELEMETRYFLOW_THEME_PRIMARY_COLOR,
  TELEMETRYFLOW_THEME_ACCENT_COLOR:
    import.meta.env.TELEMETRYFLOW_THEME_ACCENT_COLOR,
};

// Load white label config (runtime injection → build-time `.env` → defaults)
export const whiteLabelConfig: WhiteLabelConfig = {
  brandName: rt(
    "TELEMETRYFLOW_BRAND_NAME",
    bt.TELEMETRYFLOW_BRAND_NAME || defaultConfig.brandName,
  ),
  brandShortName: rt(
    "TELEMETRYFLOW_BRAND_SHORT_NAME",
    bt.TELEMETRYFLOW_BRAND_SHORT_NAME || defaultConfig.brandShortName,
  ),
  brandTagline: rt(
    "TELEMETRYFLOW_BRAND_TAGLINE",
    bt.TELEMETRYFLOW_BRAND_TAGLINE || defaultConfig.brandTagline,
  ),
  domain: rt(
    "TELEMETRYFLOW_DOMAIN",
    bt.TELEMETRYFLOW_DOMAIN || defaultConfig.domain,
  ),
  githubUrl: rt(
    "TELEMETRYFLOW_GITHUB_URL",
    bt.TELEMETRYFLOW_GITHUB_URL || defaultConfig.githubUrl,
  ),

  logo: {
    light: resolveLogoPath(
      rt("TELEMETRYFLOW_LOGO_LIGHT", bt.TELEMETRYFLOW_LOGO_LIGHT),
      defaultConfig.logo.light,
    ),
    dark: resolveLogoPath(
      rt("TELEMETRYFLOW_LOGO_DARK", bt.TELEMETRYFLOW_LOGO_DARK),
      defaultConfig.logo.dark,
    ),
    icon: resolveLogoPath(
      rt("TELEMETRYFLOW_LOGO_ICON", bt.TELEMETRYFLOW_LOGO_ICON),
      defaultConfig.logo.icon,
    ),
    width: rt(
      "TELEMETRYFLOW_LOGO_WIDTH",
      bt.TELEMETRYFLOW_LOGO_WIDTH || defaultConfig.logo.width!,
    ),
    height: rt(
      "TELEMETRYFLOW_LOGO_HEIGHT",
      bt.TELEMETRYFLOW_LOGO_HEIGHT || defaultConfig.logo.height!,
    ),
  },

  copyright: {
    companyName: rt(
      "TELEMETRYFLOW_COPYRIGHT_COMPANY",
      bt.TELEMETRYFLOW_COPYRIGHT_COMPANY || defaultConfig.copyright.companyName,
    ),
    legalName: rt(
      "TELEMETRYFLOW_COPYRIGHT_LEGAL_NAME",
      bt.TELEMETRYFLOW_COPYRIGHT_LEGAL_NAME ||
        defaultConfig.copyright.legalName!,
    ),
    license: rt(
      "TELEMETRYFLOW_COPYRIGHT_LICENSE",
      bt.TELEMETRYFLOW_COPYRIGHT_LICENSE || defaultConfig.copyright.license!,
    ),
    year: rt(
      "TELEMETRYFLOW_COPYRIGHT_YEAR",
      bt.TELEMETRYFLOW_COPYRIGHT_YEAR || String(defaultConfig.copyright.year),
    ),
    text: rt("TELEMETRYFLOW_COPYRIGHT_TEXT", bt.TELEMETRYFLOW_COPYRIGHT_TEXT),
    showPoweredBy:
      rt(
        "TELEMETRYFLOW_SHOW_POWERED_BY",
        bt.TELEMETRYFLOW_SHOW_POWERED_BY || "false",
      ) === "true" || defaultConfig.copyright.showPoweredBy,
  },

  links: {
    website: rt(
      "TELEMETRYFLOW_LINK_WEBSITE",
      bt.TELEMETRYFLOW_LINK_WEBSITE || defaultConfig.links.website!,
    ),
    documentation: rt(
      "TELEMETRYFLOW_LINK_DOCS",
      bt.TELEMETRYFLOW_LINK_DOCS || defaultConfig.links.documentation!,
    ),
    support: rt(
      "TELEMETRYFLOW_LINK_SUPPORT",
      bt.TELEMETRYFLOW_LINK_SUPPORT || defaultConfig.links.support!,
    ),
    privacy: rt("TELEMETRYFLOW_LINK_PRIVACY", bt.TELEMETRYFLOW_LINK_PRIVACY),
    terms: rt("TELEMETRYFLOW_LINK_TERMS", bt.TELEMETRYFLOW_LINK_TERMS),
  },

  theme: {
    primaryColor: rt(
      "TELEMETRYFLOW_THEME_PRIMARY_COLOR",
      bt.TELEMETRYFLOW_THEME_PRIMARY_COLOR,
    ),
    accentColor: rt(
      "TELEMETRYFLOW_THEME_ACCENT_COLOR",
      bt.TELEMETRYFLOW_THEME_ACCENT_COLOR,
    ),
  },
};

// Derived brand defaults for use across the app
export const brandDefaults = {
  get companyName() {
    return whiteLabelConfig.copyright.companyName;
  },
  get botName() {
    return `${whiteLabelConfig.copyright.companyName} Bot`;
  },
  get alertTitle() {
    return `${whiteLabelConfig.copyright.companyName} Alert`;
  },
  get poweredBy() {
    return `Powered by ${whiteLabelConfig.copyright.companyName}`;
  },
  get domain() {
    return whiteLabelConfig.domain;
  },
  get queryLanguageName() {
    return `${whiteLabelConfig.copyright.companyName} Query Language`;
  },
  get alertingLabel() {
    return `${whiteLabelConfig.copyright.companyName} Alerting`;
  },
  exampleEmail(prefix: string) {
    return `${prefix}@${whiteLabelConfig.domain}`;
  },
  exampleUrl(subdomain: string, path = "") {
    return `https://${subdomain}.${whiteLabelConfig.domain}${path}`;
  },
};

// Helper function to get copyright text
export function getCopyrightText(): string {
  const { copyright } = whiteLabelConfig;

  if (copyright.text) {
    return copyright.text;
  }

  const yearText =
    typeof copyright.year === "string" && copyright.year.includes("-")
      ? copyright.year
      : `${copyright.year}`;

  let text = `© ${yearText} ${copyright.companyName}. All rights reserved.`;

  if (copyright.showPoweredBy) {
    text += ` | Powered by ${copyright.companyName}`;
  }

  return text;
}

// Helper function to get logo based on theme
export function getLogo(isDark: boolean): string {
  return isDark ? whiteLabelConfig.logo.dark : whiteLabelConfig.logo.light;
}

export default whiteLabelConfig;

// ---------------------------------------------------------------------------
// Runtime theme application
// ---------------------------------------------------------------------------

/** Shade/tint helpers (kept local — SCSS tokens are build-time, this runs at runtime). */
function hexToRgb(hex: string): [number, number, number] {
  const m = hex.replace("#", "");
  const full = m.length === 3 ? m.split("").map((c) => c + c).join("") : m;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}
function mixRgb(
  c: [number, number, number],
  target: [number, number, number],
  amount: number,
): string {
  const ch = (v: number, t: number) =>
    Math.round(v + (t - v) * amount)
      .toString(16)
      .padStart(2, "0");
  return `#${ch(c[0], target[0])}${ch(c[1], target[1])}${ch(c[2], target[2])}`;
}

/**
 * Apply white-label theme colors to the runtime CSS layer so EVERY TFO
 * component (which consumes var(--primary) / var(--tfo-primary)) is rebranded
 * in BOTH light and dark mode. Brand colors are identical across themes —
 * only surfaces differ (see _root.scss design principles) — so a single
 * :root override covers both [data-tfo-theme] variants.
 *
 * No-op when TELEMETRYFLOW_THEME_PRIMARY_COLOR / _ACCENT_COLOR are unset
 * (default TelemetryFlow teal stays compiled-in via _tokens.scss).
 */
export function applyWhiteLabelTheme(): void {
  const t = whiteLabelConfig.theme;
  if (!t?.primaryColor && !t?.accentColor) return;

  const root = document.documentElement;
  const style = root.style;

  if (t.primaryColor) {
    const rgb = hexToRgb(t.primaryColor);
    style.setProperty("--tfo-primary", t.primaryColor);
    style.setProperty("--tfo-primary-hover", mixRgb(rgb, [0, 0, 0], 0.12));
    style.setProperty("--tfo-primary-btn", mixRgb(rgb, [255, 255, 255], 0.1));
    style.setProperty(
      "--tfo-glow-primary",
      `0 4px 14px rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.45)`,
    );
    // alias tokens used widely by components
    style.setProperty("--primary", t.primaryColor);
    style.setProperty("--primary-hover", mixRgb(rgb, [0, 0, 0], 0.12));
  }
  if (t.accentColor) {
    style.setProperty("--tfo-accent", t.accentColor);
    style.setProperty("--secondary", t.accentColor);
  }
}
