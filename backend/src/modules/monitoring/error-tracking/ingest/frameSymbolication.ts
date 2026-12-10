import { ParsedFrame } from "./types";
import {
  MinifiedFrame,
  SymbolicatedFrame,
} from "../symbolication/JsSymbolicatorService";

/**
 * Pure frame <-> symbolication mapping for the native ingest write path
 * (spec §14.2). The ingest service owns the I/O (loading the release source map
 * via SymbolicateEventService); these helpers are framework-free so the mapping
 * and the JS-detection gate are unit-testable without a cluster or DB.
 */

const JS_FILE_RE = /\.(jsx?|mjs|cjs|tsx?)(\?|$)/i;
const JS_SDK_RE = /(javascript|js|node|browser|react|vue|angular|svelte|next)/i;

/**
 * Only attempt JS symbolication when the event actually looks like JS — a source
 * map must never be applied to Python/Java/Go frames (it would mis-resolve by
 * (line,col)). Conservative: any in-app JS-looking filename, or a JS-ish SDK.
 */
export function looksLikeJs(frames: ParsedFrame[], sdkName: string): boolean {
  if (frames.some((f) => JS_FILE_RE.test(f.filename))) return true;
  if (sdkName && JS_SDK_RE.test(sdkName)) return true;
  return false;
}

/** Map stored ParsedFrame[] to the symbolicator's MinifiedFrame[] input shape. */
export function parsedToMinified(frames: ParsedFrame[]): MinifiedFrame[] {
  return frames.map((f) => ({
    filename: f.filename,
    function: f.function,
    lineno: f.lineno,
    colno: f.colno,
    inApp: f.in_app,
  }));
}

/**
 * Fold the symbolicator's result back onto the original ParsedFrame[]. For a
 * resolved frame, the original source position (file/line/col/function) replaces
 * the minified one; `module` and `in_app` are preserved from the original. An
 * unresolved frame is returned byte-for-byte unchanged, so a partial/missing map
 * never drops or corrupts frames. Length mismatch → originals (defensive).
 */
export function applySymbolication(
  original: ParsedFrame[],
  symbolicated: SymbolicatedFrame[],
): ParsedFrame[] {
  if (symbolicated.length !== original.length) return original;
  return original.map((orig, i) => {
    const s = symbolicated[i];
    if (!s || !s.symbolicated) return orig;
    return {
      module: orig.module,
      function: s.origFunction ?? orig.function,
      filename: s.origFilename ?? orig.filename,
      lineno: s.origLineno ?? orig.lineno,
      colno: s.origColno ?? orig.colno,
      in_app: orig.in_app,
    };
  });
}
