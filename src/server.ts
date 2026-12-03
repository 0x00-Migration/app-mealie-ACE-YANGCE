import fs from 'node:fs';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
import {
  MealieApiClient,
  handleActionBridge,
  handleStudioApi,
  inspectRecipeStorage,
} from './services/actions-bridge.ts';
import { MealieSupervisor, getAppDataDir, resolveMealieVendorDir } from './services/mealie.ts';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
};

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'upgrade',
]);

const supervisor = new MealieSupervisor(resolveMealieVendorDir());
const apiClient = new MealieApiClient(supervisor);
let shuttingDown = false;
let gatewayOrigin = process.env.ACDE_APP_SOCKETS ? 'http://acde.local' : 'http://127.0.0.1:3000';

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  const body = Buffer.from(JSON.stringify(payload, null, 2), 'utf8');
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': String(body.length),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function sendHtml(res: ServerResponse, statusCode: number, html: string): void {
  const body = Buffer.from(html, 'utf8');
  res.writeHead(statusCode, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': String(body.length),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req: IncomingMessage, maxBytes = 2 * 1024 * 1024): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (c: Buffer) => {
      total += c.length;
      if (total > maxBytes) {
        reject(new Error('Request body exceeds limit'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          resolve(parsed as Record<string, unknown>);
        } else {
          reject(new Error('Expected JSON object body'));
        }
      } catch {
        reject(new Error('Malformed JSON request body'));
      }
    });
    req.on('error', reject);
  });
}

/**
 * Lightweight non-intrusive floating quick-nav bar, bilingual a11y icon-button labeler,
 * and Dopame OS acde:actions module bootstrap injected into Mealie Nuxt HTML pages.
 */
function buildMealieEnhancementSnippet(): string {
  return `
<nav id="dopame-quick-nav" role="navigation" aria-label="Mealie Studio Quick Bar" style="position:fixed;right:16px;bottom:16px;z-index:9990;display:flex;align-items:center;gap:6px;padding:6px 10px;border-radius:999px;background:rgba(24,24,27,0.92);color:#fff;box-shadow:0 8px 24px rgba(0,0,0,0.22);font:600 12.5px/1.2 system-ui,-apple-system,sans-serif;backdrop-filter:blur(8px);">
  <a id="dqn-studio" href="/_studio" style="color:#fff;text-decoration:none;padding:5px 10px;border-radius:999px;background:#e58325;">厨房工作台</a>
  <a id="dqn-health" href="/_studio?tab=health" style="color:#e5e7eb;text-decoration:none;padding:5px 9px;border-radius:999px;background:rgba(255,255,255,0.12);">运行监控</a>
  <button id="dqn-lang" type="button" aria-label="Switch language (中文 / EN)" style="border:1px solid rgba(255,255,255,0.28);background:transparent;color:#fff;padding:4px 9px;border-radius:999px;font:inherit;cursor:pointer;">中文 / EN</button>
</nav>
<script id="dopame-a11y-enhancer">
(function(){
  var LANG_KEY = 'dopame_mealie_lang';
  function getLang() {
    try {
      var q = new URLSearchParams(location.search).get('lang');
      if (q === 'en' || q === 'zh') { localStorage.setItem(LANG_KEY, q); return q; }
      var s = localStorage.getItem(LANG_KEY);
      if (s === 'en' || s === 'zh') return s;
    } catch (e) {}
    return 'zh';
  }
  function updateQuickNav(lang) {
    var nav = document.getElementById('dopame-quick-nav');
    var aStudio = document.getElementById('dqn-studio');
    var aHealth = document.getElementById('dqn-health');
    var bLang = document.getElementById('dqn-lang');
    if (!nav || !aStudio || !aHealth || !bLang) return;
    if (lang === 'en') {
      nav.setAttribute('aria-label', 'Mealie Studio Quick Navigation');
      aStudio.textContent = 'Kitchen Studio';
      aStudio.href = '/_studio?lang=en';
      aHealth.textContent = 'System Health';
      aHealth.href = '/_studio?tab=health&lang=en';
      bLang.setAttribute('aria-label', 'Switch language to Chinese');
    } else {
      nav.setAttribute('aria-label', 'Mealie 工作台快捷导航');
      aStudio.textContent = '厨房工作台';
      aStudio.href = '/_studio?lang=zh';
      aHealth.textContent = '运行监控';
      aHealth.href = '/_studio?tab=health&lang=zh';
      bLang.setAttribute('aria-label', '切换为英文界面');
    }
  }
  function labelIconButtons() {
    var lang = getLang();
    var isEn = lang === 'en';
    var btns = document.querySelectorAll('button, [role="button"]');
    for (var i = 0; i < btns.length; i++) {
      var el = btns[i];
      if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')) continue;
      var txt = (el.innerText || el.textContent || '').trim();
      if (txt.length > 0) continue;
      var titleAttr = el.getAttribute('title');
      if (titleAttr) { el.setAttribute('aria-label', titleAttr); continue; }
      var cls = (el.className || '') + ' ' + (el.parentElement ? el.parentElement.className : '');
      var label = isEn ? 'Action menu' : '操作菜单';
      if (cls.indexOf('v-app-bar-nav-icon') !== -1 || el.closest('.v-app-bar')) {
        label = isEn ? 'Toggle navigation sidebar' : '展开或折叠侧边栏';
      } else if (el.closest('.v-card[style*="z-index: 2"]')) {
        label = isEn ? 'Day meal plan actions' : '当日膳食计划操作';
      } else if (el.closest('.v-item-group.ms-auto')) {
        label = isEn ? 'Meal planner toolbar action' : '膳食计划工具栏操作';
      } else if (el.closest('.v-card')) {
        label = isEn ? 'Recipe card action' : '菜谱卡片操作';
      }
      el.setAttribute('aria-label', label);
    }
  }
  var lang = getLang();
  updateQuickNav(lang);
  var langBtn = document.getElementById('dqn-lang');
  if (langBtn) {
    langBtn.addEventListener('click', function () {
      var next = getLang() === 'zh' ? 'en' : 'zh';
      try { localStorage.setItem(LANG_KEY, next); } catch (e) {}
      updateQuickNav(next);
      labelIconButtons();
    });
  }
  window.addEventListener('storage', function (ev) {
    if (ev.key === LANG_KEY && (ev.newValue === 'zh' || ev.newValue === 'en')) {
      updateQuickNav(ev.newValue);
      labelIconButtons();
    }
  });
  var timer = null;
  var observer = new MutationObserver(function () {
    if (timer) return;
    timer = setTimeout(function () { timer = null; labelIconButtons(); }, 180);
  });
  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
    labelIconButtons();
  }
  if (window.location.hostname === 'acde.local' && !window.__MEALIE_ACDE_ACTIONS_LOADED__) {
    window.__MEALIE_ACDE_ACTIONS_LOADED__ = true;
    var s = document.createElement('script');
    s.type = 'module';
    s.src = '/_studio/acde-actions.js';
    document.head.appendChild(s);
  }
})();
</script>
`;
}

function injectMealieEnhancements(rawHtml: string): string {
  const snippet = buildMealieEnhancementSnippet();
  if (rawHtml.includes('</body>')) {
    return rawHtml.replace('</body>', `${snippet}</body>`);
  }
  return `${rawHtml}${snippet}`;
}

function renderBootPage(): string {
  return injectMealieEnhancements(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Starting Mealie…</title>
  <style>
    :root { color-scheme: light dark; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; font: 15px/1.6 system-ui, sans-serif; background: #f6f7f9; color: #1f2937; }
    .card { width: min(440px, 90vw); padding: 28px 32px; border-radius: 16px; background: #fff; border: 1px solid #e5e7eb; text-align: center; }
    .badge { width: 56px; height: 56px; margin: 0 auto 14px; border-radius: 50%; background: #e58325; color: #fff; display: grid; place-items: center; font-size: 26px; font-weight: 700; }
  </style>
</head>
<body>
  <main class="card" role="status" aria-live="polite">
    <div class="badge" aria-hidden="true">M</div>
    <h1>Starting Mealie</h1>
    <p>Initializing SQLite database and Python FastAPI recipe engine…</p>
  </main>
</body>
</html>`);
}

function isApiProxyPath(pathname: string): boolean {
  return (
    pathname === '/api' ||
    pathname.startsWith('/api/') ||
    pathname === '/openapi.json' ||
    pathname === '/docs' ||
    pathname.startsWith('/docs/') ||
    pathname === '/redoc' ||
    pathname.startsWith('/redoc/')
  );
}

function proxyToMealie(req: IncomingMessage, res: ServerResponse): void {
  const endpoint = supervisor.getEndpoint();
  if (!endpoint || !supervisor.isReady()) {
    sendJson(res, 503, { detail: 'Mealie backend is starting, please retry shortly.' });
    return;
  }

  const headers: Record<string, string | string[]> = {};
  for (const [k, v] of Object.entries(req.headers)) {
    if (v === undefined) continue;
    const lower = k.toLowerCase();
    if (HOP_BY_HOP_HEADERS.has(lower)) continue;
    headers[k] = v;
  }

  const originalHost = req.headers.host || 'acde.local';
  headers['x-forwarded-host'] = originalHost;
  headers['x-forwarded-proto'] =
    typeof req.headers['x-forwarded-proto'] === 'string' ? req.headers['x-forwarded-proto'] : 'http';
  headers['x-forwarded-for'] = req.socket.remoteAddress || '127.0.0.1';

  const reqOptions: http.RequestOptions =
    endpoint.mode === 'af_unix'
      ? {
          socketPath: endpoint.socketPath,
          method: req.method || 'GET',
          path: req.url || '/',
          headers,
        }
      : {
          hostname: endpoint.host || '127.0.0.1',
          port: endpoint.port,
          method: req.method || 'GET',
          path: req.url || '/',
          headers,
        };

  const proxyReq = http.request(reqOptions, (proxyRes) => {
    const outHeaders: Record<string, string | string[]> = {};
    for (const [k, v] of Object.entries(proxyRes.headers)) {
      if (v === undefined) continue;
      const lower = k.toLowerCase();
      if (HOP_BY_HOP_HEADERS.has(lower)) continue;
      outHeaders[k] = v;
    }

    const contentType = String(proxyRes.headers['content-type'] || '').toLowerCase();
    const isSse = contentType.includes('text/event-stream');

    if (isSse) {
      delete outHeaders['content-length'];
      outHeaders['cache-control'] = 'no-cache, no-transform';
      outHeaders['x-accel-buffering'] = 'no';
      outHeaders['connection'] = 'keep-alive';
      res.writeHead(proxyRes.statusCode || 200, outHeaders);
      res.flushHeaders();
      proxyRes.on('data', (chunk: Buffer) => {
        if (!res.writableEnded) res.write(chunk);
      });
      proxyRes.on('end', () => {
        if (!res.writableEnded) res.end();
      });
      proxyRes.on('error', () => {
        if (!res.writableEnded) res.end();
      });
      return;
    }

    res.writeHead(proxyRes.statusCode || 502, outHeaders);
    proxyRes.pipe(res);
  });

  proxyReq.on('error', (err) => {
    if (!res.headersSent) {
      sendJson(res, 502, { detail: `Mealie backend proxy error: ${err.message}` });
    } else if (!res.writableEnded) {
      res.end();
    }
  });

  req.on('aborted', () => {
    proxyReq.destroy();
  });

  req.pipe(proxyReq);
}

function resolveStaticFile(frontendDir: string, pathname: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  const normalized = path.posix.normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, '');
  const rel = normalized.replace(/^\/+/, '');
  const resolvedRoot = path.resolve(frontendDir);
  const candidate = path.resolve(resolvedRoot, rel);

  if (candidate !== resolvedRoot && !candidate.startsWith(`${resolvedRoot}${path.sep}`)) {
    return null;
  }

  if (fs.existsSync(candidate)) {
    const st = fs.statSync(candidate);
    if (st.isFile()) return candidate;
    if (st.isDirectory()) {
      const idx = path.join(candidate, 'index.html');
      if (fs.existsSync(idx) && fs.statSync(idx).isFile()) return idx;
    }
  }

  return null;
}

function renderDeferredBootHtml(indexHtmlPath: string): string {
  if (!fs.existsSync(indexHtmlPath)) {
    return renderBootPage();
  }
  const rawHtml = fs.readFileSync(indexHtmlPath, 'utf8');
  const entryRegex = /<script\s+type="module"\s+src="(\/_nuxt\/[^"]+\.js)"[^>]*><\/script>/;
  const match = rawHtml.match(entryRegex);
  if (!match) {
    return renderBootPage();
  }

  const entrySrc = match[1]!;
  const stripped = rawHtml.replace(entryRegex, '');
  const overlayAndLoader = `
<div id="dopame-mealie-boot" role="status" aria-live="polite" style="position:fixed;inset:0;z-index:99999;display:grid;place-items:center;font:15px/1.6 system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f6f7f9;color:#1f2937;">
  <div style="width:min(440px,90vw);padding:28px 32px;border-radius:16px;background:#ffffff;border:1px solid #e5e7eb;box-shadow:0 10px 30px rgba(0,0,0,0.08);text-align:center;">
    <div aria-hidden="true" style="width:56px;height:56px;margin:0 auto 14px;border-radius:50%;background:#e58325;color:#ffffff;display:grid;place-items:center;font-size:26px;font-weight:700;">M</div>
    <h1 style="margin:0 0 8px;font-size:20px;">Starting Mealie</h1>
    <p style="color:#6b7280;margin:0 0 18px;font-size:14px;">Initializing SQLite database and Python FastAPI recipe engine…</p>
    <div id="dopame-boot-status" style="font-size:13px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">Connecting to local backend…</div>
    <div id="dopame-boot-error" style="color:#dc2626;margin-top:12px;font-size:13px;text-align:left;white-space:pre-wrap;" hidden></div>
  </div>
</div>
<script>
(function(){
  var entrySrc = ${JSON.stringify(entrySrc)};
  var booted = false;
  function mountNuxt() {
    if (booted) return;
    booted = true;
    var el = document.getElementById('dopame-mealie-boot');
    if (el) el.remove();
    var s = document.createElement('script');
    s.type = 'module';
    s.crossOrigin = 'anonymous';
    s.src = entrySrc;
    document.head.appendChild(s);
  }
  function poll() {
    fetch('/api/dopame/health', { cache: 'no-store' })
      .then(function(r){ return r.json(); })
      .then(function(data){
        if (data && data.ready) {
          var st = document.getElementById('dopame-boot-status');
          if (st) st.textContent = 'Ready! Loading Mealie…';
          mountNuxt();
          return;
        }
        if (data && data.lastError) {
          var errEl = document.getElementById('dopame-boot-error');
          if (errEl) { errEl.hidden = false; errEl.textContent = data.lastError; }
        }
        var st2 = document.getElementById('dopame-boot-status');
        if (st2) st2.textContent = 'Backend starting (' + (data && data.mode ? data.mode : 'initializing') + ')…';
        setTimeout(poll, 400);
      })
      .catch(function(){ setTimeout(poll, 600); });
  }
  poll();
})();
</script>
`;

  const withBoot = stripped.includes('</body>')
    ? stripped.replace('</body>', `${overlayAndLoader}</body>`)
    : `${stripped}${overlayAndLoader}`;
  return injectMealieEnhancements(withBoot);
}

function serveStudioStatic(req: IncomingMessage, pathname: string, res: ServerResponse): boolean {
  const studioDir = path.join(supervisor.frontendDir, '_studio');
  if (!fs.existsSync(studioDir)) return false;

  const sub = pathname === '/_studio' || pathname === '/_studio/'
    ? 'index.html'
    : pathname.slice('/_studio/'.length);

  const resolved = resolveStaticFile(studioDir, `/${sub}`);
  if (!resolved) return false;

  const ext = path.extname(resolved).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const buf = fs.readFileSync(resolved);
  res.writeHead(200, {
    'Content-Type': mime,
    'Content-Length': String(buf.length),
    'Cache-Control': 'no-cache',
  });
  if (req.method === 'HEAD') res.end();
  else res.end(buf);
  return true;
}

function serveStaticOrSpa(req: IncomingMessage, pathname: string, res: ServerResponse): void {
  const frontendDir = supervisor.frontendDir;
  const exactFile = resolveStaticFile(frontendDir, pathname);

  const isHtmlRequest =
    !exactFile ||
    exactFile.endsWith('.html') ||
    pathname === '/' ||
    !path.extname(pathname);

  // During cold start, serve Mealie index.html with deferred module bootstrap (zero top-level reload!)
  if (!supervisor.isReady() && isHtmlRequest && !pathname.startsWith('/_nuxt/')) {
    const htmlPath = exactFile && exactFile.endsWith('.html') ? exactFile : path.join(frontendDir, 'index.html');
    sendHtml(res, 200, renderDeferredBootHtml(htmlPath));
    return;
  }

  let fileToServe = exactFile;
  if (!fileToServe) {
    if (pathname.startsWith('/_nuxt/') || /\.[a-z0-9]{2,6}$/i.test(pathname)) {
      sendJson(res, 404, { detail: `Asset not found: ${pathname}` });
      return;
    }
    const spaFallback = path.join(frontendDir, 'index.html');
    if (fs.existsSync(spaFallback)) {
      fileToServe = spaFallback;
    }
  }

  if (!fileToServe) {
    sendJson(res, 404, { detail: `Frontend bundle missing at ${frontendDir}` });
    return;
  }

  const ext = path.extname(fileToServe).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';

  if (ext === '.html') {
    const enhanced = injectMealieEnhancements(fs.readFileSync(fileToServe, 'utf8'));
    const buf = Buffer.from(enhanced, 'utf8');
    res.writeHead(200, {
      'Content-Type': mime,
      'Content-Length': String(buf.length),
      'Cache-Control': 'no-cache',
    });
    if (req.method === 'HEAD') res.end();
    else res.end(buf);
    return;
  }

  const buf = fs.readFileSync(fileToServe);
  const isImmutable = pathname.startsWith('/_nuxt/');

  res.writeHead(200, {
    'Content-Type': mime,
    'Content-Length': String(buf.length),
    'Cache-Control': isImmutable ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  if (req.method === 'HEAD') res.end();
  else res.end(buf);
}

async function handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const parsed = new URL(req.url || '/', 'http://127.0.0.1');
  const pathname = parsed.pathname;
  const method = (req.method || 'GET').toUpperCase();
  const callerAuth = typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined;

  // 1. Dopame OS health & telemetry endpoint
  if (pathname === '/api/dopame/health' && (method === 'GET' || method === 'HEAD')) {
    const health = supervisor.getHealth();
    sendJson(res, 200, {
      ...health,
      storage: inspectRecipeStorage(health.dataDir),
    });
    return;
  }

  // 2. Dopame OS backend restart endpoint (used by Studio Tab 4)
  if (pathname === '/api/dopame/restart' && method === 'POST') {
    await supervisor.stop(1500);
    apiClient.invalidateToken();
    await supervisor.start({
      baseUrl: gatewayOrigin,
      appDataDir: getAppDataDir(),
    });
    const health = supervisor.getHealth();
    sendJson(res, health.ready ? 200 : 503, {
      ok: health.ready,
      health: {
        ...health,
        storage: inspectRecipeStorage(health.dataDir),
      },
    });
    return;
  }

  // 3. Dopame OS Agent Action Bridge (/api/actions/:name)
  if (pathname.startsWith('/api/actions/') && method === 'POST') {
    const actionName = decodeURIComponent(pathname.slice('/api/actions/'.length));
    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, 400, {
        error: { code: 'INVALID_ARGUMENT', message: err instanceof Error ? err.message : 'Invalid JSON body' },
      });
      return;
    }
    const result = await handleActionBridge(supervisor, apiClient, actionName, body, callerAuth);
    sendJson(res, 'ok' in result ? 200 : 400, result);
    return;
  }

  // 4. Mealie Kitchen Studio API (/api/studio/*)
  if (pathname.startsWith('/api/studio/')) {
    let body: Record<string, unknown> = {};
    if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
      try {
        body = await readJsonBody(req);
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Invalid JSON body' });
        return;
      }
    }
    const result = await handleStudioApi(supervisor, apiClient, method, pathname, parsed.searchParams, body, callerAuth);
    sendJson(res, result.status, result.payload);
    return;
  }

  // 5. Mealie Kitchen Studio UI (/_studio, /_studio/*)
  if ((pathname === '/_studio' || pathname.startsWith('/_studio/')) && (method === 'GET' || method === 'HEAD')) {
    if (serveStudioStatic(req, pathname, res)) {
      return;
    }
    sendJson(res, 404, { detail: `Studio asset not found: ${pathname}` });
    return;
  }

  // 6. Transparent same-origin reverse proxy to Mealie FastAPI (/api/*, /openapi.json, /docs)
  if (isApiProxyPath(pathname)) {
    proxyToMealie(req, res);
    return;
  }

  // 7. Static Nuxt 4 SPA hosting & boot screen
  if (method === 'GET' || method === 'HEAD') {
    serveStaticOrSpa(req, pathname, res);
    return;
  }

  sendJson(res, 405, { detail: `Method not allowed: ${method} ${pathname}` });
}

const server = http.createServer((req, res) => {
  void handleRequest(req, res).catch((err) => {
    const msg = err instanceof Error ? err.message : String(err);
    if (!res.headersSent) {
      sendJson(res, 500, { detail: msg });
    }
  });
});

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[mealie-gateway] received ${signal}, stopping Mealie FastAPI...`);

  const forceTimer = setTimeout(() => {
    process.exit(0);
  }, 2200);
  forceTimer.unref();

  try {
    server.close();
    const elapsedMs = await supervisor.stop(1500);
    console.log(`[mealie-gateway] shutdown complete in ${elapsedMs}ms`);
  } finally {
    clearTimeout(forceTimer);
    process.exit(0);
  }
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

async function main(): Promise<void> {
  const appDataDir = getAppDataDir();
  console.log(`[mealie-gateway] starting with ACDE_APP_DATA=${appDataDir}`);

  const listenPort = process.env.PORT
    ? Number.parseInt(process.env.PORT, 10)
    : process.env.ACDE_APP_SOCKETS
      ? 3000
      : 0;

  server.listen(listenPort, '127.0.0.1', () => {
    const addr = server.address();
    const actualPort = addr && typeof addr !== 'string' ? addr.port : listenPort;
    gatewayOrigin =
      process.env.BASE_URL ||
      (process.env.ACDE_APP_SOCKETS ? 'http://acde.local' : `http://127.0.0.1:${actualPort}`);

    console.log(`MEALIE_GATEWAY_READY:http://127.0.0.1:${actualPort}`);
    void supervisor.start({
      baseUrl: gatewayOrigin,
      appDataDir,
    });
  });
}

void main();
