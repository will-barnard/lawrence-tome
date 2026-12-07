#!/usr/bin/env node
// node site/scripts/import-squarespace-media.mjs [--dry-run]
//
// The seed points at Lawrence's images on Squarespace's CDN, which goes away
// when the Squarespace plan is cancelled. Run this once before launch, on a
// machine that can reach squarespace-cdn.com and lawrencetome.com:
//
//   1. downloads every images.squarespace-cdn.com image in site/seed.json
//      (a 2500px rendition, not the camera original) into site/seed-media/
//   2. downloads the lawrencetome.com/s/… PDFs linked from rich text
//   3. rewrites seed.json to the local /media/… addresses, with width/height,
//      and lists each file under seed.media so `npm run seed` imports it
//
// Safe to re-run: files already in seed-media are reused, local srcs skipped.
// Before launch on an already-seeded database: `npm run seed -- --replace`.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as imageSize } from '../../core/server/media/image-size.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SEED = path.join(ROOT, 'site/seed.json');
const OUT = path.join(ROOT, 'site/seed-media');
const dryRun = process.argv.includes('--dry-run');

const seed = JSON.parse(await fs.readFile(SEED, 'utf8'));
seed.media ||= [];
const known = new Map(seed.media.map((m) => [m.file, m]));
await fs.mkdir(OUT, { recursive: true });

// "…/content/v1/<site>/d1d5dd37-…/DJI_0072.jpg?format=1500w" → "d1d5dd37-dji-0072.jpg"
function fileNameFor(u) {
  const parts = u.pathname.split('/').filter(Boolean);
  const base = decodeURIComponent(parts.at(-1)).replace(/\+/g, ' ');
  const ext = path.extname(base).toLowerCase() || '.jpg';
  const stem = path.basename(base, path.extname(base)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'file';
  const tag = (parts.at(-2) || '').slice(0, 8).replace(/[^a-z0-9]/gi, '');
  return `${tag ? `${tag}-` : ''}${stem}${ext}`;
}

async function download(url, file) {
  const dest = path.join(OUT, file);
  try { return await fs.readFile(dest); } catch { /* not yet downloaded */ }
  if (dryRun) return null;
  const res = await fetch(url, { headers: { 'user-agent': 'site-press media import' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(dest, buf);
  return buf;
}

let images = 0; let files = 0; const failures = [];

// Every media value in the seed is an object with a string `src`.
async function walk(node) {
  if (Array.isArray(node)) { for (const n of node) await walk(n); return; }
  if (!node || typeof node !== 'object') return;
  if (typeof node.src === 'string' && node.src.includes('images.squarespace-cdn.com')) {
    const u = new URL(node.src);
    const file = fileNameFor(u);
    u.search = '?format=2500w';
    try {
      const buf = await download(u.href, file);
      if (buf) {
        const dim = imageSize(buf.subarray(0, 256 * 1024)) || {};
        node.src = `/media/${file}`;
        if (dim.width) { node.width = dim.width; node.height = dim.height; }
        if (!known.has(file)) {
          const entry = { id: file, file, alt: node.alt || '', width: dim.width || null, height: dim.height || null, mime: dim.mime || 'image/jpeg', size: buf.length };
          seed.media.push(entry);
          known.set(file, entry);
        }
      }
      images++;
    } catch (err) { failures.push(err.message); }
  }
  for (const [k, v] of Object.entries(node)) if (k !== 'src') await walk(v);
}
await walk(seed.pages);
await walk(seed.site);

// PDFs hosted by Squarespace under /s/, linked from rich text.
const PDF_RE = /https:\/\/(?:www\.)?lawrencetome\.com\/s\/[^"'<>\s]+\.pdf/gi;
for (const page of seed.pages) {
  for (const block of page.blocks || []) {
    for (const [key, val] of Object.entries(block.props || {})) {
      if (typeof val !== 'string' || !PDF_RE.test(val)) continue;
      PDF_RE.lastIndex = 0;
      let out = val;
      for (const href of new Set(val.match(PDF_RE))) {
        const file = fileNameFor(new URL(href));
        try {
          const buf = await download(href, file);
          if (buf) {
            out = out.split(href).join(`/media/${file}`);
            if (!known.has(file)) { const e = { id: file, file, alt: '', mime: 'application/pdf', size: buf.length }; seed.media.push(e); known.set(file, e); }
          }
          files++;
        } catch (err) { failures.push(err.message); }
      }
      block.props[key] = out;
    }
  }
}

if (!dryRun) await fs.writeFile(SEED, `${JSON.stringify(seed, null, 2)}\n`);
console.log(`${dryRun ? '[dry run] ' : ''}${images} image references, ${files} PDF links, ${seed.media.length} files in seed.media`);
if (failures.length) {
  console.error(`${failures.length} failed:\n  ${failures.join('\n  ')}`);
  process.exitCode = 1;
}
