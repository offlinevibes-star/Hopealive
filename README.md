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
- template.js adds depth and movement: the doors, the evening, the wall of windows. city.js draws the 3D city. Without them, every text, photo and link is still there. Where a device cannot draw in 3D, or only without a graphics chip, the city is a still picture: city.webp by day and city-night.webp by night.
- The sun and moon switch in the top bar changes the whole site between day and night. Clicking the sun or the moon in the sky does the same. Until a visitor chooses, the site follows the setting of their device. The choice is kept in their browser only, under `hopealive-mode`.
- Every colour has a day value in `:root` and a night value in `:root[data-mode=dark]`, both at the top of site.css.
- Each page shows the city from its own side and at its own hour. That is set in SCENES in template.js: 0 is sunrise and 1 is night. The first hour is for the light look and the second for the dark one.
- From page to page the city stays in place. Each page notes in the browser tab where it left the city and what time it was there, and the next page starts from that point.
- In the evening city each impact figure from Admin → Settings has its own building, with one light for each person, community or scholarship. The number in the figure counts, so "700+" gives 700 lights. The eight largest figures get a building.
- The people in the city come and go through the front doors. PLANS in city.js says who walks where. The city works out by itself the ways, and a timetable in which nobody meets in a doorway, for whatever figures are entered.
- The photo behind each programme's door comes from the gallery category named in BEHIND in site.js.
- The city moves only while it can be seen. It rests when nobody has touched the page for 45 seconds, and stops moving by itself on slow devices and for visitors who ask their device for less movement.
- The lettering is Lexend, which was drawn to be easy to read, under the SIL Open Font License. fonts/ holds it in three files, so that browsers load the letters of Igbo and Yoruba and the naira sign only on pages that use them.
- When someone shares a link, for example on WhatsApp, the lines with `og:` in the head of each page give it a title, a text and the picture share.jpg. They hold the full address of the website, so change them if it moves.

A new public page needs three things that the others have. Copy them from about.html, together with the `og:` lines:

1. In the head, the line with `@view-transition` and the short script after it. They make the change between pages smooth and set day or night before anything is drawn.
2. Also in the head, the line `<link rel="expect" href="#ready" blocking="render">`.
3. As the last thing in the body, `<i id="ready" hidden></i>`. It tells the browser that the page is complete and can be shown.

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
