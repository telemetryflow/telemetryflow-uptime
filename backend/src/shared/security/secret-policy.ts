import { createHash } from "crypto";

/**
 * Secrets that ship with this repository (env templates, code fallbacks) are
 * public knowledge. Production must not run on them. Nothing here applies
 * outside NODE_ENV=production, so local development is unaffected.
 */
const PLACEHOLDER =
  /change[-_]?me|replace[-_]?me|change[-_]in[-_]production|changeit|default[-_]dev|default[-_]encryption|your[-_]|placeholder|^<.*>$/i;

/** SHA-256 of the literal values in the tracked .env templates. */
const PUBLISHED = new Set([
  "98ffafda1da94e0b6abf6b1d92fe6469971622130df9b105a0ceb469117817c5",
  "a909ea2b0cbbe60aa318db471199353f2583bdd29013c922e76bb5c6490ccfd5",
  "85aca76dc5ce07c9e5c5c05741f9b4696f35ca3370ddad1fb552320fab67c7bd",
  "84a6da8195627bbb803470b312d27fb2e1a7da01ab79e3b2383698f793fc9373",
  "f9f1124d62bf3eb5a7757fb42ef2badd77287e96a4bf7910e13fa7c137fcaeee",
  "25a2d71af61d5b886ededae6b0861b21b64fd186996a2dab7da30a0f07048ba7",
  "efad89b3b0f868f812c4b49095baf1e299d7a5ef54656f7fe99201bfe5ac2090",
  "f9923e7cd2f5bbd56c2abf012a11b1e4e91bbd23ca3fae1ca433baa44e193479",
  "d145e502a4d47aa1f48ae8ee0d29f66ba2751b261d23026315e0552e1863bd2e",
  "01f3f802cb689ea496c1d6de3050c1dd300031792327d3ac37c00c233041b277",
]);

const CHECKED_VARIABLES = [
  "JWT_SECRET",
  "JWT_REFRESH_SECRET",
  "SESSION_SECRET",
  "ENCRYPTION_KEY",
  "API_KEY_HASH_SECRET",
  "MFA_ENCRYPTION_KEY",
  "LLM_ENCRYPTION_KEY",
  "DB_MONITORING_ENCRYPTION_KEY",
  "ATLAS_ENCRYPTION_KEY",
  "NOTIFICATION_ENCRYPTION_KEY",
];

export function isPublishedSecret(value: string): boolean {
  return (
    PLACEHOLDER.test(value) ||
    PUBLISHED.has(createHash("sha256").update(value).digest("hex"))
  );
}

/** Call before the app is built. Names variables, never their values. */
export function assertProductionSecrets(
  env: NodeJS.ProcessEnv = process.env,
): void {
  if (env.NODE_ENV !== "production") return;
  const insecure = CHECKED_VARIABLES.filter((name) => {
    const value = env[name];
    return !!value && isPublishedSecret(value);
  });
  if (insecure.length) {
    throw new Error(
      `Refusing to start: ${insecure.join(", ")} still hold(s) a placeholder or published default. ` +
        "Generate real values (pnpm run generate:secrets).",
    );
  }
}

/**
 * For code that has a built-in development key: production gets an error at
 * the point of use instead of silently encrypting with a public key.
 */
export function secretOrDevDefault(
  name: string,
  value: string | undefined,
  devDefault: string,
): string {
  if (process.env.NODE_ENV !== "production") return value || devDefault;
  if (!value || isPublishedSecret(value)) {
    throw new Error(`${name} must be set to a non-default value in production`);
  }
  return value;
}
