import crypto from 'node:crypto';
import express from 'express';
import { config } from '../../core/server/config.js';
import { query } from '../../core/server/db.js';
import { rateLimit, requireUser } from '../../core/server/auth.js';
import { providerStatus } from './email/index.js';

// Email list: public sign-up + unsubscribe, and the admin's list management.
// Sending is a separate, unbuilt piece (./email/index.js).
export const newsletterRouter = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STATUSES = ['pending', 'subscribed', 'unsubscribed', 'bounced', 'complained'];
const token = () => crypto.randomBytes(24).toString('base64url');
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, n);
const bad = (message, status = 422) => Object.assign(new Error(message), { status });

// Preview mode (npm run check / preview:seed) has no database.
function needDb(req, res, next) {
  if (config.preview) return res.status(503).json({ error: 'Sign-ups are off in this preview.' });
  next();
}

// Insert or refresh one subscriber. Someone signing up again after
// unsubscribing is asking to be back on, so they're resubscribed; a bounced
// or complained address stays put — mailing it again hurts deliverability
// for everyone else on the list.
async function upsert({ email, firstName = '', lastName = '', source = '', ip = null }) {
  const { rows } = await query(
    `INSERT INTO subscribers (email, first_name, last_name, source, consent_ip, unsubscribe_token, confirmed_at)
     VALUES ($1, $2, $3, $4, $5, $6, now())
     ON CONFLICT ((lower(email))) DO UPDATE SET
       first_name = COALESCE(NULLIF(EXCLUDED.first_name, ''), subscribers.first_name),
       last_name = COALESCE(NULLIF(EXCLUDED.last_name, ''), subscribers.last_name),
       status = CASE WHEN subscribers.status IN ('bounced', 'complained') THEN subscribers.status ELSE 'subscribed' END,
       unsubscribed_at = CASE WHEN subscribers.status IN ('bounced', 'complained') THEN subscribers.unsubscribed_at ELSE NULL END,
       updated_at = now()
     RETURNING (xmax = 0) AS inserted`,
    [email, firstName, lastName, source, ip, token()],
  );
  return rows[0].inserted;
}

// ── public ───────────────────────────────────────────────────────────────

const signupLimiter = rateLimit({ windowMs: 10 * 60e3, max: 5 });

newsletterRouter.post('/api/site/newsletter', needDb, express.json({ limit: '16kb' }), signupLimiter, async (req, res, next) => {
  try {
    const b = req.body || {};
    // Honeypot filled in: answer like a success so the bot moves on.
    if (b._hp) return res.json({ ok: true });
    const email = clean(b.email, 254).toLowerCase();
    if (!EMAIL_RE.test(email)) throw bad('That doesn’t look like an email address.');
    // Single opt-in for now: there's no sender to deliver a confirmation
    // email yet. Once there is, insert as 'pending' and mail a confirm link.
    await upsert({ email, firstName: clean(b.firstName, 100), lastName: clean(b.lastName, 100), source: clean(b.source, 200) || 'website', ip: req.ip });
    // Same answer for new and existing addresses: the form must not reveal
    // who is already on the list.
    res.json({ ok: true });
  } catch (err) { next(err); }
});

const page = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title>
<style>body{font-family:'Cormorant Garamond',Georgia,serif;background:#f4f3e8;color:#212e21;display:grid;place-items:center;min-height:100vh;margin:0;font-size:20px;text-align:center;padding:1rem}
button{font:inherit;background:#000;color:#f4f3e8;border:0;border-radius:50%;padding:.9em 1.6em;cursor:pointer}a{color:inherit}</style></head><body><main>${body}</main></body></html>`;

// GET only shows a button. Mail scanners follow links to check them, and a
// GET that unsubscribed would silently remove people who never clicked.
newsletterRouter.get('/api/site/newsletter/unsubscribe', (req, res) => {
  const t = clean(req.query.t, 100).replace(/[^\w-]/g, '');
  res.type('html').send(page('Unsubscribe', t
    ? `<p>Unsubscribe from Lawrence Tome’s email list?</p><form method="post" action="/api/site/newsletter/unsubscribe?t=${t}"><button type="submit">Unsubscribe</button></form>`
    : '<p>This unsubscribe link is incomplete.</p><p><a href="/">Back to the site</a></p>'));
});

// POST is also the RFC 8058 one-click target (List-Unsubscribe-Post), which
// mail apps call directly, so it needs no body and no CSRF header.
newsletterRouter.post('/api/site/newsletter/unsubscribe', needDb, async (req, res, next) => {
  try {
    const t = clean(req.query.t, 100);
    if (t) {
      await query(
        `UPDATE subscribers SET status = 'unsubscribed', unsubscribed_at = now(), updated_at = now()
          WHERE unsubscribe_token = $1 AND status IN ('pending', 'subscribed')`,
        [t],
      );
    }
    // Same page whether or not the token matched, as with sign-up.
    res.type('html').send(page('Unsubscribed', '<p>You’re unsubscribed.</p><p><a href="/">Back to the site</a></p>'));
  } catch (err) { next(err); }
});

// ── admin (core already requires a session + CSRF header on /api/admin) ──

const admin = express.Router();
// Scoped to the path: an unscoped use() here would run for every request that
// falls through this router, public pages included.
admin.use('/api/admin/site', requireUser());
const json = express.json({ limit: '2mb' });

admin.get('/api/admin/site/subscribers', async (req, res, next) => {
  try {
    const status = STATUSES.includes(req.query.status) ? req.query.status : null;
    const q = clean(req.query.q, 100);
    const params = [];
    const where = [];
    if (status) { params.push(status); where.push(`status = $${params.length}`); }
    if (q) { params.push(`%${q.replace(/[%_\\]/g, '\\$&')}%`); where.push(`(email ILIKE $${params.length} OR first_name ILIKE $${params.length} OR last_name ILIKE $${params.length})`); }
    const rows = (await query(
      `SELECT id, email, first_name, last_name, status, source, created_at, unsubscribed_at
         FROM subscribers ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
        ORDER BY created_at DESC LIMIT 5000`,
      params,
    )).rows;
    const counts = Object.fromEntries((await query('SELECT status, count(*)::int AS n FROM subscribers GROUP BY status')).rows.map((r) => [r.status, r.n]));
    res.json({ rows, counts, sending: providerStatus() });
  } catch (err) { next(err); }
});

// Spreadsheet apps execute cells that start with = + - @; prefix them so an
// address typed into the public form can't become a formula on export.
const csvCell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

admin.get('/api/admin/site/subscribers.csv', async (req, res, next) => {
  try {
    const status = STATUSES.includes(req.query.status) ? req.query.status : null;
    const { rows } = await query(
      `SELECT email, first_name, last_name, status, source, created_at FROM subscribers ${status ? 'WHERE status = $1' : ''} ORDER BY created_at`,
      status ? [status] : [],
    );
    const lines = [['email', 'first_name', 'last_name', 'status', 'source', 'signed_up'].join(',')];
    for (const r of rows) lines.push([r.email, r.first_name, r.last_name, r.status, r.source, new Date(r.created_at).toISOString()].map(csvCell).join(','));
    res.set('content-disposition', `attachment; filename="email-list-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.type('text/csv').send(`${lines.join('\n')}\n`);
  } catch (err) { next(err); }
});

// Add one person, or import many: { csv: "email,first,last\n…" }. Import is
// for bringing over a list kept elsewhere — only add people who agreed to
// hear from Lawrence.
admin.post('/api/admin/site/subscribers', json, async (req, res, next) => {
  try {
    const b = req.body || {};
    if (typeof b.csv === 'string') {
      let added = 0; let updated = 0; const skipped = [];
      const lines = b.csv.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      for (const [i, line] of lines.entries()) {
        const [rawEmail, first = '', last = ''] = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        const email = clean(rawEmail, 254).toLowerCase();
        if (i === 0 && email === 'email') continue; // header row
        if (!EMAIL_RE.test(email)) { skipped.push(`line ${i + 1}: ${rawEmail || '(blank)'}`); continue; }
        if (await upsert({ email, firstName: clean(first, 100), lastName: clean(last, 100), source: 'import' })) added++; else updated++;
      }
      return res.json({ added, updated, skipped });
    }
    const email = clean(b.email, 254).toLowerCase();
    if (!EMAIL_RE.test(email)) throw bad('That doesn’t look like an email address.');
    const inserted = await upsert({ email, firstName: clean(b.firstName, 100), lastName: clean(b.lastName, 100), source: 'admin' });
    res.status(inserted ? 201 : 200).json({ ok: true, inserted });
  } catch (err) { next(err); }
});

admin.patch('/api/admin/site/subscribers/:id', json, async (req, res, next) => {
  try {
    const status = req.body?.status;
    // Admins can only toggle in/out; bounced and complained come from the
    // provider and shouldn't be overridden by hand.
    if (!['subscribed', 'unsubscribed'].includes(status)) throw bad('Status must be subscribed or unsubscribed.');
    const { rowCount } = await query(
      `UPDATE subscribers SET status = $1, updated_at = now(),
              unsubscribed_at = CASE WHEN $1 = 'unsubscribed' THEN now() ELSE NULL END
        WHERE id = $2`,
      [status, Number(req.params.id)],
    );
    if (!rowCount) throw bad('Subscriber not found.', 404);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// Hard delete, for "remove all my data" requests. Unsubscribing is the
// normal way off the list and keeps the address from being re-imported
// by accident.
admin.delete('/api/admin/site/subscribers/:id', async (req, res, next) => {
  try {
    const { rowCount } = await query('DELETE FROM subscribers WHERE id = $1', [Number(req.params.id)]);
    if (!rowCount) throw bad('Subscriber not found.', 404);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

admin.get('/api/admin/site/newsletter/status', (req, res) => res.json(providerStatus()));

// NOT BUILT YET: composing and sending a campaign. Needs a provider adapter
// (./email/index.js); the tables are in migrations/001_newsletter.sql.
admin.post('/api/admin/site/newsletter/send', (req, res) => {
  res.status(501).json({ error: `Sending isn't built yet. ${providerStatus().reason}` });
});

newsletterRouter.use(admin);
