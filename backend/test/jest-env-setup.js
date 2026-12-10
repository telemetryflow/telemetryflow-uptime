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
