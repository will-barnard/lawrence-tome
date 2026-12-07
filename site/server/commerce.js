import express from 'express';

// Stripe checkout — NOT BUILT YET (seam only).
//
// Kept open on purpose so it can land without restructuring:
//   - The webhook must verify Stripe's signature against the *raw* body.
//     Core mounts no global body parser, so mount express.raw({ type:
//     'application/json' }) on the webhook route alone, here, and it works.
//   - Products/prices: keep Stripe price IDs editable in the admin (a
//     settings row), not in env vars, so Lawrence can add an item without a
//     deploy. Secret + webhook keys are env: STRIPE_SECRET_KEY and
//     STRIPE_WEBHOOK_SECRET, set as *targeted* vars on the `web` service in
//     Beachhead (they're never referenced as ${VAR} in compose).
//   - Use Stripe Checkout (hosted page) rather than Elements: no card data
//     ever touches this server, which keeps PCI scope to SAQ A.
//
// No migration yet: what's for sale (show tickets, merch, "support the
// King") decides the tables, and a migration on the stateful Postgres can't
// be taken back cleanly once it has run in production.
export const commerceRouter = express.Router();

const notBuilt = (req, res) => res.status(501).json({ error: 'Checkout is not built yet.' });

commerceRouter.post('/api/site/checkout', notBuilt);
commerceRouter.post('/api/site/stripe/webhook', notBuilt);
commerceRouter.all(['/api/admin/site/commerce', '/api/admin/site/commerce/*'], notBuilt);
