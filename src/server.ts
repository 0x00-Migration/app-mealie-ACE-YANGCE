import fs from 'node:fs';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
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

function renderBootPage(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Starting Mealie…</title>
  <style>
    :root { color-scheme: light dark; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      font: 15px/1.6 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: #f6f7f9;
      color: #1f2937;
    }
    @media (prefers-color-scheme: dark) {
      body { background: #18181b; color: #f4f4f5; }
      .card { background: #27272a; border-color: #3f3f46; }
      .muted { color: #a1a1aa; }
    }
    .card {
      width: min(440px, 90vw);
      padding: 28px 32px;
      border-radius: 16px;
      background: #ffffff;
      border: 1px solid #e5e7eb;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.08);
      text-align: center;
    }
    .badge {
      width: 56px;
      height: 56px;
      margin: 0 auto 14px;
      border-radius: 50%;
      background: #e58325;
      color: #ffffff;
      display: grid;
      place-items: center;
      font-size: 26px;
      font-weight: 700;
    }
    h1 { margin: 0 0 8px; font-size: 20px; }
    .muted { color: #6b7280; margin: 0 0 18px; font-size: 14px; }
    .spinner {
      width: 24px;
      height: 24px;
      margin: 0 auto 12px;
      border: 3px solid rgba(229, 131, 37, 0.25);
      border-top-color: #e58325;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    .status { font-size: 13px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .error { color: #dc2626; margin-top: 12px; font-size: 13px; text-align: left; white-space: pre-wrap; }
    @keyframes spin { to { transform: rotate(360deg); } }
  </style>
</head>
<body>
  <main class="card" role="status" aria-live="polite">
    <div class="badge" aria-hidden="true">M</div>
    <h1>Starting Mealie</h1>
    <p class="muted">Initializing SQLite database and Python FastAPI recipe engine…</p>
    <div class="spinner" aria-hidden="true"></div>
    <div id="status" class="status">Connecting to local backend…</div>
    <div id="error" class="error" hidden></div>
  </main>
  <script>
    (function poll() {
      fetch('/api/dopame/health', { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (data && data.ready) {
            document.getElementById('status').textContent = 'Ready! Loading Mealie…';
            window.location.reload();
            return;
          }
          if (data && data.lastError) {
            var errEl = document.getElementById('error');
            errEl.hidden = false;
            errEl.textContent = data.lastError;
          }
          var mode = data && data.mode ? data.mode : 'initializing';
          document.getElementById('status').textContent = 'Backend starting (' + mode + ')…';
          setTimeout(poll, 500);
        })
        .catch(function () {
          setTimeout(poll, 700);
        });
    })();
  </script>
</body>
</html>`;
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
        if (!res.writableEnded) {
          res.write(chunk);
        }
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

  if (stripped.includes('</body>')) {
    return stripped.replace('</body>', `${overlayAndLoader}</body>`);
  }
  return `${stripped}${overlayAndLoader}`;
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
    // Only fall back to SPA index.html for non-asset routes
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
  const buf = fs.readFileSync(fileToServe);
  const isImmutable = pathname.startsWith('/_nuxt/');

  res.writeHead(200, {
    'Content-Type': mime,
    'Content-Length': String(buf.length),
    'Cache-Control': isImmutable ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  if (req.method === 'HEAD') {
    res.end();
  } else {
    res.end(buf);
  }
}

function handleRequest(req: IncomingMessage, res: ServerResponse): void {
  const parsed = new URL(req.url || '/', 'http://127.0.0.1');
  const pathname = parsed.pathname;
  const method = (req.method || 'GET').toUpperCase();

  // 1. Dopame OS health & telemetry endpoint (always responds even during cold start)
  if (pathname === '/api/dopame/health' && (method === 'GET' || method === 'HEAD')) {
    sendJson(res, 200, supervisor.getHealth());
    return;
  }

  // 2. Transparent same-origin reverse proxy to Mealie FastAPI (/api/*, /openapi.json, /docs)
  if (isApiProxyPath(pathname)) {
    proxyToMealie(req, res);
    return;
  }

  // 3. Static Nuxt 4 SPA hosting & boot screen
  if (method === 'GET' || method === 'HEAD') {
    serveStaticOrSpa(req, pathname, res);
    return;
  }

  sendJson(res, 405, { detail: `Method not allowed: ${method} ${pathname}` });
}

const server = http.createServer((req, res) => {
  try {
    handleRequest(req, res);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (!res.headersSent) {
      sendJson(res, 500, { detail: msg });
    }
  }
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
