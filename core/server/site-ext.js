import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './config.js';

// site-ext patch (not in site-press core 0.2.0 — see AGENTS.md "Core patch").
//
// Lets a site add server code without forking core: if site/server/index.js
// exists it must export `register(app)`, called once at boot after the core
// routers are mounted. Missing file = no-op, so every other site-press site
// behaves exactly as before. Site migrations live in site/server/migrations
// and are applied by db.js.
export async function mountSiteServer(app) {
  const file = path.join(ROOT, 'site/server/index.js');
  try { await fs.access(file); } catch { return false; }
  const mod = await import(pathToFileURL(file).href);
  if (typeof mod.register !== 'function') {
    throw Object.assign(new Error('site/server/index.js must export register(app)'), { status: 500, config: true });
  }
  await mod.register(app);
  return true;
}
