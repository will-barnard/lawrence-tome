// Email sending — NOT BUILT YET.
//
// The list (subscribers table) works today: people sign up on the site and
// Lawrence can view, export and manage them in the admin. What's missing is
// a provider to actually send through. Lawrence's list will pass 100, which
// rules out Resend's free transactional tier (100/day); the candidates:
//
//   Amazon SES   ~$0.10 per 1,000 on à-la-carte pricing (new accounts start
//                on a plan with a higher per-email rate; switchable). Needs
//                domain verification + a request to leave the SES sandbox.
//                Cheapest, but we build the sending/unsubscribe/bounce bits.
//   Brevo        free up to 300 emails/day; past that the free plan makes you
//                re-queue the rest of a campaign the next day. API + SMTP.
//   Postmark     "broadcast" message stream, excellent deliverability, paid.
//
// An adapter is one function:
//
//   send({ to, subject, html, text, headers }) → { id }   // provider message id
//
// and every marketing email must carry, from the subscriber row:
//   List-Unsubscribe: <${PUBLIC_URL}/api/site/newsletter/unsubscribe?t=TOKEN>
//   List-Unsubscribe-Post: List-Unsubscribe=One-Click
// plus a visible unsubscribe link and a postal address (CAN-SPAM).
//
// Bounce/complaint webhooks should set subscribers.status to bounced /
// complained so those addresses are never mailed again.
//
// Until an adapter exists, providerStatus() reports why, and the admin's
// send endpoint returns 501 instead of pretending to send.

const name = (process.env.EMAIL_PROVIDER || '').trim().toLowerCase();

export function providerStatus() {
  if (!name) return { provider: null, ready: false, reason: 'No email provider is connected yet.' };
  return { provider: name, ready: false, reason: `EMAIL_PROVIDER is "${name}", but no adapter for it has been built yet.` };
}

export function emailProvider() {
  return null;
}
