# Media management

## What happens to a file before it is uploaded

The admin page prepares every file in the browser (media-prepare.js), for the media library and for post attachments:
- **JPEG, PNG and WebP photos** are redrawn at no more than 1600 pixels on the longest side. This removes everything the camera saved inside the file, including the GPS position, and makes galleries light on mobile data.
- **MP4 and MOV videos** keep their picture and sound exactly; the parts of the file that hold location and other details are blanked.
- **GIF and WebM** files are uploaded as they are.
- A file that cannot be cleaned is refused, never uploaded as it was.

Action cameras and drones can record a GPS track as part of the video itself. Do not publish their original files.

**Files uploaded before this was added are not changed.** Delete and upload again any earlier photo or video that may show where children or other vulnerable people live, learn or shelter.

New uploads are private unless “Publish to the public Gallery now” is ticked. Their display name starts as the category, because visitors see display names and a file name can contain a child's name. The public site never shows a display name that is still a file name.

## Editing media names and descriptions

In **Admin → Media library**, each image and video exposes:
- **Display name**: editable, required, max 180 characters; shown as the human-readable title in the media library and public Gallery.
- **Original filename**: the upload filename, retained as immutable source metadata. It is not shown on the website. Once migration 011 has been applied, only administrators can read it. Until then, anyone can read it through the public API for published media, so avoid names of people in file names.
- **Alt text**: editable, max 500 characters; used as the public image's alternative text.
- **Caption**: editable, max 1,000 characters.
- **Storage path**: the immutable object path used by existing URLs and playback.
- Category, MIME type, byte size, upload date and public/private status.

A display-name edit does not rename the physical Storage object. This is deliberate: a Storage move and database update are not one atomic transaction, and physical renaming could break links held in posts, settings or external pages. Changing a display name therefore preserves image URLs, video playback, references and file extensions.

## Photos of trustees and the homepage photo

These are uploaded in Admin → Settings with the button “Upload a photo” and appear on the website after “Save changes”. They are cleaned like every other photo and lie in the folders trustees/ and homepage/ of the public bucket. They are not part of the Gallery. When a photo is replaced or removed and the change is saved, the old file is deleted from Storage.

## Large-library browsing

The media library requests 24 metadata records per page, with server-side search by display name and original filename, image/video filters, public/private visibility filters and sorting by upload date or name. Private-media signed preview URLs are generated only for private files on the current page, not for the entire library. Image previews are lazy-loaded and video previews do not preload their media data.

The query uses the media_assets metadata table. Missing private objects, inaccessible signed URLs or missing public URLs show a non-destructive unavailable-preview state; they do not hide the metadata record.

## Publication and private media

- Published Gallery assets live in the public hopealive-media bucket.
- Unpublished assets live in the private hopealive-private-media bucket and are previewed with short-lived signed URLs.
- Visibility moves are handled by the authenticated admin-media Edge Function. The target object is copied first; only then is the metadata switched. The old object is recorded in the cleanup queue and removed after the metadata update.
- Visibility changes are blocked when a post (published or draft) or public site setting refers to the asset path/URL. Update those content references first.
- When a post is published or returned to draft, its attachments are copied under a new path and the old copies are removed. If saving fails, the new copies are removed again and nothing stays public.
- The metadata switch and cleanup queue insertion are committed together in Postgres. The Edge Function carries the verified administrator UUID through service-role RPCs so cleanup/audit rows retain an operator identity. Content writes take a shared transaction-scoped advisory lock; delete, orphan-cleanup and visibility RPCs take the matching exclusive lock before checking references and committing their state. This closes the race where a post could otherwise attach an object while a deletion request was being enqueued. The cleanup queue also blocks references until an object cleanup job completes. Storage copying/deletion remains a separate Storage API operation; the durable queue makes incomplete steps observable and retryable.

## Safe deletion

The **Delete** action requires confirmation and calls the authenticated admin-media Edge Function. The server checks references across published and unpublished posts and public site settings before enqueuing deletion. The media row is marked pending, the Storage object is removed idempotently, and then the metadata row is deleted. If either operation fails, the cleanup job records its status, attempt count and error for retry.

Deletion is blocked while the asset is referenced. An administrator should remove or update the content reference first; never work around this guard by deleting the Storage object directly.

## Integrity report and orphan cleanup

Use **Scan integrity** to identify:
- Unregistered Storage objects with no matching media row and no detected post/settings reference (potential orphan candidates).
- Unregistered Storage objects still referenced by posts/settings (shown separately and not eligible for automatic cleanup).
- Media database rows whose Storage object is missing (broken records), with records still referenced by content explicitly marked as blocked from removal.

The scan is report-only. It does not delete or repair files. A separate confirmation is required to queue an orphan deletion or remove an unreferenced broken record; the server repeats its authorization, registration and reference checks immediately before cleanup. Failed, pending and stale-running cleanup jobs can be retried with **Retry cleanup**.

The reference scan searches the full serialized post rows (including the JSON attachment list and featured image fields) and public website settings. Treat this as a safety guard, not a substitute for human review: custom HTML or external systems may contain references that are not represented in those database fields.

## Operational requirements

1. Apply migrations 001–011 in order in a reviewed maintenance window. Migration 011 must wait for the website version it needs; see SUPABASE_SETUP.md.
2. Deploy admin-media with JWT verification enabled (the function independently checks the signed-in user's identity and admin allow-list membership before using the service role).
3. Confirm the function's Supabase environment has its standard URL, anon key and service-role key configured. Never expose the service-role key in browser code. Privileged media RPCs are executable only by service_role; the Edge Function passes the UUID of the admin it has just verified.
4. Exercise upload, metadata edits, visibility moves, delete-in-use rejection, transient Storage failure and cleanup retry in an isolated Supabase project before production rollout.
5. Keep separate database and Storage backups. A database backup does not include the bytes stored in the two buckets.

## Known limitations

- The original upload filename and actual Storage object name/path are not editable; only the display name, alt text, caption and category are editable.
- The integrity scan can only detect references represented in HopeAlive's posts and public site settings. Review external pages or systems before destructive cleanup.
- Storage and Postgres cannot participate in one transaction. The durable cleanup queue handles the asynchronous tail, but operational monitoring and periodic retry remain necessary.
- No production cleanup, media movement, browser E2E run or disaster-recovery restoration was performed while preparing this branch.
