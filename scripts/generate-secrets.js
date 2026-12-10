#!/usr/bin/env node

/**
 * Generate Secure Secrets for TelemetryFlow Platform
 *
 * Usage:
 *   node scripts/generate-secrets.js              # Generate all secrets
 *   node scripts/generate-secrets.js --api-keys   # Generate only API keys
 *   node scripts/generate-secrets.js --jwt        # Generate only JWT secrets
 *   node scripts/generate-secrets.js --length 64  # Custom length
 *   node scripts/generate-secrets.js --format hex # Custom format
 *   node scripts/generate-secrets.js --env        # Output as .env format only
 */

import crypto from 'crypto';

// Parse arguments
const args = process.argv.slice(2);
let length = 32;
let format = 'base64';
let generateApiKeys = true;
let generateJwtSecrets = true;
let envOnly = false;

for (let i = 0; i < args.length; i++) {
  switch (args[i]) {
    case '--length':
      if (args[i + 1]) {
        length = parseInt(args[i + 1]);
        i++;
      }
      break;
    case '--format':
      if (args[i + 1]) {
        format = args[i + 1];
        i++;
      }
      break;
    case '--api-keys':
      generateApiKeys = true;
      generateJwtSecrets = false;
      break;
    case '--jwt':
      generateApiKeys = false;
      generateJwtSecrets = true;
      break;
    case '--env':
      envOnly = true;
      break;
    case '--help':
    case '-h':
      console.log(`
TelemetryFlow Viz - Secure Secret Generator

Usage:
  node scripts/generate-secrets.js [options]

Options:
  --length <number>   Length in bytes (default: 32)
  --format <format>   Output format: base64, hex, base64url (default: base64)
  --api-keys          Generate only TelemetryFlow API keys
  --jwt               Generate only JWT/Session secrets
  --env               Output in .env format only (no decorations)
  --help, -h          Show this help

Examples:
  node scripts/generate-secrets.js                   # Generate all secrets
  node scripts/generate-secrets.js --api-keys        # API keys only
  node scripts/generate-secrets.js --jwt --length 64 # JWT with 64 bytes
  node scripts/generate-secrets.js --env             # .env format output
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

// Secret generation functions
function generateSecret(bytes, encoding) {
  const buffer = crypto.randomBytes(bytes);
  if (encoding === 'base64url') {
    return buffer.toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
  }
  return buffer.toString(encoding);
}

function generateHexString(length) {
  return crypto.randomBytes(Math.ceil(length / 2)).toString('hex').slice(0, length);
}

function generateApiKeyId() {
  return `tfk_${generateHexString(32)}`;
}

function generateApiKeySecret() {
  return `tfs_${generateHexString(64)}`;
}

// Generate secrets
const secrets = {};

if (generateApiKeys) {
  secrets.TELEMETRYFLOW_API_KEY_ID = generateApiKeyId();
  secrets.TELEMETRYFLOW_API_KEY_SECRET = generateApiKeySecret();
}

if (generateJwtSecrets) {
  secrets.JWT_SECRET = generateSecret(length, format);
  secrets.JWT_REFRESH_SECRET = generateSecret(length, format);
  secrets.SESSION_SECRET = generateSecret(length, format);
  secrets.ENCRYPTION_KEY = generateHexString(64);
  secrets.MFA_ENCRYPTION_KEY = generateHexString(64);
  secrets.LLM_ENCRYPTION_KEY = generateHexString(64);
  secrets.ATLAS_ENCRYPTION_KEY = generateHexString(64);
  secrets.DB_MONITORING_ENCRYPTION_KEY = generateHexString(64);
  // Dedicated AES-256-GCM key for ITSM connector credentials (fail-fast at boot,
  // no JWT_SECRET/APP_SECRET fallback) + dedicated HMAC key for API-key hashing (H7).
  secrets.ITSM_ENCRYPTION_KEY = generateHexString(64);
  secrets.API_KEY_HASH_SECRET = generateHexString(64);
  // Cache/queue (Valkey — one shared password for the cache + queue instances)
  // and seed login passwords (Aa1@ prefix guarantees upper/lower/digit/special
  // complexity-policy compliance).
  secrets.VALKEY_PASSWORD = generateHexString(48);
  secrets.BULLMQ_VALKEY_PASSWORD = secrets.VALKEY_PASSWORD;
  secrets.ADMIN_PASSWORD = `Aa1@${generateHexString(32)}`;
  secrets.SUPER_ADMIN_PASSWORD = `Aa1@${generateHexString(32)}`;
  secrets.TELEMETRYFLOW_VIZ_PASSWORD = `Aa1@${generateHexString(32)}`;
}

// Output
if (envOnly) {
  // Simple .env format output
  if (generateApiKeys) {
    console.log('# TelemetryFlow API Keys');
    console.log(`TELEMETRYFLOW_API_KEY_ID=${secrets.TELEMETRYFLOW_API_KEY_ID}`);
    console.log(`TELEMETRYFLOW_API_KEY_SECRET=${secrets.TELEMETRYFLOW_API_KEY_SECRET}`);
  }
  if (generateJwtSecrets) {
    if (generateApiKeys) console.log('');
    console.log('# JWT & Session Secrets');
    console.log(`JWT_SECRET=${secrets.JWT_SECRET}`);
    console.log(`JWT_REFRESH_SECRET=${secrets.JWT_REFRESH_SECRET}`);
    console.log(`JWT_EXPIRATION=24h`);
    console.log(`JWT_REFRESH_EXPIRATION=168h`);
    console.log(`SESSION_SECRET=${secrets.SESSION_SECRET}`);
    console.log('');
    console.log('# Encryption Keys');
    console.log(`ENCRYPTION_KEY=${secrets.ENCRYPTION_KEY}`);
    console.log(`MFA_ENCRYPTION_KEY=${secrets.MFA_ENCRYPTION_KEY}`);
    console.log(`LLM_ENCRYPTION_KEY=${secrets.LLM_ENCRYPTION_KEY}`);
    console.log(`ATLAS_ENCRYPTION_KEY=${secrets.ATLAS_ENCRYPTION_KEY}`);
    console.log(`DB_MONITORING_ENCRYPTION_KEY=${secrets.DB_MONITORING_ENCRYPTION_KEY}`);
    console.log(`ITSM_ENCRYPTION_KEY=${secrets.ITSM_ENCRYPTION_KEY}`);
    console.log(`API_KEY_HASH_SECRET=${secrets.API_KEY_HASH_SECRET}`);
    console.log('');
    console.log('# Cache / Queue + Seed Login Passwords');
    console.log(`VALKEY_PASSWORD=${secrets.VALKEY_PASSWORD}`);
    console.log(`BULLMQ_VALKEY_PASSWORD=${secrets.BULLMQ_VALKEY_PASSWORD}`);
    console.log(`ADMIN_PASSWORD=${secrets.ADMIN_PASSWORD}`);
    console.log(`SUPER_ADMIN_PASSWORD=${secrets.SUPER_ADMIN_PASSWORD}`);
    console.log(`TELEMETRYFLOW_VIZ_PASSWORD=${secrets.TELEMETRYFLOW_VIZ_PASSWORD}`);
  }
} else {
  // Decorated output
  console.log('\n=============================================');
  console.log('  TelemetryFlow Viz - Secret Generator');
  console.log('=============================================\n');

  if (generateApiKeys) {
    console.log('TelemetryFlow API Keys:');
    console.log('-----------------------');
    console.log(`  API Key ID:     ${secrets.TELEMETRYFLOW_API_KEY_ID}`);
    console.log(`  API Key Secret: ${secrets.TELEMETRYFLOW_API_KEY_SECRET}`);
    console.log('');
  }

  if (generateJwtSecrets) {
    console.log(`JWT & Session Secrets (${length} bytes, ${format}):`);
    console.log('----------------------------------------------');
    console.log(`  JWT Secret:         ${secrets.JWT_SECRET}`);
    console.log(`  JWT Refresh Secret: ${secrets.JWT_REFRESH_SECRET}`);
    console.log(`  Session Secret:     ${secrets.SESSION_SECRET}`);
    console.log('');
    console.log('Encryption Keys (32 bytes, hex):');
    console.log('--------------------------------');
    console.log(`  Encryption Key:     ${secrets.ENCRYPTION_KEY}`);
    console.log(`  MFA Encryption Key: ${secrets.MFA_ENCRYPTION_KEY}`);
    console.log(`  LLM Encryption Key: ${secrets.LLM_ENCRYPTION_KEY}`);
    console.log(`  Atlas Encryption Key: ${secrets.ATLAS_ENCRYPTION_KEY}`);
    console.log(`  DB Monitoring Key:  ${secrets.DB_MONITORING_ENCRYPTION_KEY}`);
    console.log(`  ITSM Encryption Key: ${secrets.ITSM_ENCRYPTION_KEY}`);
    console.log(`  API Key HMAC Secret: ${secrets.API_KEY_HASH_SECRET}`);
    console.log('');
    console.log('Cache / Queue + Seed Login Passwords:');
    console.log('-------------------------------------');
    console.log(`  Valkey Password:    ${secrets.VALKEY_PASSWORD}`);
    console.log(`  BullMQ Valkey Pass: ${secrets.BULLMQ_VALKEY_PASSWORD}`);
    console.log(`  Admin Password:     ${secrets.ADMIN_PASSWORD}`);
    console.log(`  Super Admin Pass:   ${secrets.SUPER_ADMIN_PASSWORD}`);
    console.log(`  Viz Password:       ${secrets.TELEMETRYFLOW_VIZ_PASSWORD}`);
    console.log('');
  }

  console.log('.env Format:');
  console.log('------------');
  if (generateApiKeys) {
    console.log(`TELEMETRYFLOW_API_KEY_ID=${secrets.TELEMETRYFLOW_API_KEY_ID}`);
    console.log(`TELEMETRYFLOW_API_KEY_SECRET=${secrets.TELEMETRYFLOW_API_KEY_SECRET}`);
  }
  if (generateJwtSecrets) {
    console.log(`JWT_SECRET=${secrets.JWT_SECRET}`);
    console.log(`JWT_REFRESH_SECRET=${secrets.JWT_REFRESH_SECRET}`);
    console.log(`JWT_EXPIRATION=24h`);
    console.log(`JWT_REFRESH_EXPIRATION=168h`);
    console.log(`SESSION_SECRET=${secrets.SESSION_SECRET}`);
    console.log(`ENCRYPTION_KEY=${secrets.ENCRYPTION_KEY}`);
    console.log(`MFA_ENCRYPTION_KEY=${secrets.MFA_ENCRYPTION_KEY}`);
    console.log(`LLM_ENCRYPTION_KEY=${secrets.LLM_ENCRYPTION_KEY}`);
    console.log(`ATLAS_ENCRYPTION_KEY=${secrets.ATLAS_ENCRYPTION_KEY}`);
    console.log(`DB_MONITORING_ENCRYPTION_KEY=${secrets.DB_MONITORING_ENCRYPTION_KEY}`);
    console.log(`ITSM_ENCRYPTION_KEY=${secrets.ITSM_ENCRYPTION_KEY}`);
    console.log(`API_KEY_HASH_SECRET=${secrets.API_KEY_HASH_SECRET}`);
    console.log(`VALKEY_PASSWORD=${secrets.VALKEY_PASSWORD}`);
    console.log(`BULLMQ_VALKEY_PASSWORD=${secrets.BULLMQ_VALKEY_PASSWORD}`);
    console.log(`ADMIN_PASSWORD=${secrets.ADMIN_PASSWORD}`);
    console.log(`SUPER_ADMIN_PASSWORD=${secrets.SUPER_ADMIN_PASSWORD}`);
    console.log(`TELEMETRYFLOW_VIZ_PASSWORD=${secrets.TELEMETRYFLOW_VIZ_PASSWORD}`);
  }
  console.log('');

  console.log('Docker Example:');
  console.log('---------------');
  const dockerEnvs = [];
  if (generateApiKeys) {
    dockerEnvs.push(`  -e TELEMETRYFLOW_API_KEY_ID="${secrets.TELEMETRYFLOW_API_KEY_ID}"`);
    dockerEnvs.push(`  -e TELEMETRYFLOW_API_KEY_SECRET="${secrets.TELEMETRYFLOW_API_KEY_SECRET}"`);
  }
  if (generateJwtSecrets) {
    dockerEnvs.push(`  -e JWT_SECRET="${secrets.JWT_SECRET}"`);
    dockerEnvs.push(`  -e SESSION_SECRET="${secrets.SESSION_SECRET}"`);
    dockerEnvs.push(`  -e ENCRYPTION_KEY="${secrets.ENCRYPTION_KEY}"`);
    dockerEnvs.push(`  -e MFA_ENCRYPTION_KEY="${secrets.MFA_ENCRYPTION_KEY}"`);
    dockerEnvs.push(`  -e LLM_ENCRYPTION_KEY="${secrets.LLM_ENCRYPTION_KEY}"`);
    dockerEnvs.push(`  -e ATLAS_ENCRYPTION_KEY="${secrets.ATLAS_ENCRYPTION_KEY}"`);
    dockerEnvs.push(`  -e DB_MONITORING_ENCRYPTION_KEY="${secrets.DB_MONITORING_ENCRYPTION_KEY}"`);
    dockerEnvs.push(`  -e ITSM_ENCRYPTION_KEY="${secrets.ITSM_ENCRYPTION_KEY}"`);
    dockerEnvs.push(`  -e API_KEY_HASH_SECRET="${secrets.API_KEY_HASH_SECRET}"`);
    dockerEnvs.push(`  -e VALKEY_PASSWORD="${secrets.VALKEY_PASSWORD}"`);
    dockerEnvs.push(`  -e BULLMQ_VALKEY_PASSWORD="${secrets.BULLMQ_VALKEY_PASSWORD}"`);
    dockerEnvs.push(`  -e ADMIN_PASSWORD="${secrets.ADMIN_PASSWORD}"`);
    dockerEnvs.push(`  -e SUPER_ADMIN_PASSWORD="${secrets.SUPER_ADMIN_PASSWORD}"`);
    dockerEnvs.push(`  -e TELEMETRYFLOW_VIZ_PASSWORD="${secrets.TELEMETRYFLOW_VIZ_PASSWORD}"`);
  }
  console.log(`docker run -d \\\n${dockerEnvs.join(' \\\n')} \\`);
  console.log('  telemetryflow-viz:latest\n');

  console.log('Security Tips:');
  console.log('--------------');
  console.log('- Never commit secrets to git');
  console.log('- Use different secrets per environment');
  console.log('- Rotate secrets every 90 days');
  console.log('- Store in secrets manager (AWS Secrets Manager, HashiCorp Vault, etc.)');
  console.log('');
}

process.exit(0);
