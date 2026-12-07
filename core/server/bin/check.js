#!/usr/bin/env node
// npm run check                  build, boot from site/seed.json (no database),
//                                request every page and everything they link to
// npm run check -- --no-build    reuse an existing dist/
// npm run check -- --json        print the result as JSON on stdout
//
// Exit code 0 = no failures (warnings are fine), 1 = something failed.
// This is the gate dry-dock's validator runs and the smoke test a human runs
// before calling a change done. The crawl mirrors proof's server/checks/crawl.js
// so the two agree about what "works" means.
import fs from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { ROOT } from '../config.js';

const args = new Set(process.argv.slice(2));
const asJson = args.has('--json');
const items = [];
const add = (status, label, detail) => items.push({ status, label, ...(detail ? { detail } : {}) });
const log = (...m) => { if (!asJson) console.log(...m); };

// ── helpers ─────────────────────────────────────────────────────────────

function run(cmd, cmdArgs, opts = {}) {
  return new Promise((resolve) => {
    const child = spawn(cmd, cmdArgs, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], ...opts });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('error', (err) => resolve({ code: 1, out: String(err) }));
    child.on('close', (code) => resolve({ code, out }));
  });
}

const tail = (s, n = 40) => s.trim().split('\n').slice(-n).join('\n');

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => resolve(port)); });
  });
}

async function pool(list, n, fn) {
  const results = new Array(list.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => {
    while (i < list.length) { const k = i++; results[k] = await fn(list[k]); }
  }));
  return results;
}

async function blockTypes() {
  const types = new Set();
  for (const dir of ['core/blocks', 'site/blocks']) {
    let names = [];
    try { names = await fs.readdir(path.join(ROOT, dir)); } catch { continue; }
    for (const name of names) {
      try { await fs.access(path.join(ROOT, dir, name, 'schema.js')); types.add(name); } catch { /* not a block */ }
    }
  }
  return types;
}

// ── 1. seed.json ────────────────────────────────────────────────────────

async function checkSeed() {
  let seed;
  try { seed = JSON.parse(await fs.readFile(path.join(ROOT, 'site/seed.json'), 'utf8')); } catch (err) {
    add('fail', 'site/seed.json is missing or not valid JSON', err.message);
    return null;
  }
  const pages = Array.isArray(seed.pages) ? seed.pages : [];
  if (!pages.some((p) => p.path === '/')) add('fail', 'seed.json has no home page (path "/")');
  const seen = new Map();
  for (const p of pages) seen.set(p.path, (seen.get(p.path) || 0) + 1);
  const dupes = [...seen].filter(([, n]) => n > 1).map(([p]) => p);
  if (dupes.length) add('fail', 'Duplicate page paths in seed.json', dupes.join('\n'));

  const known = await blockTypes();
  const unknown = [];
  let placeholders = 0;
  for (const p of pages) {
    (p.blocks || []).forEach((b, i) => {
      if (b.type === 'placeholder') placeholders++;
      if (!known.has(b.type)) unknown.push(`${p.path} block ${i}: "${b.type}"`);
    });
  }
  if (unknown.length) add('fail', `${unknown.length} block(s) in seed.json have no block folder`, `They'd render as placeholders. Missing folders (core/blocks or site/blocks):\n${unknown.join('\n')}`);
  else add('pass', `seed.json: ${pages.length} pages, every block type exists`);
  if (placeholders) add('warn', `${placeholders} section(s) are still "Imported content" placeholders`);

  const mediaIds = new Set((seed.media || []).map((m) => m.id));
  const missing = [];
  for (const m of seed.media || []) {
    if (!m.file) continue;
    try { await fs.access(path.join(ROOT, 'site/seed-media', m.file)); } catch { missing.push(m.file); }
  }
  if (missing.length) add('fail', `${missing.length} media file(s) listed in seed.json are missing from site/seed-media`, missing.slice(0, 20).join('\n'));
  return { seed, pages: pages.filter((p) => p.status !== 'draft'), mediaIds };
}

// ── 2. build ────────────────────────────────────────────────────────────

async function build() {
  if (args.has('--no-build')) {
    try { await fs.access(path.join(ROOT, 'dist/server')); add('pass', 'Using existing dist/ (--no-build)'); return true; } catch {
      add('fail', '--no-build given but there is no dist/; run without it');
      return false;
    }
  }
  log('building…');
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const { code, out } = await run(npm, ['run', 'build', '--silent']);
  if (code !== 0) { add('fail', 'npm run build failed', tail(out)); return false; }
  add('pass', 'Build succeeded');
  return true;
}

// ── 3. boot in preview mode ─────────────────────────────────────────────

async function boot() {
  const port = await freePort();
  // A clean environment, like proof gives its sites: a stray BREW_BUCKET_URL
  // or DATABASE_URL in the caller's shell must not reach the server.
  const env = { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR, LANG: process.env.LANG, NODE_ENV: 'production', PORT: String(port), SITE_PREVIEW_SEED: '1', MEDIA_DRIVER: 'local', COOKIE_SECURE: '0' };
  for (const k of Object.keys(env)) if (env[k] === undefined) delete env[k];
  const child = spawn(process.execPath, ['core/server/index.js'], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  // Anything on stderr counts. Vue's SSR reports a throwing component as a
  // bare stack trace (no [error] prefix) and still answers 200 with the
  // section left empty, so stderr is the only reliable signal.
  const state = { out: '', stderr: '', exited: null };
  child.stdout.on('data', (d) => { state.out += d; });
  child.stderr.on('data', (d) => { state.out += d; state.stderr += d; });
  child.on('exit', (code) => { state.exited = code; });

  const base = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 30e3;
  while (Date.now() < deadline) {
    if (state.exited !== null) break;
    try { const r = await fetch(`${base}/healthz`); if (r.ok) return { child, base, state }; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  child.kill('SIGTERM');
  add('fail', state.exited !== null ? `The server exited on boot (code ${state.exited})` : 'The server didn\'t answer /healthz within 30 s', tail(state.out));
  return null;
}

// ── 4. crawl ────────────────────────────────────────────────────────────

const TAG_RE = /<(a|img|link|script|source|iframe)\b([^>]*)>/gi;
const ATTR_RE = /\b(href|src|srcset)\s*=\s*("([^"]*)"|'([^']*)')/gi;
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

function extractRefs(html) {
  const out = [];
  for (const [, tag, attrs] of html.matchAll(TAG_RE)) {
    for (const m of attrs.matchAll(ATTR_RE)) {
      const attr = m[1].toLowerCase();
      const raw = decode(m[3] ?? m[4] ?? '');
      const urls = attr === 'srcset' ? raw.split(',').map((s) => s.trim().split(/\s+/)[0]) : [raw];
      for (const u of urls) if (u) out.push({ tag: tag.toLowerCase(), url: u });
    }
  }
  return out;
}

async function fetchFollow(base, p, hops = 4) {
  let url = base + p;
  const chain = [];
  for (let i = 0; i <= hops; i++) {
    const res = await fetch(url, { redirect: 'manual' });
    const loc = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && loc) {
      const next = new URL(loc, url);
      chain.push(`${res.status} → ${next.pathname}`);
      await res.arrayBuffer().catch(() => {});
      if (next.origin !== new URL(base).origin) return { status: res.status, external: true, chain };
      url = next.href;
      continue;
    }
    return { status: res.status, type: res.headers.get('content-type') || '', res, chain };
  }
  return { status: 310, chain, loop: true };
}

async function crawl(base, { seed, pages }) {
  const origin = new URL(base).origin;
  const refs = new Map();
  const remoteImages = new Set();
  const failed = [];

  await pool(pages, 4, async (p) => {
    const r = await fetchFollow(base, p.path);
    if (r.status !== 200) { failed.push(`${p.path} → ${r.status}${r.chain.length ? ` via ${r.chain.join(', ')}` : ''}`); await r.res?.arrayBuffer().catch(() => {}); return; }
    const html = await r.res.text();
    if (!html.includes('data-sp-block')) failed.push(`${p.path} → 200 but no blocks rendered`);
    for (const ref of extractRefs(html)) {
      if (/^(#|mailto:|tel:|javascript:|data:|sms:)/i.test(ref.url)) continue;
      let abs;
      try { abs = new URL(ref.url, base + p.path); } catch { continue; }
      if (abs.origin !== origin) { if (ref.tag === 'img' || ref.tag === 'source') remoteImages.add(abs.href); continue; }
      const key = abs.pathname + abs.search;
      const kind = ref.tag === 'a' ? 'link' : ref.tag === 'img' || ref.tag === 'source' || key.startsWith('/media/') ? 'image' : 'asset';
      if (!refs.has(key)) refs.set(key, { kind, from: new Set() });
      refs.get(key).from.add(p.path);
    }
  });
  if (failed.length) add('fail', `${failed.length} of ${pages.length} pages failed`, failed.join('\n'));
  else add('pass', `All ${pages.length} pages render (200, blocks present)`);

  const pagePaths = new Set(pages.map((p) => p.path));
  const toCheck = [...refs.entries()].filter(([k]) => !pagePaths.has(k.split('?')[0]));
  const results = await pool(toCheck, 6, async ([key, info]) => {
    const r = await fetchFollow(base, key);
    let bad = r.status >= 400 || r.loop;
    if (!bad && info.kind === 'image' && r.type && !r.type.startsWith('image/')) bad = true;
    await r.res?.arrayBuffer().catch(() => {});
    return { key, info, r, bad };
  });
  const broken = { link: [], image: [], asset: [] };
  for (const { key, info, r, bad } of results) {
    if (bad) broken[info.kind].push(`${key} → ${r.loop ? 'redirect loop' : r.status}  [on ${[...info.from].slice(0, 3).join(', ')}${info.from.size > 3 ? '…' : ''}]`);
  }
  for (const [kind, label] of [['link', 'internal link'], ['image', 'image'], ['asset', 'script/style asset']]) {
    if (broken[kind].length) add('fail', `${broken[kind].length} broken ${label}${broken[kind].length === 1 ? '' : 's'}`, broken[kind].join('\n'));
  }
  if (!broken.link.length && !broken.image.length && !broken.asset.length) add('pass', `Links, images and assets OK (${results.length} checked)`);
  if (remoteImages.size) add('warn', `${remoteImages.size} image${remoteImages.size === 1 ? ' loads' : 's load'} from another site`, [...remoteImages].slice(0, 15).join('\n'));

  const redirects = seed.redirects || [];
  if (redirects.length) {
    const bad = [];
    await pool(redirects, 4, async (rd) => {
      const res = await fetch(base + rd.from, { redirect: 'manual' });
      const loc = res.headers.get('location');
      await res.arrayBuffer().catch(() => {});
      const to = loc ? new URL(loc, base).pathname : null;
      if (res.status < 300 || res.status >= 400 || to !== rd.to) bad.push(`${rd.from} → expected ${rd.to}, got ${res.status}${to ? ` ${to}` : ''}`);
    });
    if (bad.length) add('fail', `${bad.length} of ${redirects.length} redirects wrong`, bad.join('\n'));
    else add('pass', `Redirects OK (${redirects.length})`);
  }

  const miss = await fetch(`${base}/__check-${Date.now()}-does-not-exist`);
  await miss.arrayBuffer().catch(() => {});
  if (miss.status !== 404) add('fail', `Unknown paths return ${miss.status}, not 404`);

  const sm = await fetch(`${base}/sitemap.xml`);
  await sm.arrayBuffer().catch(() => {});
  if (!sm.ok) add('fail', `sitemap.xml returned ${sm.status}`);
}

// ── main ────────────────────────────────────────────────────────────────

let server = null;
try {
  const seedInfo = await checkSeed();
  if (seedInfo && (await build())) {
    server = await boot();
    if (server) {
      log('crawling…');
      const bootNoise = server.state.stderr.length;
      await crawl(server.base, seedInfo);
      // Give late log lines from the last requests a moment to arrive.
      await new Promise((r) => setTimeout(r, 200));
      if (bootNoise) add('warn', 'The server wrote to stderr while booting', tail(server.state.stderr.slice(0, bootNoise), 15));
      const during = server.state.stderr.slice(bootNoise).trim();
      if (during) {
        const errs = during.split('\n').filter((l) => l.trim() && !/^\s+at /.test(l));
        add('fail', 'The server logged errors during the crawl (a block may have thrown while rendering)', tail(errs.join('\n'), 30));
      }
    }
  }
} catch (err) {
  add('fail', 'The check itself crashed', err.stack || String(err));
} finally {
  server?.child.kill('SIGTERM');
}

const failures = items.filter((i) => i.status === 'fail').length;
if (asJson) {
  console.log(JSON.stringify({ ok: failures === 0, items }, null, 2));
} else {
  for (const i of items) {
    console.log(`${i.status.toUpperCase().padEnd(4)}  ${i.label}`);
    if (i.detail && i.status !== 'pass') console.log(i.detail.split('\n').map((l) => `      ${l}`).join('\n'));
  }
  console.log(failures ? `\n${failures} check(s) failed.` : '\nAll checks passed.');
}
process.exitCode = failures ? 1 : 0;
