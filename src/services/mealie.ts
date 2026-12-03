import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const THIS_DIR =
  typeof import.meta.dirname === 'string'
    ? import.meta.dirname
    : path.dirname(fileURLToPath(import.meta.url));

const MAX_LOG_LINES = 200;

export type MealieTransportMode = 'af_unix' | 'tcp';

export interface MealieEndpoint {
  mode: MealieTransportMode;
  socketPath?: string;
  host?: string;
  port?: number;
}

export interface SqliteHealthInfo {
  path: string;
  exists: boolean;
  sizeBytes: number;
  walMode: boolean;
  walFileExists: boolean;
}

export interface MealieHealthSnapshot {
  ok: boolean;
  ready: boolean;
  starting: boolean;
  mode: MealieTransportMode | null;
  socketPath: string | null;
  port: number | null;
  pid: number | null;
  startedAt: string | null;
  startupMs: number | null;
  uptimeMs: number | null;
  dataDir: string;
  baseUrl: string;
  pythonBin: string | null;
  vendorDir: string;
  sqlite: SqliteHealthInfo;
  about: Record<string, unknown> | null;
  lastError: string | null;
  recentLogs: string[];
}

export interface StartMealieOptions {
  baseUrl: string;
  appDataDir?: string;
  socketsDir?: string;
  readyTimeoutMs?: number;
}

export function resolveMealieVendorDir(): string {
  const candidates = [
    process.env.MEALIE_VENDOR_DIR,
    // Bundled .acde/backend/src/server.js -> ../vendor/mealie
    path.resolve(THIS_DIR, '../vendor/mealie'),
    // Unbundled src/services/mealie.ts -> ../../vendor/mealie
    path.resolve(THIS_DIR, '../../vendor/mealie'),
    path.resolve(THIS_DIR, './vendor/mealie'),
    path.resolve(process.cwd(), 'vendor/mealie'),
  ].filter((p): p is string => Boolean(p));

  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'app', 'mealie')) || fs.existsSync(path.join(dir, 'frontend', 'index.html'))) {
      return dir;
    }
  }
  return path.resolve(THIS_DIR, '../../vendor/mealie');
}

export function getAppDataDir(explicitDir?: string): string {
  const dir = explicitDir || process.env.ACDE_APP_DATA || path.join(os.tmpdir(), 'mealie-dopame-data');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function isElfBinary(filePath: string): boolean {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(4);
    const bytes = fs.readSync(fd, buf, 0, 4, 0);
    fs.closeSync(fd);
    return bytes === 4 && buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46;
  } catch {
    return false;
  }
}

export function resolvePythonRuntime(vendorDir: string): { pythonBin: string; useBundledSitePackages: boolean } {
  if (process.env.MEALIE_PYTHON_BIN && fs.existsSync(process.env.MEALIE_PYTHON_BIN)) {
    return {
      pythonBin: process.env.MEALIE_PYTHON_BIN,
      useBundledSitePackages: process.platform === 'linux',
    };
  }

  const bundledPy314 = path.join(vendorDir, 'python', 'bin', 'python3.14');
  const bundledPy3 = path.join(vendorDir, 'python', 'bin', 'python3');

  if (process.platform === 'linux') {
    if (fs.existsSync(bundledPy314)) {
      return { pythonBin: bundledPy314, useBundledSitePackages: true };
    }
    if (fs.existsSync(bundledPy3)) {
      return { pythonBin: bundledPy3, useBundledSitePackages: true };
    }
  }

  // On macOS host development outside Linux/VM, bundled python3.14 is Linux ELF; fall back to local dev venv
  if (process.platform === 'darwin') {
    const home = os.homedir();
    const pathDirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
    const localVenvCandidates = [
      path.resolve(vendorDir, '../../.venv/bin/python'),
      path.resolve(THIS_DIR, '../../.venv/bin/python'),
      path.resolve(process.cwd(), '.venv/bin/python'),
      path.join(home, '.local/bin/mealie-python'),
      ...pathDirs.map((d) => path.join(d, 'mealie-python')),
    ];
    for (const candidate of localVenvCandidates) {
      if (fs.existsSync(candidate)) {
        return { pythonBin: candidate, useBundledSitePackages: false };
      }
    }
  }

  if (fs.existsSync(bundledPy314) && (process.platform === 'linux' || !isElfBinary(bundledPy314))) {
    return { pythonBin: bundledPy314, useBundledSitePackages: true };
  }

  throw new Error(
    `Unable to locate compatible Python 3.14 runtime for platform=${process.platform} (checked ${bundledPy314})`
  );
}

function allocateFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = addr && typeof addr === 'object' ? addr.port : 0;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

function canUseSocketsDir(dir: string | undefined): dir is string {
  if (!dir || process.platform === 'win32') return false;
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.accessSync(dir, fs.constants.W_OK);
    // POSIX sockaddr_un sun_path limit is 108 bytes on Linux (104 on macOS)
    const testPath = path.join(dir, 'mealie.sock');
    return Buffer.byteLength(testPath) <= 100;
  } catch {
    return false;
  }
}

function inspectSqlite(dataDir: string): SqliteHealthInfo {
  const dbPath = path.join(dataDir, 'mealie.db');
  const walPath = `${dbPath}-wal`;
  const exists = fs.existsSync(dbPath);
  const walFileExists = fs.existsSync(walPath);

  if (!exists) {
    return { path: dbPath, exists: false, sizeBytes: 0, walMode: false, walFileExists };
  }

  let sizeBytes = 0;
  let walMode = walFileExists;
  try {
    sizeBytes = fs.statSync(dbPath).size;
    if (sizeBytes >= 20) {
      // SQLite database file header bytes 18 & 19 encode write/read version: 2 = WAL mode
      const fd = fs.openSync(dbPath, 'r');
      const hdr = Buffer.alloc(20);
      fs.readSync(fd, hdr, 0, 20, 0);
      fs.closeSync(fd);
      if (hdr[18] === 2 && hdr[19] === 2) {
        walMode = true;
      }
    }
  } catch {
    // ignore transient read error
  }

  return { path: dbPath, exists, sizeBytes, walMode, walFileExists };
}

function sanitizeLogLine(raw: string): string {
  return raw
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]')
    .replace(/("access_token"\s*:\s*")[^"]+(")/gi, '$1[REDACTED]$2');
}

function buildSanitizedChildEnv(params: {
  dataDir: string;
  baseUrl: string;
  vendorDir: string;
  useBundledSitePackages: boolean;
}): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (v === undefined) continue;
    if (k === 'NODE_OPTIONS' || k === 'NODE_ENV' || k === 'PORT' || k === 'HOST' || k.startsWith('BUN_')) {
      continue;
    }
    env[k] = v;
  }

  const appDir = path.join(params.vendorDir, 'app');
  const sitePackagesDir = path.join(params.vendorDir, 'site-packages');
  const frontendDir = path.join(params.vendorDir, 'frontend');
  const nltkDataDir = path.join(params.vendorDir, 'nltk_data');
  const cacheDir = path.join(params.dataDir, '.cache');
  const tmpDir = path.join(params.dataDir, '.tmp');
  fs.mkdirSync(cacheDir, { recursive: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  env.DATA_DIR = params.dataDir;
  env.DB_ENGINE = 'sqlite';
  env.SQLITE_MIGRATE_JOURNAL_WAL = 'true';
  env.BASE_URL = params.baseUrl;
  env.PRODUCTION = 'true';
  env.TESTING = 'false';
  env.API_DOCS = 'true';
  env.UVICORN_WORKERS = '1';
  env.STATIC_FILES = frontendDir;
  env.NLTK_DATA = nltkDataDir;
  env.PYTHONPATH = params.useBundledSitePackages ? `${appDir}:${sitePackagesDir}` : appDir;
  env.PYTHONNOUSERSITE = '1';
  env.PYTHONDONTWRITEBYTECODE = '1';
  env.PYTHONUNBUFFERED = '1';
  env.HOME = params.dataDir;
  env.XDG_CACHE_HOME = cacheDir;
  env.TMPDIR = tmpDir;

  if (params.useBundledSitePackages) {
    const pyLibDir = path.join(params.vendorDir, 'python', 'lib');
    env.LD_LIBRARY_PATH = env.LD_LIBRARY_PATH ? `${pyLibDir}:${env.LD_LIBRARY_PATH}` : pyLibDir;
  }

  return env;
}

export class MealieSupervisor {
  readonly vendorDir: string;
  readonly frontendDir: string;

  private proc: ChildProcess | null = null;
  private endpoint: MealieEndpoint | null = null;
  private pythonBin: string | null = null;
  private dataDir: string;
  private baseUrl = 'http://acde.local';
  private ready = false;
  private starting = false;
  private stopping = false;
  private startedAtMs: number | null = null;
  private startupMs: number | null = null;
  private about: Record<string, unknown> | null = null;
  private lastError: string | null = null;
  private readonly logs: string[] = [];

  constructor(vendorDir = resolveMealieVendorDir()) {
    this.vendorDir = vendorDir;
    this.frontendDir = path.join(vendorDir, 'frontend');
    this.dataDir = getAppDataDir();
  }

  private pushLog(prefix: string, chunk: Buffer | string): void {
    const lines = chunk.toString('utf8').split(/\r?\n/);
    for (const raw of lines) {
      const trimmed = raw.trimEnd();
      if (!trimmed) continue;
      const entry = `${new Date().toISOString()} [${prefix}] ${sanitizeLogLine(trimmed)}`;
      this.logs.push(entry);
      if (this.logs.length > MAX_LOG_LINES) {
        this.logs.splice(0, this.logs.length - MAX_LOG_LINES);
      }
    }
  }

  getEndpoint(): MealieEndpoint | null {
    return this.endpoint;
  }

  isReady(): boolean {
    return this.ready && this.proc !== null && this.proc.exitCode === null;
  }

  isStarting(): boolean {
    return this.starting;
  }

  getHealth(): MealieHealthSnapshot {
    const alive = this.proc !== null && this.proc.exitCode === null;
    return {
      ok: this.ready && alive,
      ready: this.ready && alive,
      starting: this.starting,
      mode: this.endpoint?.mode ?? null,
      socketPath: this.endpoint?.socketPath ?? null,
      port: this.endpoint?.port ?? null,
      pid: alive ? (this.proc?.pid ?? null) : null,
      startedAt: this.startedAtMs ? new Date(this.startedAtMs).toISOString() : null,
      startupMs: this.startupMs,
      uptimeMs: this.startedAtMs && alive ? Date.now() - this.startedAtMs : null,
      dataDir: this.dataDir,
      baseUrl: this.baseUrl,
      pythonBin: this.pythonBin,
      vendorDir: this.vendorDir,
      sqlite: inspectSqlite(this.dataDir),
      about: this.about,
      lastError: this.lastError,
      recentLogs: this.logs.slice(-60),
    };
  }

  private probeAbout(endpoint: MealieEndpoint, timeoutMs = 2000): Promise<Record<string, unknown> | null> {
    return new Promise((resolve) => {
      const reqOpts: http.RequestOptions =
        endpoint.mode === 'af_unix'
          ? { socketPath: endpoint.socketPath, path: '/api/app/about', method: 'GET', timeout: timeoutMs }
          : {
              hostname: endpoint.host || '127.0.0.1',
              port: endpoint.port,
              path: '/api/app/about',
              method: 'GET',
              timeout: timeoutMs,
            };

      const req = http.request(reqOpts, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => {
          if (res.statusCode === 200) {
            try {
              const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
              resolve(parsed);
              return;
            } catch {
              resolve({});
              return;
            }
          }
          resolve(null);
        });
      });

      req.on('timeout', () => {
        req.destroy();
        resolve(null);
      });
      req.on('error', () => resolve(null));
      req.end();
    });
  }

  async start(opts: StartMealieOptions): Promise<void> {
    if (this.starting || this.isReady()) return;
    this.starting = true;
    this.stopping = false;
    this.ready = false;
    this.lastError = null;
    this.about = null;
    this.dataDir = getAppDataDir(opts.appDataDir);
    this.baseUrl = opts.baseUrl;

    const readyTimeoutMs = opts.readyTimeoutMs ?? 90_000;
    const t0 = Date.now();
    this.startedAtMs = t0;

    try {
      const runtime = resolvePythonRuntime(this.vendorDir);
      this.pythonBin = runtime.pythonBin;

      const socketsDir = opts.socketsDir ?? process.env.ACDE_APP_SOCKETS;
      let endpoint: MealieEndpoint;
      let uvicornArgs: string[];

      if (canUseSocketsDir(socketsDir)) {
        const socketPath = path.join(socketsDir, 'mealie.sock');
        fs.rmSync(socketPath, { force: true });
        endpoint = { mode: 'af_unix', socketPath };
        uvicornArgs = [
          '-m',
          'uvicorn',
          'mealie.app:app',
          '--uds',
          socketPath,
          '--workers',
          '1',
          '--ws',
          'websockets-sansio',
          '--forwarded-allow-ips',
          '*',
        ];
      } else {
        const port = await allocateFreePort();
        endpoint = { mode: 'tcp', host: '127.0.0.1', port };
        uvicornArgs = [
          '-m',
          'uvicorn',
          'mealie.app:app',
          '--host',
          '127.0.0.1',
          '--port',
          String(port),
          '--workers',
          '1',
          '--ws',
          'websockets-sansio',
          '--forwarded-allow-ips',
          '*',
        ];
      }

      this.endpoint = endpoint;
      const env = buildSanitizedChildEnv({
        dataDir: this.dataDir,
        baseUrl: this.baseUrl,
        vendorDir: this.vendorDir,
        useBundledSitePackages: runtime.useBundledSitePackages,
      });

      const targetLabel =
        endpoint.mode === 'af_unix' ? `unix://${endpoint.socketPath}` : `http://${endpoint.host}:${endpoint.port}`;
      console.log(`[mealie-gateway] spawning FastAPI (${targetLabel}) via ${runtime.pythonBin}`);
      this.pushLog('supervisor', `Spawning Mealie FastAPI at ${targetLabel} (DATA_DIR=${this.dataDir})`);

      const child = spawn(runtime.pythonBin, uvicornArgs, {
        cwd: this.dataDir,
        env,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      this.proc = child;

      child.stdout?.on('data', (chunk: Buffer) => this.pushLog('stdout', chunk));
      child.stderr?.on('data', (chunk: Buffer) => this.pushLog('stderr', chunk));
      child.on('error', (err) => {
        this.lastError = `Failed to spawn Python: ${err.message}`;
        this.pushLog('supervisor', this.lastError);
      });
      child.on('exit', (code, signal) => {
        this.ready = false;
        if (!this.stopping) {
          this.lastError = `Mealie FastAPI exited unexpectedly (code=${code}, signal=${signal})`;
          this.pushLog('supervisor', this.lastError);
          console.error(`[mealie-gateway] ${this.lastError}`);
        }
      });

      // Poll /api/app/about until HTTP 200
      while (Date.now() - t0 < readyTimeoutMs) {
        if (this.stopping) return;
        if (child.exitCode !== null) {
          const tail = this.logs.slice(-15).join('\n');
          throw new Error(`Mealie FastAPI exited before becoming ready (exit=${child.exitCode}).\n${tail}`);
        }
        const about = await this.probeAbout(endpoint, 1500);
        if (about !== null) {
          this.about = about;
          this.startupMs = Date.now() - t0;
          this.ready = true;
          this.starting = false;
          console.log(
            `[mealie-gateway] Mealie FastAPI ready in ${this.startupMs}ms (${targetLabel}, pid=${child.pid})`
          );
          this.pushLog('supervisor', `Ready in ${this.startupMs}ms (pid=${child.pid})`);
          return;
        }
        await new Promise((r) => setTimeout(r, 300));
      }

      throw new Error(`Timed out after ${readyTimeoutMs}ms waiting for Mealie /api/app/about`);
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err);
      this.starting = false;
      this.ready = false;
      console.error(`[mealie-gateway] startup error: ${this.lastError}`);
    }
  }

  async stop(timeoutMs = 1800): Promise<number> {
    this.stopping = true;
    this.ready = false;
    this.starting = false;
    const t0 = Date.now();

    const child = this.proc;
    this.proc = null;

    if (child && child.exitCode === null) {
      await new Promise<void>((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          resolve();
        };
        const timer = setTimeout(() => {
          try {
            child.kill('SIGKILL');
          } catch {
            // ignore
          }
          finish();
        }, timeoutMs);
        timer.unref();

        child.once('exit', finish);
        try {
          child.kill('SIGTERM');
        } catch {
          finish();
        }
      });
    }

    if (this.endpoint?.mode === 'af_unix' && this.endpoint.socketPath) {
      try {
        fs.rmSync(this.endpoint.socketPath, { force: true });
      } catch {
        // ignore
      }
    }

    return Date.now() - t0;
  }
}
