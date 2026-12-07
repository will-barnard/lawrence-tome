-- Email list. The list lives here, not in a mailing service, so Lawrence
-- owns it and can switch senders (SES, Brevo, Postmark…) without an export.

CREATE TABLE subscribers (
  id serial PRIMARY KEY,
  email text NOT NULL,
  first_name text NOT NULL DEFAULT '',
  last_name text NOT NULL DEFAULT '',
  -- pending: waiting on a confirmation click (double opt-in, once sending exists)
  -- bounced / complained: set from provider webhooks; never mailed again
  status text NOT NULL DEFAULT 'subscribed'
    CHECK (status IN ('pending', 'subscribed', 'unsubscribed', 'bounced', 'complained')),
  source text NOT NULL DEFAULT '',
  -- Random, per subscriber, so an unsubscribe link can't be guessed for
  -- someone else's address.
  unsubscribe_token text NOT NULL UNIQUE,
  confirm_token text UNIQUE,
  consent_ip text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  unsubscribed_at timestamptz
);
CREATE UNIQUE INDEX subscribers_email_lower ON subscribers (lower(email));
CREATE INDEX subscribers_status ON subscribers (status);

-- Sending is NOT BUILT YET (see site/server/email/index.js). The shape is
-- settled so the admin "send" screen and a provider adapter can land
-- without another migration.
CREATE TABLE newsletter_campaigns (
  id serial PRIMARY KEY,
  subject text NOT NULL,
  body_html text NOT NULL DEFAULT '',
  body_text text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sending', 'sent', 'failed')),
  provider text,
  recipient_count int,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);

-- One row per recipient per campaign: a send that dies halfway resumes by
-- skipping rows already marked sent, instead of mailing everyone twice.
CREATE TABLE newsletter_deliveries (
  campaign_id int NOT NULL REFERENCES newsletter_campaigns(id) ON DELETE CASCADE,
  subscriber_id int NOT NULL REFERENCES subscribers(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed', 'bounced', 'complained')),
  provider_message_id text,
  error text,
  sent_at timestamptz,
  PRIMARY KEY (campaign_id, subscriber_id)
);
