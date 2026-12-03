#!/usr/bin/env node
/**
 * Reproducible Mealie upstream preparation & build script.
 *
 * 1. Ensures upstream/ matches mealie-recipes/mealie @ 7b04be6b885fa11994caed78a732eb3c9c9cff21 (v3.32.0)
 *    - Reuses existing ./upstream locally unless --clean is passed
 *    - Shallow-fetches exact pinned commit in CI / clean environments
 * 2. Applies patches/000*.patch in sorted order (idempotently)
 * 3. Builds Nuxt 4 static SPA frontend (NUXT_TELEMETRY_DISABLED=1 pnpm generate)
 * 4. Invokes scripts/bundle-mealie.mjs to produce self-contained Linux x86_64 vendor/mealie/
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, '..');
const UPSTREAM_DIR = path.join(PROJECT_ROOT, 'upstream');
const PATCHES_DIR = path.join(PROJECT_ROOT, 'patches');

const UPSTREAM_REPO = process.env.MEALIE_UPSTREAM_REPO || 'https://github.com/mealie-recipes/mealie.git';
const EXPECTED_COMMIT = '7b04be6b885fa11994caed78a732eb3c9c9cff21';
const UPSTREAM_BRANCH = 'mealie-next';

const CLEAN = process.argv.includes('--clean');
const SKIP_FRONTEND = process.argv.includes('--skip-frontend');
const SKIP_IF_BUNDLED = process.argv.includes('--skip-if-bundled');

function run(cmd, args, cwd, extraEnv = {}) {
  console.log(`$ (${path.relative(PROJECT_ROOT, cwd) || '.'}) ${cmd} ${args.join(' ')}`);
  execFileSync(cmd, args, {
    cwd,
    stdio: 'inherit',
    env: {
      ...process.env,
      ...extraEnv,
    },
  });
}

function capture(cmd, args, cwd) {
  return execFileSync(cmd, args, { cwd, encoding: 'utf8' }).trim();
}

function canApplyForward(patchPath) {
  const patchContent = fs.readFileSync(patchPath);
  try {
    execFileSync('patch', ['-d', UPSTREAM_DIR, '-p1', '--batch', '--forward', '--dry-run'], {
      input: patchContent,
      stdio: ['pipe', 'ignore', 'ignore'],
    });
    return true;
  } catch {
    return false;
  }
}

function isPatchAlreadyApplied(patchPath) {
  const patchContent = fs.readFileSync(patchPath);
  try {
    execFileSync('patch', ['-d', UPSTREAM_DIR, '-p1', '--force', '--reverse', '--dry-run'], {
      input: patchContent,
      stdio: ['pipe', 'ignore', 'ignore'],
    });
    return true;
  } catch {
    return false;
  }
}

function applyPatches(freshClone = false) {
  if (!fs.existsSync(PATCHES_DIR)) return;
  const patchFiles = fs
    .readdirSync(PATCHES_DIR)
    .filter((f) => /^\d{4}-.*\.patch$/.test(f))
    .sort();

  for (const patchFile of patchFiles) {
    const fullPath = path.join(PATCHES_DIR, patchFile);
    if (!freshClone && !canApplyForward(fullPath) && isPatchAlreadyApplied(fullPath)) {
      console.log(`=== Patch already applied: ${patchFile} ===`);
      continue;
    }
    console.log(`=== Applying ${patchFile} ===`);
    const patchContent = fs.readFileSync(fullPath);
    execFileSync('patch', ['-d', UPSTREAM_DIR, '-p1', '--batch', '--forward'], {
      input: patchContent,
      stdio: ['pipe', 'inherit', 'inherit'],
    });
  }

  // Post-patch assertions (guards against silent patch skips across GNU/BSD patch)
  const nuxtConfig = fs.readFileSync(path.join(UPSTREAM_DIR, 'frontend', 'nuxt.config.ts'), 'utf8');
  if (nuxtConfig.includes('@vite-pwa/nuxt')) {
    throw new Error('Post-patch check failed: @vite-pwa/nuxt is still present in upstream/frontend/nuxt.config.ts');
  }
  const securityPy = fs.readFileSync(path.join(UPSTREAM_DIR, 'mealie', 'core', 'security', 'security.py'), 'utf8');
  if (/^from mealie\.core\.security\.providers\.ldap_provider import LDAPProvider/m.test(securityPy)) {
    throw new Error('Post-patch check failed: top-level LDAPProvider import still present in security.py');
  }
}

function prepareCleanUpstream() {
  if (!CLEAN && fs.existsSync(path.join(UPSTREAM_DIR, 'pyproject.toml')) && fs.existsSync(path.join(UPSTREAM_DIR, 'mealie'))) {
    console.log('=== upstream/ already present, reusing existing directory (pass --clean to re-clone) ===');
    applyPatches(false);
    return;
  }

  console.log(`=== Fetching ${UPSTREAM_REPO} @ ${EXPECTED_COMMIT} ===`);
  fs.rmSync(UPSTREAM_DIR, { recursive: true, force: true });
  fs.mkdirSync(UPSTREAM_DIR, { recursive: true });

  run('git', ['init', '-q'], UPSTREAM_DIR);
  run('git', ['remote', 'add', 'origin', UPSTREAM_REPO], UPSTREAM_DIR);

  try {
    run('git', ['fetch', '--depth', '1', 'origin', EXPECTED_COMMIT], UPSTREAM_DIR);
    run('git', ['checkout', '-q', '--detach', 'FETCH_HEAD'], UPSTREAM_DIR);
  } catch {
    console.log(`Direct SHA fetch failed; falling back to branch ${UPSTREAM_BRANCH}...`);
    run('git', ['fetch', '--depth', '50', 'origin', UPSTREAM_BRANCH], UPSTREAM_DIR);
    run('git', ['checkout', '-q', '--detach', EXPECTED_COMMIT], UPSTREAM_DIR);
  }

  const actualCommit = capture('git', ['rev-parse', 'HEAD'], UPSTREAM_DIR);
  console.log(`Checked out upstream commit: ${actualCommit}`);
  if (actualCommit !== EXPECTED_COMMIT) {
    throw new Error(`Expected Mealie commit ${EXPECTED_COMMIT}, got ${actualCommit}`);
  }

  console.log('=== Stripping upstream/.git ===');
  fs.rmSync(path.join(UPSTREAM_DIR, '.git'), { recursive: true, force: true });

  applyPatches(true);
}

function buildFrontend() {
  const frontendDir = path.join(UPSTREAM_DIR, 'frontend');
  const distIndex = path.join(frontendDir, '.output', 'public', 'index.html');

  if (SKIP_FRONTEND && fs.existsSync(distIndex)) {
    console.log('=== Skipping Nuxt frontend build (--skip-frontend and dist already exists) ===');
    return;
  }

  const env = {
    CI: 'true',
    NUXT_TELEMETRY_DISABLED: '1',
    COREPACK_ENABLE_DOWNLOAD_PROMPT: '0',
    npm_config_manage_package_manager_versions: 'false',
  };

  console.log('\n=== Installing Mealie Nuxt 4 frontend dependencies ===');
  run('pnpm', ['install', '--frozen-lockfile'], frontendDir, env);

  console.log('\n=== Generating Mealie static SPA frontend (pnpm generate) ===');
  run('pnpm', ['generate'], frontendDir, env);

  if (!fs.existsSync(distIndex)) {
    throw new Error(`Nuxt build did not generate expected output: ${distIndex}`);
  }
}

function main() {
  const bundledPython = path.join(PROJECT_ROOT, 'vendor/mealie/python/bin/python3.14');
  const bundledFrontend = path.join(PROJECT_ROOT, 'vendor/mealie/frontend/index.html');
  if (SKIP_IF_BUNDLED && !CLEAN && fs.existsSync(bundledPython) && fs.existsSync(bundledFrontend)) {
    console.log('vendor/mealie/ already exists (--skip-if-bundled); nothing to do.');
    return;
  }

  prepareCleanUpstream();
  buildFrontend();

  console.log('\n=== Bundling self-contained Linux x86_64 vendor/mealie/ ===');
  run('node', [path.join(SCRIPT_DIR, 'bundle-mealie.mjs')], PROJECT_ROOT);
}

main();
