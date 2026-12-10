import { readFileSync } from "fs";
import { join } from "path";

/**
 * Single source of truth for the running application version.
 *
 * Resolution order:
 *   1. `APP_VERSION` env (lets the deploy pin/override the reported version)
 *   2. the repo `package.json` `version` (the global version, e.g. 2.6.0)
 *   3. `npm_package_version` env (set when launched via npm/pnpm)
 *   4. "0.0.0" fallback
 *
 * Use this instead of hardcoding a version (e.g. in User-Agent strings).
 */
function resolveAppVersion(): string {
  if (process.env.APP_VERSION) return process.env.APP_VERSION;
  try {
    const pkg = JSON.parse(
      readFileSync(join(process.cwd(), "package.json"), "utf8"),
    ) as { version?: string };
    if (pkg.version) return pkg.version;
  } catch {
    // package.json not readable from cwd — fall through
  }
  return process.env.npm_package_version || "0.0.0";
}

export const APP_VERSION = resolveAppVersion();
