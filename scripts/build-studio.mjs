#!/usr/bin/env node
/**
 * Packages the static Mealie Kitchen Studio frontend (/_studio) and local ESM
 * acde:actions registration module into vendor/mealie/frontend/_studio/.
 *
 * Because acde.config.jsonc sets `"public": "vendor/mealie/frontend"`, acdev build
 * distributes these files directly into `.acde/web/_studio/` so libacde loads
 * `acde-actions.js` as a local static ESM module without external module errors.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, '..');
const STUDIO_SRC = path.join(PROJECT_ROOT, 'src', 'studio');
const ACTIONS_SRC = path.join(PROJECT_ROOT, 'src', 'acde-actions.js');
const OUT_DIR = path.join(PROJECT_ROOT, 'vendor', 'mealie', 'frontend', '_studio');

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const copies = [
    [path.join(STUDIO_SRC, 'index.html'), path.join(OUT_DIR, 'index.html')],
    [path.join(STUDIO_SRC, 'styles.css'), path.join(OUT_DIR, 'studio.css')],
    [path.join(STUDIO_SRC, 'studio.js'), path.join(OUT_DIR, 'studio.js')],
    [ACTIONS_SRC, path.join(OUT_DIR, 'acde-actions.js')],
  ];

  for (const [src, dst] of copies) {
    if (!fs.existsSync(src)) {
      throw new Error(`Missing Studio source file: ${src}`);
    }
    fs.copyFileSync(src, dst);
  }

  const totalBytes = copies.reduce((sum, [, dst]) => sum + fs.statSync(dst).size, 0);
  console.log(
    `=== Mealie Kitchen Studio packaged into ${path.relative(PROJECT_ROOT, OUT_DIR)} (${(totalBytes / 1024).toFixed(1)} KB, 4 static files) ===`
  );
}

main();
