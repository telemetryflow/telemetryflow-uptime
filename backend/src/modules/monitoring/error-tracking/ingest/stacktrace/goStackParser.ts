import { ParsedFrame } from "../types";

/**
 * Parse a Go panic/goroutine stacktrace into frames (spec §5.3). Pure. Go emits
 * two lines per frame:
 *   main.(*Server).handle(0xc0000b4000, 0x7f...)
 *   	/app/server/handler.go:88 +0x1a5
 * The first line carries the function (with package), the second the file:line.
 * `in_app` is false for GOROOT (`/usr/local/go/`) and module-cache paths.
 */
// Greedy up to the LAST "(" so receiver methods keep their `(*Type)` segment,
// e.g. `main.(*Server).handle(0xc0000b4000)` → `main.(*Server).handle`.
const GO_FUNC = /^(\S.*)\(.*\)$/;
const GO_LOC = /^\t(.+?):(\d+)(?:\s+\+0x[0-9a-f]+)?\s*$/;

function isVendor(filename: string): boolean {
  return (
    filename.includes("/usr/local/go/") ||
    filename.includes("/go/pkg/mod/") ||
    filename.includes("/goroot/") ||
    filename.includes("/libexec/src/") // homebrew go stdlib
  );
}

function pkgOf(fn: string): string {
  // "main.(*Server).handle" → "main"; "github.com/x/y.Do" → "github.com/x/y"
  const slash = fn.lastIndexOf("/");
  const dot = fn.indexOf(".", slash + 1);
  return dot === -1 ? fn : fn.slice(0, dot);
}

export function parseGoStack(raw: string): ParsedFrame[] {
  if (!raw) return [];
  const lines = raw.split("\n");
  const frames: ParsedFrame[] = [];

  for (let i = 0; i < lines.length; i++) {
    const fnMatch = GO_FUNC.exec(lines[i].trim());
    if (!fnMatch) continue;
    // Skip the "goroutine N [running]:" header line (no file line follows a non-func).
    const locMatch = i + 1 < lines.length ? GO_LOC.exec(lines[i + 1]) : null;
    if (!locMatch) continue;

    const fn = fnMatch[1];
    const filename = locMatch[1];
    frames.push({
      module: pkgOf(fn),
      function: fn,
      filename,
      lineno: Number(locMatch[2]),
      colno: 0,
      in_app: !isVendor(filename),
    });
    i++; // consume the location line
  }

  // Go lists the panicking frame first; keep source order.
  return frames;
}
