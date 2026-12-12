import { execFileSync } from "child_process";
import { join } from "path";
import {
  assertProductionSecrets,
  isPublishedSecret,
} from "../secret-policy";

// Secrets the generator must emit for a secure Uptime production deploy.
// DB_MONITORING_ENCRYPTION_KEY and ATLAS_ENCRYPTION_KEY are intentionally
// absent: the DB-monitoring and MongoDB-Atlas modules are not part of the
// Uptime scope, so no code reads those keys. (They remain in secret-policy's
// shared denylist for the full platform, but Uptime does not generate them.)
const REQUIRED_KEYS = [
  "JWT_SECRET",
  "JWT_REFRESH_SECRET",
  "SESSION_SECRET",
  "ENCRYPTION_KEY",
  "API_KEY_HASH_SECRET",
  "MFA_ENCRYPTION_KEY",
  "LLM_ENCRYPTION_KEY",
  "NOTIFICATION_ENCRYPTION_KEY",
];

function generate(): Record<string, string> {
  const script = join(__dirname, "../../../../../scripts/generate-secrets.js");
  const out = execFileSync("node", [script, "--env"], { encoding: "utf8" });
  const env: Record<string, string> = {};
  for (const line of out.split("\n")) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line);
    if (match) env[match[1]] = match[2];
  }
  return env;
}

describe("scripts/generate-secrets.js vs production secret policy", () => {
  const generated = generate();

  it.each(REQUIRED_KEYS)("generates a non-placeholder %s", (key) => {
    expect(generated[key]).toBeTruthy();
    expect(isPublishedSecret(generated[key])).toBe(false);
  });

  it("produces output accepted by assertProductionSecrets", () => {
    expect(() =>
      assertProductionSecrets({
        ...generated,
        NODE_ENV: "production",
      } as NodeJS.ProcessEnv),
    ).not.toThrow();
  });
});
