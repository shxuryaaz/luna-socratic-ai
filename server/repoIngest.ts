import fs from 'fs';
import path from 'path';
import os from 'os';
import AdmZip from 'adm-zip';

export type ParsedGithub = { owner: string; repo: string };

const SKIP_DIR_NAMES = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.next',
  'out',
  'coverage',
  '__pycache__',
  '.venv',
  'venv',
  'target',
  '.turbo',
]);

const DEFAULT_EXT = ['.py', '.ts', '.tsx', '.js', '.jsx', '.go', '.rs', '.java', '.kt'];

export function parseGithubUrl(raw: string): ParsedGithub {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error('Empty GitHub URL');
  let url: URL;
  try {
    url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
  } catch {
    throw new Error('Invalid GitHub URL');
  }
  const host = url.hostname.replace(/^www\./, '');
  if (host !== 'github.com') {
    throw new Error('Only github.com repositories are supported');
  }
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts.length < 2) throw new Error('Expected URL like https://github.com/owner/repo');
  const owner = parts[0];
  const repo = parts[1].replace(/\.git$/, '');
  return { owner, repo };
}

export type ListCandidatesOpts = {
  rootDir: string;
  maxFiles?: number;
  maxFileBytes?: number;
  extensions?: string[];
};

/** Repo-relative POSIX paths, sorted. */
export function listCandidateFiles(opts: ListCandidatesOpts): string[] {
  const maxFiles = opts.maxFiles ?? 200;
  const maxFileBytes = opts.maxFileBytes ?? 64 * 1024;
  const exts = new Set((opts.extensions ?? DEFAULT_EXT).map((e) => e.toLowerCase()));
  const out: string[] = [];

  function walk(dir: string, relBase: string) {
    if (out.length >= maxFiles) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (out.length >= maxFiles) return;
      const rel = relBase ? `${relBase}/${e.name}` : e.name;
      if (e.isDirectory()) {
        if (SKIP_DIR_NAMES.has(e.name)) continue;
        walk(path.join(dir, e.name), rel);
      } else if (e.isFile()) {
        const ext = path.extname(e.name).toLowerCase();
        if (!exts.has(ext)) continue;
        const fp = path.join(dir, e.name);
        try {
          const st = fs.statSync(fp);
          if (st.size > maxFileBytes) continue;
        } catch {
          continue;
        }
        out.push(rel.split(path.sep).join('/'));
      }
    }
  }

  walk(opts.rootDir, '');
  return out.sort((a, b) => a.localeCompare(b));
}

/** Top-level folder counts for prompts and UI (e.g. `src/ (12) · lib/ (4)`). */
export function formatDirectoryHistogram(paths: string[], maxBuckets = 14): string {
  const counts = new Map<string, number>();
  for (const p of paths) {
    const top = p.split('/')[0]?.trim() || '(root)';
    counts.set(top, (counts.get(top) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxBuckets)
    .map(([d, c]) => `${d}/ (${c})`)
    .join(' · ');
}

function resolveUnderRoot(root: string, rel: string): string {
  const cleaned = rel.replace(/\\/g, '/').replace(/^\/+/, '');
  const abs = path.resolve(root, cleaned);
  const rootResolved = path.resolve(root);
  if (!abs.startsWith(rootResolved + path.sep) && abs !== rootResolved) {
    throw new Error('Path escapes repository root');
  }
  return abs;
}

export type FetchUnzipResult = {
  tempDir: string;
  extractedRoot: string;
};

async function readBodyWithCap(res: Response, maxBytes: number): Promise<Buffer> {
  if (!res.body) {
    const ab = await res.arrayBuffer();
    if (ab.byteLength > maxBytes) throw new Error(`Archive too large (max ${maxBytes} bytes)`);
    return Buffer.from(ab);
  }
  const reader = res.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.length;
      if (total > maxBytes) throw new Error(`Archive too large (max ${maxBytes} bytes)`);
      chunks.push(Buffer.from(value));
    }
  }
  return Buffer.concat(chunks);
}

export async function fetchAndUnzipGithubRepo(
  parsed: ParsedGithub,
  opts: {
    ref?: string;
    token?: string;
    timeoutMs?: number;
    maxZipBytes?: number;
    sessionId: string;
  }
): Promise<FetchUnzipResult> {
  const ref = opts.ref ?? 'HEAD';
  const timeoutMs = opts.timeoutMs ?? 60_000;
  const maxZipBytes = opts.maxZipBytes ?? 25 * 1024 * 1024;
  const token = opts.token?.trim();

  const apiUrl = `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/zipball/${ref}`;
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(apiUrl, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        'User-Agent': 'LUNA-ingest',
      },
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(
        `GitHub archive failed: ${res.status} ${res.statusText}${text ? ` — ${text.slice(0, 240)}` : ''}`
      );
    }
    const len = res.headers.get('content-length');
    if (len && Number.parseInt(len, 10) > maxZipBytes) {
      throw new Error(`Archive too large (${len} bytes; max ${maxZipBytes})`);
    }
    const buf = await readBodyWithCap(res, maxZipBytes);
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), `luna-${opts.sessionId.slice(0, 8)}-`));
    const zip = new AdmZip(buf);
    zip.extractAllTo(tempDir, true);
    const entries = fs.readdirSync(tempDir);
    if (entries.length === 0) throw new Error('Empty archive');
    const extractedRoot = path.join(tempDir, entries[0]);
    if (!fs.statSync(extractedRoot).isDirectory()) {
      throw new Error('Unexpected archive layout');
    }
    return { tempDir, extractedRoot };
  } finally {
    clearTimeout(t);
  }
}

export function removeTempDir(dir: string | null) {
  if (!dir) return;
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch (e) {
    console.warn('[repoIngest] cleanup failed', dir, e);
  }
}

export type DiscoverResult = {
  analysisRelPath: string;
  content: string;
  via: 'override' | 'llm' | 'fallback';
  /** File discovery stats (override skips triage manifest). */
  stats: { totalCandidates: number; manifestPaths: number };
  /** All repo-relative source paths discovered (same extensions as triage). */
  allCandidatePaths: string[];
};

export type DiscoverOpts = {
  extractedRoot: string;
  /** Return raw JSON object string from model (json_object format). */
  triageJson: (userPrompt: string) => Promise<string>;
  overridePath?: string | null;
  maxPreviewLines?: number;
  maxManifestFiles?: number;
  listMaxFiles?: number;
  maxFileBytes?: number;
};

export async function discoverTargetFile(opts: DiscoverOpts): Promise<DiscoverResult> {
  const override = opts.overridePath?.trim();
  if (override) {
    const abs = resolveUnderRoot(opts.extractedRoot, override);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
      throw new Error(`LUNA_ANALYSIS_FILE not found: ${override}`);
    }
    const rel = path.relative(opts.extractedRoot, abs).split(path.sep).join('/');
    const allCandidatePaths = listCandidateFiles({
      rootDir: opts.extractedRoot,
      maxFiles: opts.listMaxFiles ?? 200,
      maxFileBytes: opts.maxFileBytes ?? 64 * 1024,
    });
    const mp = Math.min(allCandidatePaths.length, opts.maxManifestFiles ?? 40);
    return {
      analysisRelPath: rel,
      content: fs.readFileSync(abs, 'utf8'),
      via: 'override',
      stats: { totalCandidates: allCandidatePaths.length, manifestPaths: mp },
      allCandidatePaths,
    };
  }

  const allCandidates = listCandidateFiles({
    rootDir: opts.extractedRoot,
    maxFiles: opts.listMaxFiles ?? 200,
    maxFileBytes: opts.maxFileBytes ?? 64 * 1024,
  });
  if (allCandidates.length === 0) {
    throw new Error('No suitable source files found in repository (try LUNA_ANALYSIS_FILE)');
  }

  const manifestCap = opts.maxManifestFiles ?? 40;
  const manifestPaths = allCandidates.slice(0, manifestCap);
  const statsBase = { totalCandidates: allCandidates.length, manifestPaths: manifestPaths.length };
  const maxLines = opts.maxPreviewLines ?? 25;

  const manifest = manifestPaths.map((p) => {
    const abs = path.join(opts.extractedRoot, p);
    const text = fs.readFileSync(abs, 'utf8');
    const lines = text.split(/\r?\n/).slice(0, maxLines).join('\n');
    return { path: p, preview: lines };
  });

  let chosen: string | null = null;
  try {
    const prompt = `You are helping pick one source file for a code-review teaching mission.
Candidates (path and first lines of each file):
${JSON.stringify(manifest)}

Which single file is most likely to contain a substantive logic or correctness bug (not just config or boilerplate)?
Return JSON only: {"path":"<must match a path from candidates exactly>","reason":"one short phrase"}`;
    const raw = await opts.triageJson(prompt);
    const parsed = JSON.parse(raw || '{}') as { path?: string };
    const p = typeof parsed.path === 'string' ? parsed.path.trim() : '';
    if (p && allCandidates.includes(p)) chosen = p;
  } catch {
    chosen = null;
  }

  if (!chosen) {
    let best = allCandidates[0];
    let bestSize = -1;
    for (const p of allCandidates) {
      const abs = path.join(opts.extractedRoot, p);
      try {
        const st = fs.statSync(abs);
        if (st.size > bestSize) {
          bestSize = st.size;
          best = p;
        }
      } catch {
        /* skip */
      }
    }
    const abs = path.join(opts.extractedRoot, best);
    return {
      analysisRelPath: best,
      content: fs.readFileSync(abs, 'utf8'),
      via: 'fallback',
      stats: statsBase,
      allCandidatePaths: allCandidates,
    };
  }

  const absChosen = path.join(opts.extractedRoot, chosen);
  return {
    analysisRelPath: chosen,
    content: fs.readFileSync(absChosen, 'utf8'),
    via: 'llm',
    stats: statsBase,
    allCandidatePaths: allCandidates,
  };
}

export function truncateForModel(
  text: string,
  maxChars: number
): { text: string; truncated: boolean } {
  if (text.length <= maxChars) return { text, truncated: false };
  const budget = maxChars - 120;
  const half = Math.floor(budget / 2);
  const head = text.slice(0, half);
  const tail = text.slice(-half);
  const omitted = text.length - head.length - tail.length;
  return {
    text: `${head}\n\n/* --- LUNA_TRUNCATED: ${omitted} characters omitted from middle --- */\n\n${tail}`,
    truncated: true,
  };
}
