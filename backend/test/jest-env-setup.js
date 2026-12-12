/**
 * Jest global env setup (runs before each test file, before the framework).
 *
 * Provides deterministic, NON-PRODUCTION defaults for server-side secrets that
 * domain/application code now requires to be present (fail-closed). These are
 * test-only placeholders — never real secrets — so keyed hashing (e.g.
 * ApiKey.hashSecret) is consistent and reproducible across the suite.
 */
process.env.ENCRYPTION_KEY =
  process.env.ENCRYPTION_KEY || "test-encryption-key-not-a-real-secret-0123456789";
process.env.API_KEY_HASH_SECRET =
  process.env.API_KEY_HASH_SECRET || process.env.ENCRYPTION_KEY;

// JWT signing secrets. jwt.config.ts `requireSecret()` fails fast when these are
// absent or shorter than 32 characters (a hardcoded fallback would let the
// server boot with a forgeable secret). Tests that construct the auth/token
// services need valid-length, deterministic placeholders — these are test-only,
// never real secrets.
process.env.JWT_SECRET =
  process.env.JWT_SECRET || "test-jwt-access-secret-not-a-real-secret-0123456789";
process.env.JWT_REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET || "test-jwt-refresh-secret-not-a-real-secret-0123456789";
