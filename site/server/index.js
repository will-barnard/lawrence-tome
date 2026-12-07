// Server code specific to Lawrence's site, loaded by core/server/site-ext.js
// after the core routers. Everything here is mounted under /api/site/* (public)
// or /api/admin/site/* (behind core's requireUser + CSRF check).
import { newsletterRouter } from './newsletter.js';
import { commerceRouter } from './commerce.js';

export async function register(app) {
  app.use(newsletterRouter);
  app.use(commerceRouter);
}
