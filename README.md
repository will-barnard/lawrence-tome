# lawrence-tome

Rebuilt by [site-press](https://github.com/will-barnard) from https://lawrencetome.com. One Node service (server-rendered Vue 3 + Express) plus Postgres, with a small admin at `/admin` for editing page content.

## Layout

```
core/          vendored lite CMS — don't edit; upgrade by re-copying from site-press
  server/        Express: SSR, admin API, auth, media, forms, seed import
  client/        Vue: public renderer + /admin (client-only, lazy-loaded)
  blocks/        block library (component + schema each)
  shared/        schema validation shared by server, admin and site-press
site/          this site's own files — edit freely
  theme.css      design tokens captured from the original site
  blocks/        custom blocks generated for this site (x-*)
  seed.json      content imported on first boot
  seed-media/    images imported on first boot
site-press.json  where this came from (source URL, core version, job id)
AGENTS.md        conventions for changing this repo (read before editing)
```

The admin edits content inside blocks: text, images, links, list items, a section's background. It doesn't edit page layout. A block's admin form is generated from its `schema.js`, so a new block needs no admin code.

## Run it locally

```bash
npm install
npm run check             # build, boot from seed.json, request every page/link/image; exit 1 on failure
npm run preview:seed      # build + serve straight from site/seed.json, no database (admin disabled)
```

With a database:

```bash
DB_HOST=localhost DB_PASSWORD=… ADMIN_BOOTSTRAP_TOKEN=pick-one npm run build && npm start
# open /admin, enter the token, create the owner account
```

`npm run dev` (Vite, client only) + `npm run dev:server` (API on :3000) for working on blocks.

## Deploy on Beachhead

`beachhead.json` and `docker-compose.yml` are ready: `web` is public on port 3000, `postgres` is stateful, and both volumes have fixed names (`lawrence-tome-postgres`, `lawrence-tome-media`).

Global env vars (no Target Service), because compose reads them as `${VAR}`:

| Var | |
|---|---|
| `DB_PASSWORD` | required |
| `ADMIN_BOOTSTRAP_TOKEN` | needed once to create the owner at `/admin`; remove afterwards |
| `PUBLIC_URL` | `https://the-domain` — canonical tags, sitemap, og:image |
| `BREW_BUCKET_URL` / `BREW_BUCKET_KEY` | optional: store uploads in brew-bucket (`uploads/lawrence-tome/…`) instead of the local volume |

On first boot the server applies migrations and imports `site/seed.json` if there are no pages yet.

## Refresh content before launch

Clients keep editing the old site while you build. Re-run site-press, copy the new `site/seed.json` and `site/seed-media/` over these, then:

```bash
npm run seed -- --replace   # wipes pages + redirects, keeps users, media rows and form submissions
```

## Not built yet

- **Email for form submissions.** They're saved and listed under *Form submissions* in the admin.
- **Collections** (blog posts, events). Tables exist; `/api/collections` returns 501. Imported posts are ordinary pages.
- **Password reset by email.** An owner can add or remove users with a temporary password.
- **Image resizing.** Images are served at their imported size, with width/height set to prevent layout shift.

---

# Lawrence Tome — King of the River

Hand-built from the site-press template (core 0.2.0 + the `site-ext` patch
below), copying the layout of lawrencetome.com (Squarespace 7.1) as of
2026-12-06. All eight pages are in `site/seed.json`, including the unlinked
`/dcase-materials` page the River Parade button points to; old URLs are kept
as-is, so no redirects are needed.

## Before launch

1. **Pull the images off Squarespace.** The seed still loads every image from
   Squarespace's CDN, which disappears with the Squarespace plan. On a machine
   with normal internet:
   ```bash
   npm run media:import      # downloads ~115 images + 2 PDFs into site/seed-media, rewrites seed.json
   npm run check             # should no longer warn about remote images
   ```
   On a database that's already been seeded, follow with `npm run seed -- --replace`.
2. **Two videos need re-uploading.** "Shot by Tommy Trailmix" (top of /videos)
   and "Lawrence Tome at Cole’s Bar" were Squarespace-hosted videos with no
   YouTube copy. Their sections are in place but hidden until a YouTube/Vimeo
   link or an uploaded `/media/….mp4` is pasted in (each has an editor note).
3. Set `PUBLIC_URL=https://lawrencetome.com` and `ADMIN_BOOTSTRAP_TOKEN`
   (global env vars), deploy, create Lawrence's owner account at `/admin`,
   then remove the token.
4. Point DNS at Beachhead last; until then the old site keeps working.

## Site blocks (`site/blocks`)

| Block | Used for |
|---|---|
| `x-river-hero` | Full-width photo/dark band, optional heading (plain / yellow underline / cream box), curved bottom edge |
| `x-coord-marquee` | The coordinates drifting along a wave |
| `x-shows` | Shows list. Typed dates sort themselves: on/after today (Chicago) = upcoming, older = past |
| `x-video` | YouTube/Vimeo links or an uploaded .mp4, with credits |
| `x-newsletter` | Email sign-up → admin "Email list" |
| `x-feature` | Big heading + text + button beside a photo (plain / arched / bleeding off the edge), optional slanted edge |
| `x-photo-set` | Show name, date, credit + photo grid with a lightbox |
| `x-collage` | Large photos stepping down the page (River Parade) |

The home page's "Next Shows" and the Shows page each keep their own list —
add a new show to both. (Making it one list is what core's unbuilt
collections are for.)

## Email list

Sign-ups from the home page form go into Postgres (`subscribers`), and the
admin's **Email list** section can search, add, import, unsubscribe, delete
and export CSV. Each subscriber gets a private unsubscribe link at
`/api/site/newsletter/unsubscribe?t=…` (GET shows a button; POST also serves
one-click `List-Unsubscribe-Post`).

**Sending is not built.** `site/server/email/index.js` describes the adapter
and the provider options; `POST /api/admin/site/newsletter/send` returns 501
until one exists.

## Checkout (Stripe)

Not built; `site/server/commerce.js` holds the routes (501) and the decisions
already made (hosted Checkout, raw-body webhook, price IDs edited in the
admin). No tables yet, on purpose.

## Core patches

`core/` is site-press's shared CMS (0.2.0). This repo carries two marked
patches on top of it — search for `site-ext patch` / `editor-preview patch`.
Keep them when upgrading core, or better, move them into site-press so every
client site gets them.

- **site-ext** — lets `site/` add server code: `core/server/site-ext.js`
  (new) loads `site/server/index.js`; `core/server/index.js` mounts it before
  the `/api` 404; `core/server/db.js` also runs `site/server/migrations/*.sql`
  (recorded as `site/<file>`); `core/client/admin/AdminRoot.vue` adds nav
  sections from `site/admin/index.js`.
- **editor-preview** — split-screen page editor with a live preview:
  - `core/client/admin/PageEditor.vue` (rewritten): sections on the left, the
    real page in an iframe on the right (desktop/phone), click a section in
    the preview to edit it, unsaved-changes guard, Cmd/Ctrl+S.
  - `core/client/pages/PublicPage.vue`: with `?live=1` inside a same-origin
    iframe it renders whatever the editor posts, and makes links/forms inert.
  - `core/client/admin/FieldInput.vue`: shows field hints; long lists fold to
    one-line summaries.
  - `core/server/routes/admin.js`: `GET /api/admin/pages/:id/revisions/:rev`,
    so History loads an old version into the preview instead of saving it.
  - Behaviour fix: a live page has no "Save draft" any more. Core keeps one
    status per page, so saving a live page as a draft took it off the site;
    unpublishing is now its own confirmed action.
