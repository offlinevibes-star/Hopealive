# HopeAlive Supabase setup and deployment

The public website is a static GitHub Pages site. Browser code uses the Supabase project URL and publishable key only. **Never put a database password, service-role key, Supabase secret key or Turnstile secret in frontend files, GitHub Pages, or website settings.**

## Production safety

Treat the connected HopeAlive project as production. Take and verify an appropriate database backup and export both Storage buckets before applying schema changes. Do not run destructive tests against production. Apply changes first to a separate Supabase test project, confirm the schema and policies, deploy functions there, and run the automated and manual acceptance checks.

## Apply migrations in order

Use Supabase CLI in a trusted workstation or the Supabase SQL Editor, reviewing the SQL and current migration history first:

1. supabase/migrations/001_hopealive_cms.sql
2. supabase/migrations/002_media_library.sql
3. supabase/migrations/003_security_reliability.sql
4. supabase/migrations/004_media_metadata_audit.sql
5. supabase/migrations/005_media_operations_and_contact_limits.sql
6. supabase/migrations/006_policy_and_index_cleanup.sql
7. supabase/migrations/007_atomic_media_cleanup_claim.sql
8. supabase/migrations/008_atomic_media_reference_lock.sql
9. supabase/migrations/009_internal_media_rpc_and_audit_hardening.sql
10. supabase/migrations/010_two_step_sign_in_and_settings_audit.sql
11. supabase/migrations/011_hide_original_file_names.sql (read the paragraph about it below before running it)

Migration 004's administrator auth-event function uses corrected PostgreSQL dollar-quoting in this branch. Migration 005 is additive and:
- Adds media display-name, alt-text and pending-deletion metadata where absent, and creates media search/pagination indexes.
- Creates a private cleanup queue with retry status, attempt count and error details.
- Restricts direct browser deletion of media metadata; destructive cleanup is performed by the server-side media function.
- Adds administrator-only media integrity reporting, reference-aware delete requests and orphan cleanup requests.
- Replaces the posts read policy that used deprecated auth.role() with separate anonymous-published and authenticated-published/admin policies.
- Adds global, email and optional trusted-IP rate-limit keys using a service-role-only function.

Migration 007 adds an atomic, service-role-only cleanup-job claim. It prevents two concurrent admin requests from processing the same job and permits a stuck running job to be reclaimed only after the retry timeout.

Migration 008 closes the race between a new post/site-setting reference and a cleanup/visibility request. Content writes take a shared transaction-scoped advisory lock; media cleanup and visibility RPCs take the matching exclusive lock before checking references and committing the cleanup job or metadata switch. The visibility RPC also rejects an asset already marked pending deletion.

Migration 009 removes browser-role EXECUTE grants from the privileged media RPCs. The authenticated admin-media Edge Function verifies the user's identity and allow-list membership, then calls service-role-only RPCs using that verified actor UUID. Cleanup metadata finalization and visibility changes preserve the actor for the audit trigger. The admin login/logout event RPC now runs as SECURITY INVOKER with an RLS insert policy restricted to the signed-in administrator's own login/logout rows.

Migration 006 makes is_hopealive_admin() a SECURITY INVOKER helper backed by an RLS policy that lets an authenticated user read only their own admin allow-list row. It adds explicit deny policies for internal rate-limit/cleanup tables, consolidates post SELECT policies by role, and indexes the audit/cleanup foreign keys.

Migration 010 (run it in the SQL Editor; it stops without changing anything if it cannot do its job) makes the database enforce two-step sign-in for administrators who have switched it on, and records the old and new donation account and contact details in the activity log. It changes no data, can be run more than once, and works with both the previous and the current website code.

Migration 011 stops visitors from reading the original file names of photos and videos, because a file name can contain a child's name. Display names that were only a copy of the file name change to the photo's category; names typed by an administrator stay, and administrators still see and can search the file names. **Wait until the website version from pull request 13 has been live for at least 10 minutes.** Older copies of the page ask for every column and would show no photos. Afterwards, open the Gallery in a private window and check that the photos are there. If they are not, run `grant select on public.media_assets to anon;` to go back. The migration can be run more than once and does not depend on migration 010.

Do not re-run older migrations blindly. Confirm which versions have already been applied and inspect any SQL Editor-only changes before selecting the next migration. Take a backup before DDL changes.

## Administrator access

1. Invite administrators in Supabase Authentication → Users.
2. Add each invited user's exact Auth UUID to public.admin_users.
3. Do not enable public administrator sign-ups.
4. Enable **Leaked password protection** in Authentication password/security settings. The connected project advisor reported this was disabled during the review; it is a manual dashboard setting.
5. Restrict Auth redirect URLs to the production site, including https://offlinevibes-star.github.io/Hopealive/**.
6. Test an allow-listed admin, a signed-in non-admin and an anonymous visitor in the isolated environment.

Each administrator should then open Admin → Sign-in security and switch on two-step sign-in. Anyone who gets a new phone can add the account to it with the setup key they wrote down.

If someone has lost both the phone and the setup key, first confirm who is asking. Then, in the Supabase Dashboard under Authentication → Users, open that person and remove their MFA factors. If the dashboard does not offer this, delete the user there, invite them again and add their new UUID to public.admin_users.

The allow-list has RLS enabled. An authenticated user can read only their own membership row; the function is_hopealive_admin() uses invoker rights and returns only whether the current signed-in user is allow-listed. Do not grant browser roles insert, update or delete access to the allow-list.

## Deploy Edge Functions

**On a live website, set up the contact form's keys first**, in the order given in the next section. This version of contact-submit refuses every message until TURNSTILE_SECRET_KEY and RATE_LIMIT_SALT are set, so deploying it too early switches off a form that worked with an older version. Merging on GitHub does not deploy functions or run migrations.

After migrations 001–010 are applied in the target environment:

~~~sh
supabase functions deploy contact-submit --no-verify-jwt
supabase functions deploy admin-media
~~~

- contact-submit intentionally allows anonymous visitors and performs validation, Turnstile verification and rate limiting itself; it must have platform JWT verification disabled.
- admin-media requires an authenticated user JWT and performs its own auth.getUser() and is_hopealive_admin() checks before any service-role operation. Keep platform JWT verification enabled (the default).

The functions use the standard Supabase Edge Function environment variables for project URL, anon key and service-role key. Do not copy secrets into the repo or website.

## Contact form secrets and controls

Keep this order, so that the form works at every step:

1. In Cloudflare Turnstile, add a widget for offlinevibes-star.github.io. It gives a public site key and a secret key.
2. Enter the site key under Admin → Settings → “Contact form ‘are you human’ key” and save. The check now appears on the contact page.
3. Set the secrets below.
4. Deploy contact-submit.
5. Send a message through the contact page and look for it under Admin → Messages.

Set a strong random RATE_LIMIT_SALT and the Turnstile secret key in Supabase Edge Function secrets:

~~~sh
supabase secrets set RATE_LIMIT_SALT=YOUR_RANDOM_SECRET
supabase secrets set TURNSTILE_SECRET_KEY=YOUR_TURNSTILE_SECRET
supabase secrets set TURNSTILE_ALLOWED_HOSTNAMES=offlinevibes-star.github.io
~~~

Visitors cannot send messages while the site key or the secret key is missing. The secret key must remain a function secret. Production fails closed when the Turnstile secret is absent. Only an isolated local test may set APP_ENV=development to bypass Turnstile.

The contact function verifies Turnstile first. Only verified messages count towards the 15-minute limits: 300 overall, 5 per normalized email and, optionally, 5 per IP. This ordering means junk requests can use up neither the shared limit nor a victim's email quota. Identifiers are salted SHA-256 hashes; raw sender emails and IP addresses are not stored in the rate-limit table. Limiter database failures fail closed.

### Email alerts for new messages (optional)

Without this, someone has to sign in to notice a new message. The alert says only that a message has arrived; it never contains the message or the sender's details, and at most 5 are sent in 15 minutes. It uses resend.com, whose test sender can only write to the address the Resend account was opened with, so open the account with the address that should receive the alerts:

~~~sh
supabase secrets set RESEND_API_KEY=YOUR_RESEND_API_KEY
supabase secrets set CONTACT_ALERT_EMAIL=THE_ADDRESS_THAT_RECEIVES_ALERTS
~~~

To alert any other address, verify a domain with Resend and also set CONTACT_ALERT_FROM, for example "HopeAlive website <alerts@your-domain>".

### Trusted IP rate limiting

The per-IP layer is intentionally disabled unless TRUST_CF_CONNECTING_IP=true is explicitly set. It reads only cf-connecting-ip; it does not parse client-supplied x-forwarded-for or x-real-ip values. The mere presence of a header is not proof that it was sanitized by the ingress.

Before enabling the flag, verify the actual deployed function route and proxy behavior for this project. Use a temporary diagnostic endpoint in the isolated environment to compare the received cf-connecting-ip with a caller-supplied forged value, confirm that the upstream proxy overwrites it, and remove the diagnostic endpoint afterwards. If that guarantee cannot be verified for the route being used, leave the flag unset; global and email controls still operate. Do not enable IP enforcement on a custom domain or alternate route without repeating this check.

A custom website origin also requires updating CONTACT_ALLOWED_ORIGIN and TURNSTILE_ALLOWED_HOSTNAMES before deploying the contact function.

## Media buckets and privacy

- hopealive-media is public for explicitly approved/published assets.
- hopealive-private-media is private for unpublished Gallery assets and draft attachments.
- Existing public objects are not automatically moved by migrations.
- Obtain appropriate documented consent before publishing identifiable people, especially children and other vulnerable people.
- Do not use public Storage URLs for unpublished content.

## Rate-limit cleanup

Migration 004/005 grants public.cleanup_contact_rate_limits() only to service_role. Schedule it daily through Supabase Cron or another trusted scheduler:

~~~sql
select public.cleanup_contact_rate_limits();
~~~

Scheduling is a manual operations step and is not activated by the migrations.

## Rollout sequence

1. Back up database and both Storage buckets.
2. Apply migrations to a test project.
3. Deploy both Edge Functions to the test project.
4. Configure Turnstile secrets and run contact-form tests, including the invalid-token path and rate-limit thresholds.
5. Run admin media pagination, metadata edits, visibility move, delete-in-use rejection, orphan scan, failure/retry and RLS tests in the test project.
6. Confirm the admin dashboard still loads posts, messages, settings, donations and activity logs.
7. Apply the reviewed migration sequence and deploy function versions to production during an approved rollout window.
8. Only then publish the frontend branch to GitHub Pages.
9. Review security and performance advisors and monitor function/Postgres logs.

Do not state a backup is verified until a restoration has actually been completed and recorded.
