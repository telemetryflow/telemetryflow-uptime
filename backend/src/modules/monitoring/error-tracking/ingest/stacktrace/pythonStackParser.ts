import { ParsedFrame } from "../types";

/**
 * Parse a CPython traceback into frames (spec §5.3). Pure. CPython frames are
 * two lines:
 *   File "/abs/path/mod.py", line 42, in function_name
 *       offending_source_line()
 * CPython lists the OUTERMOST frame first, so the throwing frame is LAST; we
 * reverse to put the most-recent frame on top (consistent with the other
 * parsers). `in_app` is false for site-packages / dist-packages / stdlib paths.
 */
const PY_FRAME = /^\s*File "(.+?)", line (\d+), in (.+?)\s*$/;

function isVendor(filename: string): boolean {
  return (
    filename.includes("site-packages") ||
    filename.includes("dist-packages") ||
    filename.includes("/lib/python") ||
    filename.startsWith("<frozen ")
  );
}

export function parsePythonStack(raw: string): ParsedFrame[] {
  if (!raw) return [];
  const frames: ParsedFrame[] = [];

  for (const line of raw.split("\n")) {
    const m = PY_FRAME.exec(line);
    if (m) {
      const filename = m[1];
      frames.push({
        module: "",
        function: m[3].trim(),
        filename,
        lineno: Number(m[2]),
        colno: 0,
        in_app: !isVendor(filename),
      });
    }
  }

  // Reverse: CPython prints outermost→innermost; we want innermost (throwing) first.
  return frames.reverse();
}
