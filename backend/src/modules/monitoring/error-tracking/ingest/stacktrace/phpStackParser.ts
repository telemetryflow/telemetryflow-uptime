import { ParsedFrame } from "../types";

/**
 * Parse a PHP backtrace (Throwable::getTraceAsString / Xdebug) into frames
 * (spec §5.3). Pure. PHP entries look like:
 *   #0 /var/www/app/src/OrderService.php(88): App\OrderService->submit()
 *   #1 /var/www/app/public/index.php(12): App\OrderService->handle(Array)
 *   #2 {main}
 * PHP lists the throwing frame first (#0). `in_app` is false for `/vendor/`
 * (Composer) paths. The `Class->method` / `Class::method` call becomes the
 * function; the class portion becomes the module.
 */
const PHP_FRAME = /^#\d+\s+(.+?)\((\d+)\):\s+(.+?)\s*$/;

function isVendor(filename: string): boolean {
  return filename.includes("/vendor/") || filename.includes("\\vendor\\");
}

export function parsePhpStack(raw: string): ParsedFrame[] {
  if (!raw) return [];
  const frames: ParsedFrame[] = [];

  for (const line of raw.split("\n")) {
    const m = PHP_FRAME.exec(line.trim());
    if (!m) continue;

    const filename = m[1];
    const call = m[3].replace(/\(.*\)$/, ""); // drop the arg list
    const sep = call.includes("::") ? "::" : "->";
    const parts = call.split(/::|->/);
    const fn = parts.length > 1 ? parts[parts.length - 1] : call;
    const mod = parts.length > 1 ? parts.slice(0, -1).join(sep) : "";

    frames.push({
      module: mod,
      function: fn,
      filename,
      lineno: Number(m[2]),
      colno: 0,
      in_app: !isVendor(filename),
    });
  }

  // PHP lists the throwing frame first; keep source order.
  return frames;
}
