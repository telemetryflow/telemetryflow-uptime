#!/usr/bin/env node

/**
 * Quality Enforcement CLI Tool
 *
 * This script provides command-line access to the quality enforcement tools
 * for detecting circular dependencies, scanning hardcoded values, and setting up
 * automated quality checks.
 *
 * Usage:
 *   node scripts/quality-enforcement.js --action validate --project-path .
 *   node scripts/quality-enforcement.js --action generate-hooks --project-path .
 *   node scripts/quality-enforcement.js --action generate-pipeline --project-path .
 *   node scripts/quality-enforcement.js --action scan-hardcoded --project-path . --output json
 *   node scripts/quality-enforcement.js --action detect-circular --project-path . --fix
 */

const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

// Parse command line arguments
const args = process.argv.slice(2);
const options = {};

for (let i = 0; i < args.length; i += 2) {
  const key = args[i].replace(/^--/, '');
  const value = args[i + 1];
  options[key] = value;
}

// Validate required options
if (!options.action) {
  console.error('❌ Error: --action is required');
  console.log('Available actions: validate, generate-hooks, generate-pipeline, scan-hardcoded, detect-circular');
  process.exit(1);
}

if (!options['project-path']) {
  options['project-path'] = process.cwd();
}

const projectPath = path.resolve(options['project-path']);

// Validate project path
if (!fs.existsSync(projectPath)) {
  console.error(`❌ Error: Project path does not exist: ${projectPath}`);
  process.exit(1);
}

console.log(`🛡️ Quality Enforcement Tool`);
console.log(`Action: ${options.action}`);
console.log(`Project: ${projectPath}`);
console.log('');

try {
  switch (options.action) {
    case 'validate':
      validateQuality(projectPath, options.output || 'console');
      break;

    case 'generate-hooks':
      generatePreCommitHooks(projectPath);
      break;

    case 'generate-pipeline':
      generateCICDPipeline(projectPath);
      break;

    case 'scan-hardcoded':
      scanHardcodedValues(projectPath, options.output || 'console');
      break;

    case 'detect-circular':
      detectCircularDependencies(projectPath, options.output || 'console', options.fix === 'true');
      break;

    default:
      console.error(`❌ Unknown action: ${options.action}`);
      console.log('Available actions: validate, generate-hooks, generate-pipeline, scan-hardcoded, detect-circular');
      process.exit(1);
  }
} catch (error) {
  console.error('❌ Quality enforcement failed:', error.message);
  process.exit(1);
}

function validateQuality(projectPath, outputFormat) {
  console.log('🔍 Running comprehensive quality validation...');

  // Check for circular dependencies using madge
  try {
    console.log('  • Checking for circular dependencies...');
    execSync('npx madge --circular --extensions ts src/', {
      cwd: projectPath,
      stdio: outputFormat === 'console' ? 'inherit' : 'pipe'
    });
    console.log('    ✅ No circular dependencies found');
  } catch (error) {
    console.log('    ❌ Circular dependencies detected');
    if (outputFormat === 'console') {
      console.log('    Run with --action detect-circular for details');
    }
  }

  // Check for hardcoded values
  console.log('  • Scanning for hardcoded values...');
  const hardcodedCount = scanForHardcodedValues(projectPath);
  if (hardcodedCount === 0) {
    console.log('    ✅ No hardcoded values found');
  } else {
    console.log(`    ⚠️  Found ${hardcodedCount} potential hardcoded values`);
  }

  // Check for pre-commit hooks
  console.log('  • Checking for pre-commit hooks...');
  const hookExists = fs.existsSync(path.join(projectPath, '.git', 'hooks', 'pre-commit'));
  if (hookExists) {
    console.log('    ✅ Pre-commit hook exists');
  } else {
    console.log('    ❌ Pre-commit hook missing');
    console.log('    Run with --action generate-hooks to create');
  }

  // Check for CI/CD configuration
  console.log('  • Checking for CI/CD configuration...');
  const cicdExists = fs.existsSync(path.join(projectPath, '.github', 'workflows')) ||
                    fs.existsSync(path.join(projectPath, '.gitlab-ci.yml'));
  if (cicdExists) {
    console.log('    ✅ CI/CD configuration exists');
  } else {
    console.log('    ❌ CI/CD configuration missing');
    console.log('    Run with --action generate-pipeline to create');
  }

  console.log('\n📊 Quality validation complete!');
}

function generatePreCommitHooks(projectPath) {
  console.log('🔧 Generating pre-commit hooks...');

  const hookPath = path.join(projectPath, '.git', 'hooks', 'pre-commit');
  const hookContent = `#!/bin/bash
# Pre-commit hook for TelemetryFlow Platform quality validation

echo "🔍 Running pre-commit quality checks..."

# Check for staged TypeScript files
STAGED_TS_FILES=$(git diff --cached --name-only --diff-filter=ACM | grep '\\.ts$' | grep -v '\\.spec\\.ts$')

if [ -z "$STAGED_TS_FILES" ]; then
  echo "✅ No TypeScript files to check"
  exit 0
fi

echo "📁 Checking staged files: $STAGED_TS_FILES"

# Run linting on staged files
echo "🔍 Running ESLint..."
pnpm lint --fix $STAGED_TS_FILES
LINT_EXIT_CODE=$?

if [ $LINT_EXIT_CODE -ne 0 ]; then
  echo "❌ ESLint failed. Please fix the issues before committing."
  exit 1
fi

# Run type checking
echo "🔍 Running TypeScript compiler..."
pnpm tsc --noEmit
TSC_EXIT_CODE=$?

if [ $TSC_EXIT_CODE -ne 0 ]; then
  echo "❌ TypeScript compilation failed. Please fix the issues before committing."
  exit 1
fi

# Run tests for affected modules
echo "🧪 Running tests..."
pnpm test --passWithNoTests
TEST_EXIT_CODE=$?

if [ $TEST_EXIT_CODE -ne 0 ]; then
  echo "❌ Tests failed. Please fix the issues before committing."
  exit 1
fi

echo "✅ All pre-commit checks passed!"
exit 0
`;

  // Ensure .git/hooks directory exists
  const hooksDir = path.dirname(hookPath);
  if (!fs.existsSync(hooksDir)) {
    fs.mkdirSync(hooksDir, { recursive: true });
  }

  fs.writeFileSync(hookPath, hookContent, { mode: 0o755 });
  console.log(`✅ Pre-commit hook created at: ${hookPath}`);
  console.log('   The hook will run automatically on git commit');
}

function generateCICDPipeline(projectPath) {
  console.log('🔧 Generating CI/CD pipeline...');

  const workflowsDir = path.join(projectPath, '.github', 'workflows');
  const pipelinePath = path.join(workflowsDir, 'quality-gates.yml');

  const pipelineContent = `name: Quality Gates

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main, develop ]

env:
  NODE_VERSION: '20.x'
  PNPM_VERSION: '8'

jobs:
  quality-gates:
    runs-on: ubuntu-latest

    steps:
    - name: Checkout code
      uses: actions/checkout@v4
      with:
        fetch-depth: 0

    - name: Setup Node.js
      uses: actions/setup-node@v4
      with:
        node-version: \${{ env.NODE_VERSION }}
        cache: 'pnpm'

    - name: Install pnpm
      uses: pnpm/action-setup@v2
      with:
        version: \${{ env.PNPM_VERSION }}

    - name: Install dependencies
      run: pnpm install --frozen-lockfile

    - name: Run linting
      run: pnpm lint

    - name: Run type checking
      run: pnpm tsc --noEmit

    - name: Check for circular dependencies
      run: |
        npx madge --circular --extensions ts src/
        if [ \$? -ne 0 ]; then
          echo "❌ Circular dependencies detected"
          exit 1
        fi

    - name: Run tests with coverage
      run: pnpm test:cov

    - name: Run build
      run: pnpm build

    - name: Security audit
      run: pnpm audit --audit-level moderate
`;

  // Ensure .github/workflows directory exists
  if (!fs.existsSync(workflowsDir)) {
    fs.mkdirSync(workflowsDir, { recursive: true });
  }

  fs.writeFileSync(pipelinePath, pipelineContent);
  console.log(`✅ CI/CD pipeline created at: ${pipelinePath}`);
  console.log('   The pipeline will run automatically on push/PR to main/develop branches');
}

function scanHardcodedValues(projectPath, outputFormat) {
  console.log('🔒 Scanning for hardcoded values...');

  const hardcodedValues = scanForHardcodedValues(projectPath, true);

  if (outputFormat === 'json') {
    console.log(JSON.stringify({ hardcodedValues }, null, 2));
    return;
  }

  if (hardcodedValues.length === 0) {
    console.log('✅ No hardcoded values detected!');
  } else {
    console.log(`Found ${hardcodedValues.length} potential hardcoded values:\n`);

    const grouped = hardcodedValues.reduce((acc, value) => {
      if (!acc[value.type]) acc[value.type] = [];
      acc[value.type].push(value);
      return acc;
    }, {});

    Object.entries(grouped).forEach(([type, values]) => {
      console.log(`${type.toUpperCase()} Values (${values.length}):`);
      values.forEach(value => {
        console.log(`  • ${value.file}:${value.line} - ${value.value}`);
      });
      console.log('');
    });

    console.log('💡 Recommendations:');
    console.log('  • Move hardcoded values to environment variables');
    console.log('  • Use configuration files for application settings');
    console.log('  • Consider using a configuration management system');
  }
}

function detectCircularDependencies(projectPath, outputFormat, autoFix) {
  console.log('🔄 Detecting circular dependencies...');

  try {
    execSync('npx madge --circular --extensions ts src/', {
      cwd: projectPath,
      stdio: 'pipe'
    });
    console.log('✅ No circular dependencies detected!');
  } catch (error) {
    console.log('❌ Circular dependencies detected:');
    console.log(error.stdout.toString());

    if (autoFix) {
      console.log('\n🔧 Auto-fix suggestions:');
      console.log('  • Extract shared interfaces to a separate module');
      console.log('  • Use dependency inversion principle');
      console.log('  • Consider using a mediator pattern');
    }
  }
}

function scanForHardcodedValues(projectPath, detailed = false) {
  const hardcodedValues = [];

  function scanFile(filePath) {
    if (!filePath.endsWith('.ts') || filePath.includes('.spec.ts')) {
      return;
    }

    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const lines = content.split('\n');
      const relativePath = path.relative(projectPath, filePath);

      lines.forEach((line, index) => {
        const trimmedLine = line.trim();

        // Skip comments, imports, exports, and test files
        if (trimmedLine.startsWith('//') ||
            trimmedLine.startsWith('*') ||
            trimmedLine.startsWith('import') ||
            trimmedLine.startsWith('export') ||
            trimmedLine.includes('test') ||
            trimmedLine.includes('spec')) {
          return;
        }

        // Detect hardcoded URLs (excluding localhost and examples)
        const urlRegex = /(https?:\/\/(?!localhost|127\.0\.0\.1|example\.com)[^\s'"]+)/g;
        let match;
        while ((match = urlRegex.exec(line)) !== null) {
          hardcodedValues.push({
            file: relativePath,
            line: index + 1,
            value: match[1],
            type: 'url'
          });
        }

        // Detect hardcoded database names
        const dbRegex = /['"](?:postgres|mysql|mongodb|redis|sqlite)['"]/gi;
        while ((match = dbRegex.exec(line)) !== null) {
          if (!line.includes('process.env') && !line.includes('config')) {
            hardcodedValues.push({
              file: relativePath,
              line: index + 1,
              value: match[0],
              type: 'database'
            });
          }
        }

        // Detect hardcoded ports
        const portRegex = /(?:port|PORT)[\s]*[:=][\s]*(\d{4,5})\b/g;
        while ((match = portRegex.exec(line)) !== null) {
          const port = parseInt(match[1]);
          if (port > 1000 && port < 65536 &&
              !line.includes('process.env') &&
              port !== 3000 && port !== 8080) {
            hardcodedValues.push({
              file: relativePath,
              line: index + 1,
              value: match[1],
              type: 'port'
            });
          }
        }
      });
    } catch (error) {
      // Skip files that can't be read
    }
  }

  function scanDirectory(dirPath) {
    try {
      const entries = fs.readdirSync(dirPath, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);

        if (entry.isDirectory() && !entry.name.includes('node_modules')) {
          scanDirectory(fullPath);
        } else if (entry.isFile()) {
          scanFile(fullPath);
        }
      }
    } catch (error) {
      // Skip directories that can't be read
    }
  }

  const srcPath = path.join(projectPath, 'src');
  if (fs.existsSync(srcPath)) {
    scanDirectory(srcPath);
  }

  return detailed ? hardcodedValues : hardcodedValues.length;
}