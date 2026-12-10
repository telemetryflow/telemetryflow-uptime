import { existsSync } from "fs";
import { join } from "path";
import { Logger } from "@nestjs/common";
import { Resvg } from "@resvg/resvg-js";

/**
 * SVG → PNG rasterization for the alert graph snapshot.
 *
 * The SVG (AlertSnapshotRenderer) stays the canonical, regenerable artifact —
 * it can be re-rendered from stored snapshotMetadata even after data retention
 * wipes the underlying metrics. PNG is a DERIVED delivery format produced ONLY
 * for notification attachments (email + webhook), because SVG cannot be safely
 * attached to email or delivered to webhook consumers (mail clients block SVG;
 * webhook consumers can't render/trust it).
 *
 * Uses @resvg/resvg-js (Rust-backed, no system libs, prebuilt binaries).
 *
 * FONT HANDLING (critical): the SVG labels its text nodes with the TFO theme
 * font (`'Inter', sans-serif`). The production runtime image (node:24-alpine)
 * ships with NO system fonts, so relying on `loadSystemFonts` there resolves
 * nothing and every `<text>` (title, value, threshold, axis labels, footer)
 * renders blank — a broken, text-less PNG. We therefore bundle Inter (the TFO
 * theme font — Regular 400 + Bold 700, the weights the snapshot uses; see
 * ./assets/README.md) and load it explicitly, mapping the `sans-serif` generic
 * onto Inter too, so rasterization is deterministic in every environment
 * (macOS dev, Alpine prod, CI) and never depends on host fonts.
 */

const logger = new Logger("snapshotPng");

const DEFAULT_PNG_WIDTH = 1280;

/** TFO theme primary font (matches the app body + `.tfo-time-cell`). */
const BUNDLED_FONT_FAMILY = "Inter";
/** Bundled font files — resolve in both dev (ts source) and prod (compiled dist,
 * copied via the `**\/*.ttf` asset rule in nest-cli.json). Regular + Bold cover
 * the 400/700 weights the snapshot SVG renders. */
const BUNDLED_FONT_PATHS = [
  join(__dirname, "assets", "Inter-Regular.ttf"),
  join(__dirname, "assets", "Inter-Bold.ttf"),
];

/** Resolve the bundled font files once; empty (with a warning) if none exist. */
function resolveFontFiles(): string[] {
  const found = BUNDLED_FONT_PATHS.filter((p) => existsSync(p));
  if (found.length === 0) {
    logger.warn(
      `Bundled Inter fonts not found under ${join(__dirname, "assets")}; snapshot PNG text may render blank. ` +
        `Ensure the **/*.ttf asset rule in nest-cli.json copied them into dist.`,
    );
  }
  return found;
}

/** Rasterize an SVG string to a PNG Buffer, or null on failure (never throws). */
export function svgToPngBuffer(
  svg: string,
  width: number = DEFAULT_PNG_WIDTH,
): Buffer | null {
  if (!svg) return null;
  const fontFiles = resolveFontFiles();
  try {
    const resvg = new Resvg(svg, {
      fitTo: { mode: "width", value: width },
      background: "#ffffff",
      font: {
        // Bundled font only — deterministic across environments, and required
        // because Alpine (prod) has no system fonts to fall back on.
        loadSystemFonts: fontFiles.length === 0,
        fontFiles,
        defaultFontFamily: BUNDLED_FONT_FAMILY,
        sansSerifFamily: BUNDLED_FONT_FAMILY,
      },
    });
    return Buffer.from(resvg.render().asPng());
  } catch (err) {
    // Previously swallowed silently — a null here means the email/webhook has
    // NO snapshot image at all, so surface the reason for diagnosis.
    logger.error(
      `SVG→PNG rasterization failed: ${err instanceof Error ? err.message : String(err)}`,
    );
    return null;
  }
}

/** Rasterize an SVG string to a `data:image/png;base64,...` URI, or null. */
export function svgToPngDataUri(
  svg: string,
  width: number = DEFAULT_PNG_WIDTH,
): string | null {
  const buf = svgToPngBuffer(svg, width);
  return buf ? `data:image/png;base64,${buf.toString("base64")}` : null;
}
