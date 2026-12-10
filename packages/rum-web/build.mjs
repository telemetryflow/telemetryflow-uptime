// Zero-install build for @telemetryflow/rum-web.
//
// Bundles (esbuild): ESM + CJS + minified IIFE for the <script> snippet, plus the
// optional Vue integration entry. Types (tsc): .d.ts declarations.
//
// esbuild and typescript are resolved from the monorepo (root node_modules / pnpm
// store) so the package builds without its own `pnpm install`.
import { createRequire } from 'node:module';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

/** Resolve a package's main entry file from this pkg, the root, or the pnpm store. */
function resolveFrom(pkg) {
  const roots = [here, resolve(here, '../..'), resolve(here, '../../..')];
  for (const root of roots) {
    try {
      return createRequire(resolve(root, 'noop.js')).resolve(pkg);
    } catch {
      /* try next */
    }
  }
  // pnpm store fallback: node_modules/.pnpm/<pkg>@<ver>/node_modules/<pkg>
  const storeRoot = resolve(here, '../../node_modules/.pnpm');
  if (existsSync(storeRoot)) {
    const match = readdirSync(storeRoot)
      .filter((d) => d.startsWith(`${pkg}@`))
      .sort()
      .pop();
    if (match) {
      const pkgDir = resolve(storeRoot, match, 'node_modules', pkg);
      const meta = JSON.parse(readFileSync(resolve(pkgDir, 'package.json'), 'utf8'));
      return resolve(pkgDir, meta.main || 'index.js');
    }
  }
  throw new Error(`Cannot resolve ${pkg}`);
}

async function buildTypes() {
  const tscBin = resolveFrom('typescript').replace(/lib\/typescript\.js$/, 'bin/tsc');
  const res = spawnSync(process.execPath, [tscBin, '--emitDeclarationOnly', '-p', 'tsconfig.json'], {
    cwd: here,
    stdio: 'inherit',
  });
  process.exit(res.status ?? 0);
}

async function buildJs() {
  const esbuildPath = resolveFrom('esbuild');
  const esbuild = await import(pathToFileURL(esbuildPath).href);
  const shared = {
    bundle: true,
    platform: 'browser',
    target: ['es2018'],
    sourcemap: true,
    logLevel: 'info',
    absWorkingDir: here,
  };

  await Promise.all([
    // Core entry — ESM
    esbuild.build({ ...shared, entryPoints: ['src/index.ts'], format: 'esm', outfile: 'dist/index.js' }),
    // Core entry — CJS
    esbuild.build({ ...shared, entryPoints: ['src/index.ts'], format: 'cjs', outfile: 'dist/index.cjs' }),
    // Vue integration — ESM (vue kept external; consumers supply it)
    esbuild.build({
      ...shared,
      entryPoints: ['src/vue.ts'],
      format: 'esm',
      outfile: 'dist/vue.js',
      external: ['vue', 'vue-router'],
    }),
    // Vue integration — CJS
    esbuild.build({
      ...shared,
      entryPoints: ['src/vue.ts'],
      format: 'cjs',
      outfile: 'dist/vue.cjs',
      external: ['vue', 'vue-router'],
    }),
    // Snippet bundle — minified IIFE with global `TfoRum` + auto-init from data-* attrs
    esbuild.build({
      ...shared,
      entryPoints: ['src/iife.ts'],
      format: 'iife',
      globalName: 'TfoRum',
      minify: true,
      sourcemap: false,
      outfile: 'dist/tfo-rum.iife.js',
    }),
  ]);
}

if (process.argv.includes('--types')) {
  await buildTypes();
} else {
  await buildJs();
}
