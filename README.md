# HopeAlive Foundation website

HopeAlive is a static HTML/CSS/JavaScript website hosted on GitHub Pages, with Supabase providing authentication, CMS data, media storage and the contact submission backend.

## Deploy

1. Keep the website files and the data/ folder at the repository root.
2. In GitHub, open **Settings → Pages** and select **Deploy from a branch → main → /(root)**.
3. Apply the reviewed Supabase migrations in order as documented in [SUPABASE_SETUP.md](SUPABASE_SETUP.md).
4. Deploy the contact-submit and admin-media Edge Functions after the migrations and configure production Turnstile secrets before publishing the updated frontend.

## Admin dashboard

Open /admin.html and sign in using an invited Supabase Auth user whose UUID is in public.admin_users.

- Sign-in security: each administrator should switch on two-step sign-in here. Migration 010 makes the database enforce it.

- Posts: create, edit, publish and draft content.
- Media library: uploads start private. Location data is removed and photos are made smaller in the browser before upload. Upload images/videos, edit display names, alt text, captions and categories, and control Gallery publication.
- Media browsing is paginated (24 records per page) with server-side display-name search, image/video and public/private filters, plus date/name sorting.
- Media integrity scan reports unregistered objects, referenced-but-unregistered objects and broken media metadata. Deletion is confirmed, reference-checked and queued for retry on partial failure.
- Settings: use a visual, no-code editor to change public contact/social details, donation information, homepage images, impact figures, gallery items, trustees/team profiles and editable page headings/intros across the main website. Repeatable content sections have Add/Remove controls, URL checks and previews; save to update the public site. The previous raw JSON editor is removed.
- Messages and donations: manage the relevant records. The Messages tab shows how many are new, and SUPABASE_SETUP.md explains how to be alerted by email.
- Activity log: review administrator activity records. Changes to the donation account and public contact details show the old and new values.

On a new, empty database, open /supabase-migrate.html while signed in to add the starter posts and settings. It never replaces anything that is already saved.

To allow comments on posts, enable GitHub Discussions, get the values from giscus.app and enter them under Settings.

The display name is separate from the original uploaded filename and Storage object path. Physical Storage renaming is intentionally disabled to preserve URLs and attachment references. See [MEDIA_MANAGEMENT.md](MEDIA_MANAGEMENT.md).

## Look of the public pages

- site.css holds the colours, lettering and layout of the public pages. style.css belongs to the admin pages only.
- template.js adds depth and movement: the doors, the evening, the wall of windows. city.js draws the 3D city. Without them, every text, photo and link is still there.
- From page to page the city stays in place. Each page notes in the browser tab where it left the city and what time it was there, and the next page starts from that point. The rule `@view-transition` that makes the change smooth must stand in the head of every page, because Chrome often reads it too late from a style file.
- In the evening city each impact figure from Admin → Settings has its own building, with one light for each person, community or scholarship. The number in the figure counts, so "700+" gives 700 lights. The eight largest figures get a building.
- The photo behind each programme's door comes from the gallery category named in BEHIND in site.js.
- The time of day at the top of each page is set in TIMES in template.js: 0 is sunrise and 1 is night.
- fonts/ holds the lettering, Ojuju and Figtree, under the SIL Open Font License.

## Security and operations

- Never put a Supabase service-role key, database password or Turnstile secret in frontend files.
- Public bucket objects are public by URL; only publish media approved for public access.
- Obtain and retain appropriate consent before publishing identifiable people, especially children.
- Configure production Turnstile; the contact Edge Function fails closed if the secret is missing.
- Configure IP rate limiting only after validating that the deployed ingress overwrites forged client IP headers.
- Schedule rate-limit cleanup and test database and Storage backups/restores.

## Project documentation

- [Supabase setup](SUPABASE_SETUP.md)
- [Security model](SECURITY.md)
- [Media management](MEDIA_MANAGEMENT.md)
- [Testing](TESTING.md)
- [Backup and recovery](BACKUP_AND_RECOVERY.md)
