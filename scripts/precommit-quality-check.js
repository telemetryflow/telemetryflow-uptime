#!/usr/bin/env node

/**
 * Pre-commit quality gate (STAGED files only).
 *
 * Fast + fail-closed: any violation exits non-zero and blocks the commit.
 *
 * Usage:
 *   node scripts/precommit-quality-check.js [file ...]
 *   - When invoked by lint-staged, staged filenames are passed as argv.
 *   - When invoked with no args, it derives the staged set from git itself.
 *
 * Emergency bypass (discouraged): `git commit --no-verify`.
 */

'use strict';

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Hardcoded DB names that must come from env vars, never string literals.
// (TFO = telemetryflow_db.)
const DB_NAME_PATTERN =
  /['"`](telemetryflow_db|telemetryflow_analytics)['"`]/;

// Tokens that indicate a DB-name literal is actually an env-driven default
// (e.g. `process.env.CLICKHOUSE_DB || "telemetryflow_db"` or a multi-line
// `configService.get<string>("CLICKHOUSE_DB", "telemetryflow_db")`).
const ENV_SOURCE_TOKENS = [
  'process.env',
  'configservice',
  'config.get',
  'getorthrow',
  '.get<',
  '||',
  '??',
  'clickhouse_db',
  'postgres_db',
  'database_url',
  '${database}',
  'process.env.',
];

const CONSOLE_LOG_PATTERN = /\bconsole\s*\.\s*log\s*\(/;

// Files that are allowed to use console.log / are not production source.
function isExempt(file) {
  const f = file.replace(/\\/g, '/');
  return (
    /\.spec\.[jt]sx?$/.test(f) ||
    /\.test\.[jt]sx?$/.test(f) ||
    /\.e2e\.[jt]s$/.test(f) ||
    /(^|\/)__tests__\//.test(f) ||
    /(^|\/)__mocks__\//.test(f) ||
    /(^|\/)e2e\//.test(f) ||
    /(^|\/)scripts\//.test(f) ||
    // CLI entry points (DB seed/migration runners) — console output IS their UX,
    // like scripts/. Not request-path production code.
    /(^|\/)(seed-runner|migration-runner)\.[jt]s$/.test(f) ||
    /\.d\.ts$/.test(f)
  );
}

// Only gate real production source trees.
function isProductionSource(file) {
  const f = file.replace(/\\/g, '/');
  const inTree = f.startsWith('backend/src/') || f.startsWith('frontend/src/');
  if (!inTree) return false;
  return /\.(ts|vue|js|mjs|cjs)$/.test(f);
}

function getStagedFiles() {
  const out = execSync('git diff --cached --name-only --diff-filter=ACM', {
    encoding: 'utf8',
  });
  return out.split('\n').map((s) => s.trim()).filter(Boolean);
}

function lineHasEnvSource(lines, index) {
  // Check the offending line plus the two lines above it (handles multi-line
  // `configService.get("KEY",\n  "db_name")` env-default patterns).
  for (let i = Math.max(0, index - 2); i <= index; i++) {
    const lower = (lines[i] || '').toLowerCase();
    if (ENV_SOURCE_TOKENS.some((tok) => lower.includes(tok))) {
      return true;
    }
  }
  return false;
}

function stripped(line) {
  const t = line.trim();
  return t.startsWith('//') || t.startsWith('*') || t.startsWith('/*');
}

function main() {
  const argFiles = process.argv.slice(2);
  // lint-staged passes ABSOLUTE paths; git diff yields repo-relative paths.
  // Normalize to repo-relative for tree/exempt matching, keep the resolved
  // path for reading.
  const toRel = (f) =>
    path.relative(process.cwd(), path.resolve(f)).replace(/\\/g, '/');
  const candidates = (argFiles.length ? argFiles : getStagedFiles())
    .map((f) => ({ rel: toRel(f), abs: path.resolve(f) }))
    .filter(({ rel }) => isProductionSource(rel))
    .filter(({ rel }) => !isExempt(rel))
    .filter(({ abs }) => fs.existsSync(abs));

  const violations = [];

  for (const { rel: file, abs } of candidates) {
    let content;
    try {
      content = fs.readFileSync(abs, 'utf8');
    } catch {
      continue;
    }
    const lines = content.split('\n');

    lines.forEach((line, i) => {
      if (stripped(line)) return;

      if (CONSOLE_LOG_PATTERN.test(line)) {
        violations.push({
          file,
          line: i + 1,
          type: 'console.log',
          detail: line.trim().slice(0, 120),
        });
      }

      if (DB_NAME_PATTERN.test(line) && !lineHasEnvSource(lines, i)) {
        violations.push({
          file,
          line: i + 1,
          type: 'hardcoded-db-name',
          detail: line.trim().slice(0, 120),
        });
      }
    });
  }

  if (violations.length === 0) {
    process.exit(0);
  }

  console.error('\n❌ Pre-commit quality gate FAILED (blocking commit)\n');
  for (const v of violations) {
    const rel = path.relative(process.cwd(), v.file) || v.file;
    console.error(`  [${v.type}] ${rel}:${v.line}`);
    console.error(`      ${v.detail}`);
    if (v.type === 'console.log') {
      console.error('      → Remove console.log; use the winston logger in production code.');
    } else {
      console.error('      → Move the database name to an env var (e.g. process.env.CLICKHOUSE_DB).');
    }
  }
  console.error(
    `\n${violations.length} violation(s). Fix them, or bypass in an emergency with: git commit --no-verify\n`,
  );
  process.exit(1);
}

main();
