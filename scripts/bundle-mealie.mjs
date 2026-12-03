#!/usr/bin/env node
/**
 * Bundles a self-contained Linux x86_64 Mealie runtime into vendor/mealie/:
 *   vendor/mealie/
 *     python/         - Standalone CPython 3.14.10 (x86_64-unknown-linux-gnu), pruned, 0 symlinks
 *     site-packages/  - Locked Linux x86_64 wheels (excluding python-ldap & psycopg2), pruned
 *     app/mealie/     - Patched Mealie 3.32.0 Python package + alembic/seed resources
 *     nltk_data/      - averaged_perceptron_tagger_eng (~6 MB) for offline ingredient parsing
 *     frontend/       - Nuxt 4 static SPA dist (0 Service Workers, 0 manifest.webmanifest)
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, '..');
const UPSTREAM_DIR = path.join(PROJECT_ROOT, 'upstream');
const VENDOR_DIR = path.join(PROJECT_ROOT, 'vendor', 'mealie');

const TARGET_PYTHON_SPEC = 'cpython-3.14.10-linux-x86_64-gnu';
const TARGET_PYTHON_VERSION = '3.14';
const TARGET_PYTHON_PLATFORM = 'x86_64-unknown-linux-gnu';

const NLTK_TAGGER_URL =
  'https://raw.githubusercontent.com/nltk/nltk_data/gh-pages/packages/taggers/averaged_perceptron_tagger_eng.zip';

const EXCLUDED_PKG_PREFIXES = ['python-ldap==', 'psycopg2==', 'psycopg2-binary=='];

function findUvBinary() {
  const home = os.homedir();
  const candidates = [
    process.env.UV_BIN,
    path.join(home, '.local', 'bin', 'uv'),
    path.join(home, '.cargo', 'bin', 'uv'),
    'uv',
  ].filter(Boolean);

  for (const bin of candidates) {
    if (bin === 'uv') {
      try {
        execFileSync('uv', ['--version'], { stdio: 'ignore' });
        return 'uv';
      } catch {
        continue;
      }
    }
    if (fs.existsSync(bin)) return bin;
  }
  throw new Error('uv binary not found. Install uv (https://astral.sh/uv) and ensure it is in PATH or ~/.local/bin/uv.');
}

const UV = findUvBinary();

function run(cmd, args, cwd = PROJECT_ROOT, extraEnv = {}) {
  console.log(`$ ${cmd} ${args.join(' ')}`);
  execFileSync(cmd, args, {
    cwd,
    stdio: 'inherit',
    env: { ...process.env, ...extraEnv },
  });
}

function capture(cmd, args, cwd = PROJECT_ROOT) {
  return execFileSync(cmd, args, { cwd, encoding: 'utf8' }).trim();
}

function copyDereferenced(src, dst, filterFn = null) {
  const stat = fs.statSync(src); // follows symlinks
  if (filterFn && !filterFn(src, stat)) return;

  if (stat.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyDereferenced(path.join(src, entry), path.join(dst, entry), filterFn);
    }
  } else if (stat.isFile()) {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
    fs.chmodSync(dst, stat.mode & 0o777);
  }
}

function removeMatching(dir, predicate) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    const lstat = fs.lstatSync(full);
    if (predicate(full, entry, lstat)) {
      fs.rmSync(full, { recursive: true, force: true });
      continue;
    }
    if (lstat.isDirectory()) {
      removeMatching(full, predicate);
    }
  }
}

function dirSizeBytes(dir) {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    const st = fs.lstatSync(full);
    if (st.isDirectory()) total += dirSizeBytes(full);
    else total += st.size;
  }
  return total;
}

function formatMB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function bundleStandalonePython() {
  console.log(`\n=== [1/5] Bundling standalone Linux x86_64 CPython (${TARGET_PYTHON_SPEC}) ===`);
  run(UV, ['python', 'install', TARGET_PYTHON_SPEC]);

  const uvPythonDir = capture(UV, ['python', 'dir']);
  let srcPyDir = path.join(uvPythonDir, TARGET_PYTHON_SPEC);
  if (!fs.existsSync(srcPyDir)) {
    const match = fs
      .readdirSync(uvPythonDir)
      .find((d) => d.startsWith('cpython-3.14') && d.endsWith('-linux-x86_64-gnu') && !fs.lstatSync(path.join(uvPythonDir, d)).isSymbolicLink());
    if (!match) {
      throw new Error(`Could not locate installed ${TARGET_PYTHON_SPEC} inside ${uvPythonDir}`);
    }
    srcPyDir = path.join(uvPythonDir, match);
  }
  console.log(`Source Linux CPython directory: ${srcPyDir}`);

  const dstPyDir = path.join(VENDOR_DIR, 'python');
  const dstBinDir = path.join(dstPyDir, 'bin');
  const dstLibDir = path.join(dstPyDir, 'lib');
  fs.mkdirSync(dstBinDir, { recursive: true });
  fs.mkdirSync(dstLibDir, { recursive: true });

  // Copy real ELF python3.14 binary (no symlinks)
  const srcBin = path.join(srcPyDir, 'bin', 'python3.14');
  const dstBin = path.join(dstBinDir, 'python3.14');
  fs.copyFileSync(srcBin, dstBin);
  fs.chmodSync(dstBin, 0o755);

  // Add a tiny symlink-free POSIX wrapper for python3 convenience
  const wrapper = '#!/bin/sh\nexec "$(dirname "$0")/python3.14" "$@"\n';
  fs.writeFileSync(path.join(dstBinDir, 'python3'), wrapper, { mode: 0o755 });

  // Copy runtime shared libraries (SONAME files only; no redundant compile-time .so symlinks)
  for (const libName of ['libpython3.14.so.1.0', 'libpython3.so']) {
    const srcLib = path.join(srcPyDir, 'lib', libName);
    if (fs.existsSync(srcLib)) {
      const dstLib = path.join(dstLibDir, libName);
      fs.copyFileSync(srcLib, dstLib);
      fs.chmodSync(dstLib, 0o755);
    }
  }

  // Copy stdlib lib/python3.14 excluding heavy non-runtime modules
  const prunedStdlibTop = new Set([
    'test',
    'idlelib',
    'tkinter',
    'turtledemo',
    'ensurepip',
    'lib2to3',
    'pydoc_data',
    'site-packages',
    'config-3.14-x86_64-linux-gnu',
    '__pycache__',
  ]);

  const srcStdlib = path.join(srcPyDir, 'lib', 'python3.14');
  const dstStdlib = path.join(dstLibDir, 'python3.14');
  fs.mkdirSync(dstStdlib, { recursive: true });

  for (const entry of fs.readdirSync(srcStdlib)) {
    if (prunedStdlibTop.has(entry) || entry.startsWith('config-3.14')) continue;
    copyDereferenced(path.join(srcStdlib, entry), path.join(dstStdlib, entry), (_p, _st) => true);
  }

  // Strip bytecode caches & static archives
  removeMatching(
    dstPyDir,
    (_full, name) => name === '__pycache__' || name.endsWith('.pyc') || name.endsWith('.pyo') || name.endsWith('.a')
  );

  // Verify ELF magic header
  const magic = fs.readFileSync(dstBin).subarray(0, 4);
  if (magic[0] !== 0x7f || magic[1] !== 0x45 || magic[2] !== 0x4c || magic[3] !== 0x46) {
    throw new Error(`Bundled python3.14 is not a valid ELF binary: ${dstBin}`);
  }
  console.log(`Bundled python/: ${formatMB(dirSizeBytes(dstPyDir))}`);
}

function bundleSitePackages() {
  console.log('\n=== [2/5] Installing locked Linux x86_64 site-packages (excluding python-ldap & psycopg2) ===');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mealie-bundle-reqs-'));
  const rawReqFile = path.join(tmpDir, 'locked.txt');
  const filteredReqFile = path.join(tmpDir, 'locked-linux-noldap.txt');

  try {
    run(
      UV,
      ['export', '--frozen', '--no-dev', '--no-hashes', '--no-emit-project', '--output-file', rawReqFile],
      UPSTREAM_DIR
    );

    const lines = fs.readFileSync(rawReqFile, 'utf8').split(/\r?\n/);
    const filtered = [];
    const excluded = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const lower = trimmed.toLowerCase();
      if (EXCLUDED_PKG_PREFIXES.some((prefix) => lower.startsWith(prefix))) {
        excluded.push(trimmed);
        continue;
      }
      filtered.push(trimmed);
    }

    fs.writeFileSync(filteredReqFile, `${filtered.join('\n')}\n`);
    console.log(`Exported ${filtered.length} locked requirements (excluded: ${excluded.join(', ') || 'none'})`);

    const dstSite = path.join(VENDOR_DIR, 'site-packages');
    fs.mkdirSync(dstSite, { recursive: true });

    const installArgs = [
      'pip',
      'install',
      '--target',
      dstSite,
      '--python-version',
      TARGET_PYTHON_VERSION,
      '--python-platform',
      TARGET_PYTHON_PLATFORM,
      '--no-deps',
      '--no-compile',
      '-r',
      filteredReqFile,
    ];
    if (process.env.UV_DEFAULT_INDEX) {
      installArgs.push('--default-index', process.env.UV_DEFAULT_INDEX);
    }
    run(UV, installArgs, PROJECT_ROOT);

    // Verify excluded packages are strictly absent
    for (const entry of fs.readdirSync(dstSite)) {
      const low = entry.toLowerCase();
      if (low === 'ldap' || low.startsWith('python_ldap') || low.startsWith('psycopg2')) {
        throw new Error(`Forbidden native package found in site-packages: ${entry}`);
      }
    }

    // Remove script wrappers with host shebangs (`site-packages/bin/`) & bytecode/type stubs/known test suites
    fs.rmSync(path.join(dstSite, 'bin'), { recursive: true, force: true });

    const knownTestDirs = [
      'nltk/test',
      'sqlalchemy/testing',
      'alembic/testing',
      'bs4/tests',
      'lxml/html/tests',
      'lxml/isoschematron/resources/rng',
      'PIL/Tests',
      'pypdf/tests',
      'openai/tests',
      'httpx/tests',
      'urllib3/tests',
      'websockets/tests',
      'uvicorn/tests',
      'fastapi/tests',
      'starlette/tests',
      'dateutil/test',
    ];
    for (const rel of knownTestDirs) {
      fs.rmSync(path.join(dstSite, rel), { recursive: true, force: true });
    }

    // Remove __pycache__, .pyc, .pyo, .pyi (keep .dist-info intact for runtime metadata!)
    removeMatching(
      dstSite,
      (_full, name) =>
        name === '__pycache__' ||
        name.endsWith('.pyc') ||
        name.endsWith('.pyo') ||
        name.endsWith('.pyi')
    );

    // Replace any stray symlinks inside site-packages with dereferenced copies
    dereferenceAllSymlinks(dstSite);

    console.log(`Bundled site-packages/: ${formatMB(dirSizeBytes(dstSite))}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function bundleMealieApp() {
  console.log('\n=== [3/5] Bundling patched Mealie application source (app/mealie/) ===');
  const srcMealie = path.join(UPSTREAM_DIR, 'mealie');
  const dstMealie = path.join(VENDOR_DIR, 'app', 'mealie');
  if (!fs.existsSync(srcMealie)) {
    throw new Error(`Missing upstream Mealie package at ${srcMealie}`);
  }

  copyDereferenced(srcMealie, dstMealie, (p, _st) => {
    const base = path.basename(p);
    return base !== '__pycache__' && !base.endsWith('.pyc') && !base.endsWith('.pyo');
  });

  // Verify critical runtime assets exist
  for (const requiredRel of ['app.py', 'alembic/env.py', 'repos/seed/resources/units/locales']) {
    const checkPath = path.join(dstMealie, requiredRel);
    if (!fs.existsSync(checkPath)) {
      throw new Error(`Missing required Mealie runtime resource: ${checkPath}`);
    }
  }
  console.log(`Bundled app/: ${formatMB(dirSizeBytes(path.join(VENDOR_DIR, 'app')))}`);
}

async function bundleNltkData() {
  console.log('\n=== [4/5] Bundling NLTK averaged_perceptron_tagger_eng (nltk_data/) ===');
  const dstNltk = path.join(VENDOR_DIR, 'nltk_data');
  const taggersDir = path.join(dstNltk, 'taggers');
  const expectedWeights = path.join(
    taggersDir,
    'averaged_perceptron_tagger_eng',
    'averaged_perceptron_tagger_eng.weights.json'
  );

  // Cache zip in ~/.cache/mealie-migration so repeated builds stay instant
  const cacheDir = path.join(os.homedir(), '.cache', 'mealie-migration');
  const cachedZip = path.join(cacheDir, 'averaged_perceptron_tagger_eng.zip');
  fs.mkdirSync(cacheDir, { recursive: true });
  fs.mkdirSync(taggersDir, { recursive: true });

  if (!fs.existsSync(cachedZip) || fs.statSync(cachedZip).size < 100_000) {
    console.log(`Downloading ${NLTK_TAGGER_URL}...`);
    const res = await fetch(NLTK_TAGGER_URL);
    if (!res.ok) {
      throw new Error(`Failed to download NLTK tagger (${res.status} ${res.statusText})`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(cachedZip, buf);
  } else {
    console.log(`Reusing cached NLTK tagger zip: ${cachedZip}`);
  }

  // Extract zip using unzip or python3 zipfile module
  try {
    execFileSync('unzip', ['-qo', cachedZip, '-d', taggersDir], { stdio: 'inherit' });
  } catch {
    execFileSync(
      'python3',
      ['-c', `import zipfile, sys; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])`, cachedZip, taggersDir],
      { stdio: 'inherit' }
    );
  }

  if (!fs.existsSync(expectedWeights)) {
    throw new Error(`NLTK tagger extraction missing expected weights file: ${expectedWeights}`);
  }
  console.log(`Bundled nltk_data/: ${formatMB(dirSizeBytes(dstNltk))}`);
}

function bundleFrontend() {
  console.log('\n=== [5/5] Bundling Nuxt 4 static frontend (frontend/) ===');
  const publicDir = path.join(UPSTREAM_DIR, 'frontend', '.output', 'public');
  const distDir = path.join(UPSTREAM_DIR, 'frontend', 'dist');
  const srcFrontend = fs.existsSync(path.join(publicDir, 'index.html')) ? publicDir : distDir;

  if (!fs.existsSync(path.join(srcFrontend, 'index.html'))) {
    throw new Error(`Nuxt static output not found in ${publicDir} or ${distDir}`);
  }

  const dstFrontend = path.join(VENDOR_DIR, 'frontend');
  copyDereferenced(srcFrontend, dstFrontend);

  // Strict PWA / Service Worker hygiene audit
  const forbidden = [];
  function scanSw(dir) {
    for (const entry of fs.readdirSync(dir)) {
      const full = path.join(dir, entry);
      const st = fs.lstatSync(full);
      if (st.isDirectory()) {
        scanSw(full);
      } else {
        if (
          entry === 'sw.js' ||
          entry === 'registerSW.js' ||
          entry.startsWith('workbox-') ||
          entry === 'manifest.webmanifest'
        ) {
          forbidden.push(path.relative(dstFrontend, full));
        }
      }
    }
  }
  scanSw(dstFrontend);
  if (forbidden.length > 0) {
    throw new Error(`Forbidden PWA/Service Worker artifacts found in frontend/: ${forbidden.join(', ')}`);
  }

  console.log(`Bundled frontend/: ${formatMB(dirSizeBytes(dstFrontend))} (0 Service Workers verified)`);

  // Package local static Kitchen Studio (/_studio) & acde-actions.js inside vendor/mealie/frontend/_studio/
  run('node', [path.join(SCRIPT_DIR, 'build-studio.mjs')], PROJECT_ROOT);
}

function dereferenceAllSymlinks(dir) {
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    const lst = fs.lstatSync(full);
    if (lst.isSymbolicLink()) {
      const target = fs.realpathSync(full);
      fs.rmSync(full, { recursive: true, force: true });
      copyDereferenced(target, full);
    } else if (lst.isDirectory()) {
      dereferenceAllSymlinks(full);
    }
  }
}

function auditZeroSymlinks(dir) {
  const symlinks = [];
  function walk(d) {
    for (const entry of fs.readdirSync(d)) {
      const full = path.join(d, entry);
      const lst = fs.lstatSync(full);
      if (lst.isSymbolicLink()) {
        symlinks.push(`${path.relative(VENDOR_DIR, full)} -> ${fs.readlinkSync(full)}`);
      } else if (lst.isDirectory()) {
        walk(full);
      }
    }
  }
  walk(dir);
  if (symlinks.length > 0) {
    throw new Error(`Found ${symlinks.length} symlinks in vendor/mealie/:\n${symlinks.slice(0, 20).join('\n')}`);
  }
}

async function main() {
  console.log(`Preparing clean output directory: ${VENDOR_DIR}`);
  fs.rmSync(VENDOR_DIR, { recursive: true, force: true });
  fs.mkdirSync(VENDOR_DIR, { recursive: true });

  bundleStandalonePython();
  bundleSitePackages();
  bundleMealieApp();
  await bundleNltkData();
  bundleFrontend();

  console.log('\n=== Auditing bundle hygiene (0 symlinks, ELF check) ===');
  auditZeroSymlinks(VENDOR_DIR);

  const total = dirSizeBytes(VENDOR_DIR);
  console.log(`\n✅ vendor/mealie/ ready! Total unpacked size: ${formatMB(total)} (0 symlinks)`);
}

await main();
