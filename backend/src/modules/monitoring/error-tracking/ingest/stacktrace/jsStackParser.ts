import { ParsedFrame } from "../types";

/**
 * Parse a V8 / Node / browser JavaScript stacktrace into frames (spec §5.3).
 * Pure. Handles the two canonical V8 forms:
 *   at functionName (/abs/path/file.js:12:5)
 *   at /abs/path/file.js:12:5            (anonymous)
 * and the Firefox form `fn@/path:12:5`. `in_app` is false for node_modules /
 * node internals; the dispatcher may refine it further.
 */
const V8_WITH_FN = /^\s*at\s+(.+?)\s+\((.+?):(\d+):(\d+)\)\s*$/;
const V8_NO_FN = /^\s*at\s+(.+?):(\d+):(\d+)\s*$/;
const FIREFOX = /^\s*(.*?)@(.+?):(\d+):(\d+)\s*$/;

function isVendor(filename: string): boolean {
  return (
    filename.includes("node_modules") ||
    filename.startsWith("node:") ||
    filename.startsWith("internal/") ||
    filename === "<anonymous>"
  );
}

export function parseJsStack(raw: string): ParsedFrame[] {
  if (!raw) return [];
  const frames: ParsedFrame[] = [];

  for (const line of raw.split("\n")) {
    let m = V8_WITH_FN.exec(line);
    if (m) {
      const filename = m[2];
      frames.push({
        module: "",
        function: m[1].trim(),
        filename,
        lineno: Number(m[3]),
        colno: Number(m[4]),
        in_app: !isVendor(filename),
      });
      continue;
    }

    m = V8_NO_FN.exec(line);
    if (m) {
      const filename = m[1];
      frames.push({
        module: "",
        function: "<anonymous>",
        filename,
        lineno: Number(m[2]),
        colno: Number(m[3]),
        in_app: !isVendor(filename),
      });
      continue;
    }

    m = FIREFOX.exec(line);
    if (m && m[2].includes("/")) {
      const filename = m[2];
      frames.push({
        module: "",
        function: (m[1] || "<anonymous>").trim(),
        filename,
        lineno: Number(m[3]),
        colno: Number(m[4]),
        in_app: !isVendor(filename),
      });
    }
  }

  // V8 lists the throwing frame first; keep source order (top = most recent).
  return frames;
}
