# Security model and operational checklist

## Authentication and authorization

- Supabase Auth authenticates administrators.
- `public.admin_users` is the single administrator allow-list. Do not enable public admin registration.
- Two-step sign-in is optional per administrator and enforced by the database once switched on: `is_hopealive_admin()` returns false until the session has been confirmed with a code. A password reset also asks for the code.
- The `is_hopealive_admin()` helper is `SECURITY INVOKER`; `admin_users` RLS allows authenticated users to read only their own membership row. The four authenticated SECURITY DEFINER admin RPCs retain explicit allow-list checks and use an empty search path.
- RLS policies must remain enabled. Anonymous visitors may read public content only; administrative mutations require an allow-listed authenticated user.

## Contact submissions

The `contact-submit` Edge Function:
- accepts JSON POST only and enforces a 12 KB limit while reading the actual request stream;
- validates field types and lengths and handles a honeypot;
- requires Turnstile in production and fails closed if its secret is missing or verification fails;
- verifies Turnstile before touching any allowance, so junk requests cannot use up the shared limit and block genuine visitors;
- allows 300 verified messages per 15 minutes overall and five per sender (the email address is hashed);
- can email the team that a message has arrived, without the message or the sender's details;
- optionally adds IP-based limiting only when `TRUST_CF_CONNECTING_IP=true` and the deployment is behind a confirmed trusted Cloudflare proxy;
- never trusts `x-forwarded-for`, `x-real-ip`, or other client-controlled forwarding headers;
- returns generic errors and does not expose secrets.

Required Edge Function secrets: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `TURNSTILE_SECRET_KEY`, and `RATE_LIMIT_SALT`. Configure `CONTACT_ALLOWED_ORIGIN` and `TURNSTILE_ALLOWED_HOSTNAMES` when using a custom domain. Do not set `APP_ENV=development` in production.

## Storage

- `hopealive-media` is public for deliberately published content. Public URLs are accessible to anyone who obtains them.
- `hopealive-private-media` is private; the admin dashboard uses signed URLs for previews.
- Storage writes are restricted to administrators by Storage RLS policies.
- Direct browser deletion of rows from media_assets is revoked. The two HopeAlive Storage bucket DELETE policies are removed; no project-wide Storage privilege is revoked because storage.objects is shared by every bucket.
- Media deletion and orphan cleanup require an allow-listed admin JWT at the admin-media Edge Function, followed by server-side reference checks and a private retryable cleanup job. The service-role key is used only inside the Edge Function.
- Database triggers block new post/site-settings references to assets with pending deletion or active cleanup jobs. This serializes reference creation against cleanup for the known HopeAlive content tables.
- Unpublished media must not be placed in the public bucket.
- The admin page removes location data from photos and MP4/MOV videos before upload and refuses files it cannot clean. Files uploaded before this was added still contain whatever the camera saved.
- New files are cached for one hour, so a photo that is taken down stops being served soon afterwards. Files uploaded earlier were stored with a one-year cache.

## Secrets and hosting headers

The static GitHub Pages host does not provide arbitrary response-header configuration through repository files. Configure security headers at a reverse proxy/CDN if one is introduced. A strict CSP must account for the existing inline scripts and Supabase/Turnstile/CDN origins; do not deploy a policy that silently blocks authentication or contact verification.

## Operational checks

- Review Supabase Database and Storage RLS policies after schema changes. After migration 005, verify both HopeAlive bucket delete policies are absent while unrelated bucket policies remain unchanged. After migration 006, verify that anonymous users see only published posts, signed-in non-admins cannot see drafts, and the admin helper can read only the caller's own allow-list row.
- Enable leaked-password protection in Supabase Auth.
- Check that every administrator has switched on two-step sign-in (Admin → Sign-in security).
- Keep the service-role key only in Edge Function secrets.
- Schedule `public.cleanup_contact_rate_limits()` daily.
- Review the administrator activity log (sign-in/out and record changes) and Supabase function logs.
- Treat public media as permanently discoverable even if later removed from the Gallery; use private storage for unapproved material.
