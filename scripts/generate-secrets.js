#!/usr/bin/env node

/**
 * Generate Secure Secrets for TelemetryFlow Uptime
 *
 * Prints cryptographically-random secrets to stdout for you to copy into your
 * own .env (which is gitignored). It NEVER writes files and NEVER commits.
 *
 * Usage:
 *   node scripts/generate-secrets.js              # Generate all secrets (decorated)
 *   node scripts/generate-secrets.js --env        # .env format only
 *   node scripts/generate-secrets.js --length 64  # Custom JWT/session length (bytes)
 *   node scripts/generate-secrets.js --format hex # Custom JWT/session format
 *   node scripts/generate-secrets.js --help
 */

import crypto from 'crypto';

// Parse arguments
const args = process.argv.slice(2);
let length = 32;
let format = 'base64';
let envOnly = false;

for (let i = 0; i < args.length; i++) {
  switch (args[i]) {
    case '--length':
      if (args[i + 1]) {
        length = parseInt(args[i + 1], 10);
        i++;
      }
      break;
    case '--format':
      if (args[i + 1]) {
        format = args[i + 1];
        i++;
      }
      break;
    case '--env':
      envOnly = true;
      break;
    case '--help':
    case '-h':
      console.log(`
TelemetryFlow Uptime - Secure Secret Generator

Usage:
  node scripts/generate-secrets.js [options]

Options:
  --length <number>   JWT/session length in bytes (default: 32, min: 32)
  --format <format>   JWT/session format: base64, hex, base64url (default: base64)
  --env               Output in .env format only (no decorations)
  --help, -h          Show this help
`);
      process.exit(0);
  }
}

// Validation
if (length < 32) {
  console.error('Error: Length must be at least 32 bytes');
  process.exit(1);
}

const validFormats = ['base64', 'hex', 'base64url'];
if (!validFormats.includes(format)) {
  console.error(`Error: Format must be one of: ${validFormats.join(', ')}`);
  process.exit(1);
}

// Secret generation helpers
function generateSecret(bytes, encoding) {
  const buffer = crypto.randomBytes(bytes);
  if (encoding === 'base64url') {
    return buffer
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
  }
  return buffer.toString(encoding);
}

function generateHexString(len) {
  return crypto.randomBytes(Math.ceil(len / 2)).toString('hex').slice(0, len);
}

// Generate the TelemetryFlow Uptime secret set
const secrets = {};

// JWT & session
secrets.JWT_SECRET = generateSecret(length, format);
secrets.JWT_REFRESH_SECRET = generateSecret(length, format);
secrets.SESSION_SECRET = generateSecret(length, format);

// AES-256-GCM encryption keys (32 bytes => 64 hex chars)
secrets.ENCRYPTION_KEY = generateHexString(64);
// Dedicated keyed-HMAC secret for API-key hashing (ApiKey.hashSecret). Kept
// independent of ENCRYPTION_KEY so the two never share key material.
secrets.API_KEY_HASH_SECRET = generateHexString(64);
secrets.MFA_ENCRYPTION_KEY = generateHexString(64);
secrets.LLM_ENCRYPTION_KEY = generateHexString(64);
// Dedicated key for notification channel credentials (Slack/PagerDuty/SMTP),
// fail-fast at boot with no JWT_SECRET fallback.
secrets.NOTIFICATION_ENCRYPTION_KEY = generateHexString(64);

// Datastore passwords (docker-compose requires these — fail-closed, no weak defaults)
secrets.POSTGRES_PASSWORD = generateHexString(48);
secrets.CLICKHOUSE_PASSWORD = generateHexString(48);
secrets.REDIS_PASSWORD = generateHexString(48);
secrets.VALKEY_PASSWORD = generateHexString(48);
secrets.BULLMQ_VALKEY_PASSWORD = secrets.VALKEY_PASSWORD;

// Seed login password for the bootstrap admin user (required, >=12 chars;
// the Aa1@ prefix guarantees upper/lower/digit/special complexity-policy compliance).
secrets.SEED_DEFAULT_PASSWORD = `Aa1@${generateHexString(24)}`;

const envLines = () => [
  '# JWT & Session Secrets',
  `JWT_SECRET=${secrets.JWT_SECRET}`,
  `JWT_REFRESH_SECRET=${secrets.JWT_REFRESH_SECRET}`,
  `SESSION_SECRET=${secrets.SESSION_SECRET}`,
  '',
  '# Encryption Keys (AES-256-GCM, 32 bytes / 64 hex)',
  `ENCRYPTION_KEY=${secrets.ENCRYPTION_KEY}`,
  `API_KEY_HASH_SECRET=${secrets.API_KEY_HASH_SECRET}`,
  `MFA_ENCRYPTION_KEY=${secrets.MFA_ENCRYPTION_KEY}`,
  `LLM_ENCRYPTION_KEY=${secrets.LLM_ENCRYPTION_KEY}`,
  `NOTIFICATION_ENCRYPTION_KEY=${secrets.NOTIFICATION_ENCRYPTION_KEY}`,
  '',
  '# Datastore Passwords',
  `POSTGRES_PASSWORD=${secrets.POSTGRES_PASSWORD}`,
  `CLICKHOUSE_PASSWORD=${secrets.CLICKHOUSE_PASSWORD}`,
  `REDIS_PASSWORD=${secrets.REDIS_PASSWORD}`,
  `VALKEY_PASSWORD=${secrets.VALKEY_PASSWORD}`,
  `BULLMQ_VALKEY_PASSWORD=${secrets.BULLMQ_VALKEY_PASSWORD}`,
  '',
  '# Seed bootstrap admin login password (required, >=12 chars)',
  `SEED_DEFAULT_PASSWORD=${secrets.SEED_DEFAULT_PASSWORD}`,
];

// Output
if (envOnly) {
  console.log(envLines().join('\n'));
} else {
  console.log('\n=============================================');
  console.log('  TelemetryFlow Uptime - Secret Generator');
  console.log('=============================================\n');
  console.log('.env Format (copy into your gitignored .env):');
  console.log('---------------------------------------------');
  console.log(envLines().join('\n'));
  console.log('');
  console.log('Security Tips:');
  console.log('--------------');
  console.log('- Never commit secrets to git (.env is gitignored)');
  console.log('- Use different secrets per environment');
  console.log('- Rotate secrets every 90 days');
  console.log('- Store in a secrets manager (AWS Secrets Manager, HashiCorp Vault, etc.)');
  console.log('');
}

process.exit(0);
