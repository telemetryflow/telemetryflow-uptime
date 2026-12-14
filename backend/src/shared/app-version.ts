import { readFileSync } from "fs";
import { dirname, join } from "path";

/**
 * Single source of truth for the running application version.
 *
 * Resolution order:
 *   1. `APP_VERSION` env (lets the deploy pin/override the reported version)
 *   2. the nearest `package.json` `version`, searched upward from BOTH the
 *      current working directory AND this module's own directory. Searching
 *      from `__dirname` is what makes it work in the production container,
 *      where the cwd (`/app`) differs from where the app files live
 *      (`/app/backend`) — reading only `cwd/package.json` previously missed
 *      the manifest and silently reported `0.0.0`.
 *   3. `npm_package_version` env (set when launched via npm/pnpm)
 *   4. "0.0.0" fallback
 *
 * Use this instead of hardcoding a version (e.g. in User-Agent strings).
 */
function readVersionFrom(startDir: string): string | undefined {
  let current = startDir;
  // Walk up toward the filesystem root looking for a package.json version.
  for (;;) {
    try {
      const pkg = JSON.parse(
        readFileSync(join(current, "package.json"), "utf8"),
      ) as { version?: string };
      if (pkg.version) return pkg.version;
    } catch {
      // No readable package.json at this level — keep walking up.
    }
    const parent = dirname(current);
    if (parent === current) break; // reached the filesystem root
    current = parent;
  }
  return undefined;
}

function resolveAppVersion(): string {
  if (process.env.APP_VERSION) return process.env.APP_VERSION;

  for (const startDir of [process.cwd(), __dirname]) {
    const version = readVersionFrom(startDir);
    if (version) return version;
  }

  return process.env.npm_package_version || "0.0.0";
}

export const APP_VERSION = resolveAppVersion();
