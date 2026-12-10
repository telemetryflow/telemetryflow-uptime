import { ParsedFrame } from "../types";

/**
 * Parse a native C / C++ backtrace into frames (spec §5.3). Pure. Covers the
 * two common forms:
 *   GDB:    #0  0x00005555 in Order::submit(int) at src/order.cpp:42
 *           #1  0x00005560 in main () at src/main.cpp:12
 *   ASan/libc: #2 0x4a1b2c in handle_request /app/server/handler.c:88:5
 * C and C++ share this shape (StackLanguage "c" | "cpp"). `in_app` is false for
 * system paths (/usr/, /lib/, libc/libstdc++). The symbol (up to the first
 * "(" ) becomes the function; a `ns::Class::method` symbol also fills module.
 */
// #N [0x..] [in] symbol[(args)] (at|,)? file:line[:col]
const GDB_FRAME =
  /^#\d+\s+(?:0x[0-9a-fA-F]+\s+)?(?:in\s+)?([^\s(]+)\s*(?:\([^)]*\))?\s+(?:at\s+)?(.+?):(\d+)(?::\d+)?\s*$/;

function isVendor(filename: string): boolean {
  return (
    filename.startsWith("/usr/") ||
    filename.startsWith("/lib/") ||
    filename.includes("/gcc/") ||
    filename.includes("libstdc++") ||
    filename.includes("libc++") ||
    filename.includes("/sysdeps/")
  );
}

function moduleOf(symbol: string): string {
  const idx = symbol.lastIndexOf("::");
  return idx === -1 ? "" : symbol.slice(0, idx);
}

function funcOf(symbol: string): string {
  const idx = symbol.lastIndexOf("::");
  return idx === -1 ? symbol : symbol.slice(idx + 2);
}

export function parseNativeStack(raw: string): ParsedFrame[] {
  if (!raw) return [];
  const frames: ParsedFrame[] = [];

  for (const line of raw.split("\n")) {
    const m = GDB_FRAME.exec(line.trim());
    if (!m) continue;
    const symbol = m[1];
    const filename = m[2];
    frames.push({
      module: moduleOf(symbol),
      function: funcOf(symbol),
      filename,
      lineno: Number(m[3]),
      colno: 0,
      in_app: !isVendor(filename),
    });
  }

  // Native backtraces list the innermost (crashing) frame first; keep order.
  return frames;
}
