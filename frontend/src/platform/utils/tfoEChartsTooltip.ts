// Shared ECharts tooltip styling so `tooltip.formatter` tooltips match the DOM
// TfoTooltip component. Use `tfoTooltipContainer()` on the ECharts `tooltip`
// option and `tfoTooltipHtml()` to build the formatter's HTML string.

export interface TfoTooltipHtmlRow {
  label: string;
  value: string;
  /** Optional leading series swatch color. */
  swatch?: string;
  /** Optional value color. */
  color?: string;
}

export interface TfoTooltipHtmlOptions {
  title?: string;
  subtitle?: string;
  rows: TfoTooltipHtmlRow[];
  /** Cap rows and append a "+N more" line. */
  maxRows?: number;
}

// ── Theme-aware colour palette ──────────────────────────────────────────────
// ECharts tooltip options are evaluated on each chart render and the formatter
// runs on every hover, so reading the theme at call time keeps both the
// container background and the inner text in sync with the active theme.
// Without this, light text on a light background (or vice-versa) becomes
// invisible when the user switches themes.
function isLightTheme(): boolean {
  return document.documentElement.getAttribute("data-tfo-theme") === "light";
}

interface TooltipPalette {
  bg: string;
  border: string;
  shadow: string;
  sub: string;
  label: string;
  value: string;
}

function tooltipPalette(): TooltipPalette {
  return isLightTheme()
    ? {
        bg: "rgba(255, 255, 255, 0.98)",
        border: "rgba(226, 232, 240, 0.8)",
        shadow: "0 10px 30px rgba(0,0,0,0.15)",
        sub: "#64748b",
        label: "#475569",
        value: "#0f172a",
      }
    : {
        bg: "rgba(15, 23, 42, 0.96)",
        border: "rgba(148, 163, 184, 0.28)",
        shadow: "0 10px 30px rgba(0,0,0,0.45)",
        sub: "#94a3b8",
        label: "#cbd5e1",
        value: "#f1f5f9",
      };
}

/**
 * Container styling for an ECharts `tooltip` option — matches `.tfo-tooltip`.
 * Spread into the tooltip option: `tooltip: { ...tfoTooltipContainer(), formatter }`.
 */
export function tfoTooltipContainer() {
  const c = tooltipPalette();
  return {
    backgroundColor: c.bg,
    borderColor: c.border,
    borderWidth: 1,
    padding: 0,
    textStyle: { color: c.value, fontSize: 12 },
    extraCssText: `border-radius:10px;box-shadow:${c.shadow};z-index:4000;`,
  };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Build a tooltip HTML string matching the TfoTooltip look. */
export function tfoTooltipHtml(opts: TfoTooltipHtmlOptions): string {
  const { title, subtitle, rows, maxRows } = opts;
  // Evaluate per-call so the palette tracks the live theme — the formatter
  // runs on every hover, so a theme switch is picked up immediately.
  const C = tooltipPalette();
  const shown = maxRows ? rows.slice(0, maxRows) : rows;
  const overflow = maxRows && rows.length > maxRows ? rows.length - maxRows : 0;

  const head = title
    ? `<div class="tfo-chart-tooltip-title">${escapeHtml(title)}</div>`
    : "";
  const sub = subtitle
    ? `<div style="color:${C.sub};font-size:11px;margin-bottom:8px">${escapeHtml(subtitle)}</div>`
    : "";
  // Dashed divider between head and body — emits the global
  // `.tfo-chart-tooltip-divider` class so the styling lives once in
  // `tfo-chart-tooltip.scss` (shared with TfoVolumeBars).
  const divider = title
    ? `<div class="tfo-chart-tooltip-divider"></div>`
    : "";

  // Flex rows (not a table): the label flexes + truncates with ellipsis while the
  // value never wraps or shrinks — so the value always stays fully inside the
  // tooltip and keeps a fixed gap from the key regardless of label length.
  const body = shown
    .map((r) => {
      const swatch = r.swatch
        ? `<span style="display:inline-block;flex-shrink:0;width:9px;height:9px;border-radius:2px;background:${r.swatch};margin-right:6px"></span>`
        : "";
      return (
        `<div style="display:flex;align-items:center;gap:18px;padding:2px 0">` +
        `<span style="display:flex;align-items:center;flex:0 1 auto;min-width:0;max-width:260px;color:${C.label};overflow:hidden;white-space:nowrap">${swatch}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(r.label)}</span></span>` +
        `<span style="flex:1 0 auto;text-align:right;font-family:monospace;font-weight:600;white-space:nowrap;color:${r.color || C.value}">${escapeHtml(r.value)}</span>` +
        `</div>`
      );
    })
    .join("");

  const more = overflow
    ? `<div style="color:${C.sub};padding-top:4px;font-size:11px">+${overflow} more</div>`
    : "";

  return (
    `<div style="padding:10px 12px;min-width:180px;font-size:12px;line-height:1.5;color:${C.value}">` +
    head +
    sub +
    divider +
    body +
    more +
    `</div>`
  );
}
