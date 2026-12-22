import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const site = read("../site.js");
const admin = read("../admin.html");
const galleryPage = read("../gallery.html");
const styles = read("../style.css");
const contact = read("../contact.html");
const importer = read("../supabase-migrate.html");
const migration = read("../supabase/migrations/003_security_reliability.sql");
const mediaMigration = read("../supabase/migrations/004_media_metadata_audit.sql");
const edge = read("../supabase/functions/contact-submit/index.ts");
const edgeValidation = read("../supabase/functions/contact-submit/validation.mjs");
const adminMedia = read("../admin-media.js");
const mediaOperations = read("../supabase/functions/admin-media/index.ts");
const operationsMigration = read("../supabase/migrations/005_media_operations_and_contact_limits.sql");
const auditMigration = read("../supabase/migrations/004_media_metadata_audit.sql");
const claimMigration = read("../supabase/migrations/007_atomic_media_cleanup_claim.sql");
const referenceLockMigration = read("../supabase/migrations/008_atomic_media_reference_lock.sql");
const rpcHardeningMigration = read("../supabase/migrations/009_internal_media_rpc_and_audit_hardening.sql");

function inlineScripts(html) {
  return [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)]
    .map((match) => match[1]).filter((script) => script.trim());
}

test("site.js parses as JavaScript", () => {
  assert.doesNotThrow(() => new vm.Script(site));
});

test("admin inline JavaScript parses", () => {
  for (const script of inlineScripts(admin)) assert.doesNotThrow(() => new vm.Script(script));
  assert.doesNotThrow(() => new vm.Script(adminMedia));
});

test("migration tool inline JavaScript parses", () => {
  for (const script of inlineScripts(importer)) assert.doesNotThrow(() => new vm.Script(script));
});


test("public gallery uses category-aware pagination and a top-of-gallery automatic random photo slideshow", () => {
  assert.match(site, /const GALLERY_PAGE_SIZE=12/);
  assert.match(site, /data-gallery-page/);
  assert.match(site, /galleryPageNumbers/);
  assert.match(site, /galleryFilter/);
  assert.match(site, /Showing .* photos and videos/);
  assert.match(site, /data-gallery-open/);
  assert.match(site, /class="lb-video" controls playsinline/);
  assert.match(site, /const initGalleryShowcase/);
  assert.match(site, /Math\.random\(\)/);
  assert.match(site, /window\.setInterval\(\(\)=>\{/);
  assert.match(site, /\},6500\)/);
  assert.match(site, /prefers-reduced-motion/);
  assert.doesNotMatch(site, /Play slideshow|View slideshow|Open slideshow|toggleGallerySlideshow|lb-toggle|gal-open-label/);
  assert.match(site, /ArrowLeft/);
  assert.match(site, /ArrowRight/);
  assert.match(site, /Escape/);
  assert.match(site, /ontouchend/);
  assert.match(galleryPage, /id="gallery-slideshow"/);
  assert.match(galleryPage, /id="gallery-slide-image"/);
  assert.ok(galleryPage.indexOf('id="gallery-slideshow"') < galleryPage.indexOf('id="gallery-filters"'));
  assert.match(galleryPage, /id="gallery-pagination"/);
  assert.match(galleryPage, /id="gallery-summary"/);
  assert.match(galleryPage, /id="gallery-filters"/);
  assert.match(styles, /\.gallery-showcase/);
  assert.match(styles, /\.gallery-pagination/);
  assert.match(styles, /#lb\.gallery-viewer/);
  assert.match(styles, /prefers-reduced-motion/);
});

test("public contact form submits only through the rate-limited function", () => {
  assert.match(site, /functions\.invoke\('contact-submit'/);
  assert.doesNotMatch(site, /from\('contact_messages'\)\.insert/);
  assert.match(contact, /name="website"/);
  assert.match(edge, /consume_contact_rate_limit/);
  assert.match(edge, /429/);
});

test("unpublished media and draft post attachments use the private bucket", () => {
  assert.match(migration, /hopealive-private-media/);
  assert.match(adminMedia, /published \? MEDIA_BUCKET : PRIVATE_MEDIA_BUCKET/);
  assert.match(admin, /draft\?PRIVATE_MEDIA_BUCKET:MEDIA_BUCKET/);
  assert.match(adminMedia, /createSignedUrl/);
});

test("legacy donation import uses stable upsert keys", () => {
  assert.match(migration, /source_key text/);
  assert.match(importer, /onConflict:'source_key'/);
  assert.match(importer, /legacy-json:/);
});

test("password reset does not disclose a prefilled administrator email", () => {
  const reset = read("../forgot-password.html");
  assert.doesNotMatch(reset, /value="[^"]+@[^"]+"/);
});

test("media display names and alt text are editable without changing Storage paths", () => {
  assert.match(mediaMigration, /add column if not exists display_name text/);
  assert.match(mediaMigration, /add column if not exists alt_text text/);
  assert.match(adminMedia, /data-mdname/);
  assert.match(adminMedia, /data-malt/);
  assert.match(adminMedia, /createSignedUrl\(asset\.storage_path, 300\)/);
  assert.match(adminMedia, /display_name:/);
  assert.match(adminMedia, /alt_text:/);
  assert.match(adminMedia, /Renaming a display name never changes its original file or web address/);
  assert.match(site, /cap:caption\(m\.display_name\)/);
  assert.match(site, /alt:m\.alt_text\|\|/);
});

test("contact endpoint enforces streamed byte limits and production Turnstile", () => {
  assert.match(edge, /getReader\(\)/);
  assert.match(edge, /MAX_BODY_BYTES/);
  assert.doesNotMatch(edge, /content-length/);
  assert.match(edge, /!localDev && !turnstileSecret/);
  assert.match(edge, /TURNSTILE_ALLOWED_HOSTNAMES/);
  assert.match(edge, /email:/);
  assert.doesNotMatch(edge, /req\.headers\.get\(["'](?:x-forwarded-for|x-real-ip)["']\)/i);
});

test("admin audit trail is restricted and rate-limit cleanup is service-role only", () => {
  assert.match(mediaMigration, /admin_activity_logs/);
  assert.ok(mediaMigration.includes("record_admin_auth_event"));
  assert.ok(admin.includes("p_action:'login'"));
  assert.ok(admin.includes("p_action:'logout'"));
  assert.match(mediaMigration, /public\.is_hopealive_admin\(\)/);
  assert.match(mediaMigration, /cleanup_contact_rate_limits/);
  assert.match(mediaMigration, /to service_role/);
});

test("media operations use real server pagination, responsive cards and page-scoped private previews", () => {
  assert.match(adminMedia, /count: "exact"/);
  assert.match(adminMedia, /\.range\(first, first \+ hopeMediaState\.pageSize - 1\)/);
  assert.match(adminMedia, /createSignedUrl\(asset\.storage_path, 300\)/);
  assert.match(adminMedia, /loading="lazy"/);
  assert.match(adminMedia, /preload="none"/);
  assert.match(adminMedia, /data-hm-page/);
  assert.match(adminMedia, /media-pagination/);
  assert.match(adminMedia, /requestId !== hopeMediaState\.requestId/);
  assert.match(adminMedia, /queue_orphan_delete/);
  assert.match(adminMedia, /media-stat-total/);
});

test("media name saving verifies that the database actually returned an updated record", () => {
  assert.match(adminMedia, /\.select\("id,display_name,alt_text,caption,category,updated_at"\)\.maybeSingle\(\)/);
  assert.match(adminMedia, /if \(!saved \|\| saved\.id !== id\)/);
  assert.match(adminMedia, /Apply migration 004_media_metadata_audit\.sql/);
  assert.match(adminMedia, /The original filename and file URL are unchanged/);
});

test("media library loads its dedicated responsive admin styling and cache-busted module", () => {
  assert.match(admin, /admin-media\.css\?v=/);
  assert.match(admin, /admin-media\.js\?v=/);
  assert.match(adminMedia, /hm-hero/);
  assert.match(adminMedia, /hm-toolbar/);
  assert.match(adminMedia, /hm-grid/);
});

test("browser code cannot directly delete media Storage objects", () => {
  assert.doesNotMatch(admin, /storage\.from\([^)]*\)\.remove\(/);
  assert.match(operationsMigration, /storage\.objects is shared by/i);
  assert.match(operationsMigration, /drop policy if exists "HopeAlive admins delete media files"/);
  assert.match(operationsMigration, /drop policy if exists "HopeAlive admins delete private media files"/);
});

test("destructive media operations are admin-gated and retryable", () => {
  assert.match(mediaOperations, /auth\.getUser\(\)/);
  assert.match(mediaOperations, /is_hopealive_admin/);
  assert.match(mediaOperations, /enqueue_media_asset_delete/);
  assert.match(mediaOperations, /retry_cleanup/);
  assert.match(operationsMigration, /media_cleanup_jobs/);
  assert.match(operationsMigration, /delete_pending/);
  assert.match(operationsMigration, /hopealive_media_content_references/);
  assert.match(operationsMigration, /get_media_integrity_report/);
  assert.match(operationsMigration, /prevent_referencing_pending_media/);
  assert.match(operationsMigration, /prevent_pending_media_reference_on_posts/);
  assert.match(operationsMigration, /prevent_pending_media_reference_on_settings/);
});

test("contact validation and layered limits use hashed global, email and optional IP keys", () => {
  assert.match(edge, /consume_contact_rate_limit_v2/);
  assert.ok(edge.indexOf("if (turnstileSecret)") < edge.indexOf("consumeLimit(service, globalHash, 300)"), "the human check comes before the shared limit");
  assert.ok(edge.indexOf("if (turnstileSecret)") < edge.indexOf("consumeLimit(service, emailHash, 5)"));
  assert.ok(edge.indexOf("if (turnstileSecret)") < edge.indexOf('suspicious("email_limit", req)'));
  assert.match(edge, /global:contact:/);
  assert.match(edge, /email:/);
  assert.match(edge, /ip:/);
  assert.match(edge, /isValidIp/);
  assert.match(edgeValidation, /normalizeContactPayload/);
  assert.match(edgeValidation, /isValidIp/);
  assert.doesNotMatch(edge, /req\.headers\.get\(["'](?:x-forwarded-for|x-real-ip)["']\)/i);
});

test("admin logout does not await audit logging before clearing local session", () => {
  const logout = admin.match(/\$\('#logout'\)\.onclick=async\(\)=>\{[\s\S]*?location\.reload\(\)\}/)?.[0] || "";
  assert.ok(logout.includes("db.auth.signOut({scope:'local'})"));
  assert.ok(logout.includes("await Promise.race([auditPromise"));
  assert.ok(logout.indexOf("db.auth.signOut({scope:'local'})") < logout.indexOf("await Promise.race([auditPromise"));
  assert.match(admin, /admin-media\.js/);
});

test("admin auth-event migration uses valid dollar quoting", () => {
  const body = auditMigration.split("create or replace function public.record_admin_auth_event")[1];
  assert.ok(body);
  assert.match(body, /as \$\$[\s\S]*?end;\s*\$\$;/);
});

test("every page and function loads the exact library versions the tests run against", () => {
  const { devDependencies } = JSON.parse(read("../package.json"));
  const files = ["admin.html", "forgot-password.html", "reset-password.html", "supabase-migrate.html", "supabase-client.js", "site.js",
    "supabase/functions/contact-submit/index.ts", "supabase/functions/admin-media/index.ts"];
  let found = 0;
  for (const file of files) {
    for (const [, name, version] of read("../" + file).matchAll(/(?:cdn\.jsdelivr\.net\/npm|esm\.sh)\/((?:@[\w-]+\/)?[\w-]+)@([\w.-]*)/g)) {
      assert.equal(version, devDependencies[name], file + " loads " + name);
      found++;
    }
  }
  assert.equal(found, 9);
});

test("media cleanup jobs use atomic service-role-only claims", () => {
  assert.match(mediaOperations, /claim_media_cleanup_job/);
  assert.match(claimMigration, /status = 'running' and updated_at < p_stale_before/i);
  assert.match(claimMigration, /revoke all on function public\.claim_media_cleanup_job[\s\S]*from public, anon, authenticated/i);
  assert.match(claimMigration, /grant execute on function public\.claim_media_cleanup_job[\s\S]*to service_role/i);
});

test("media reference writes and cleanup requests share a transaction-scoped advisory lock", () => {
  assert.match(referenceLockMigration, /pg_advisory_xact_lock_shared\(1479618616, 1\)/);
  assert.match(referenceLockMigration, /pg_advisory_xact_lock\(1479618616, 1\)/);
  assert.match(referenceLockMigration, /enqueue_media_asset_delete[\s\S]*perform pg_advisory_xact_lock\(1479618616, 1\)[\s\S]*hopealive_media_content_references/);
  assert.match(referenceLockMigration, /enqueue_media_orphan_delete[\s\S]*perform pg_advisory_xact_lock\(1479618616, 1\)[\s\S]*hopealive_media_content_references/);
  assert.match(referenceLockMigration, /set_media_asset_visibility[\s\S]*perform pg_advisory_xact_lock\(1479618616, 1\)[\s\S]*hopealive_media_content_references/);
  assert.match(referenceLockMigration, /v_asset\.delete_pending/);
});

test("privileged media RPCs are service-role-only and retain verified admin attribution", () => {
  assert.match(rpcHardeningMigration, /get_media_integrity_report\(p_actor_id uuid\)/);
  assert.match(rpcHardeningMigration, /enqueue_media_asset_delete\(p_actor_id uuid, p_asset_id uuid\)/);
  assert.match(rpcHardeningMigration, /enqueue_media_orphan_delete\(p_actor_id uuid, p_bucket text, p_path text\)/);
  assert.match(rpcHardeningMigration, /set_media_asset_visibility\([\s\S]*p_actor_id uuid/);
  assert.match(rpcHardeningMigration, /finalize_media_asset_delete\(p_job_id uuid, p_actor_id uuid\)/);
  assert.match(rpcHardeningMigration, /grant execute on function public\.enqueue_media_asset_delete\(uuid, uuid\) to service_role/i);
  assert.match(rpcHardeningMigration, /grant execute on function public\.get_media_integrity_report\(uuid\) to service_role/i);
  assert.match(rpcHardeningMigration, /grant execute on function public\.finalize_media_asset_delete\(uuid, uuid\) to service_role/i);
  assert.match(rpcHardeningMigration, /record_admin_auth_event[\s\S]*security invoker/);
  assert.match(mediaOperations, /admin\.rpc\("get_media_integrity_report"/);
  assert.match(mediaOperations, /admin\.rpc\("enqueue_media_asset_delete"/);
  assert.match(mediaOperations, /admin\.rpc\("enqueue_media_orphan_delete"/);
  assert.match(mediaOperations, /admin\.rpc\("finalize_media_asset_delete"/);
  assert.doesNotMatch(mediaOperations, /authClient\.rpc\("(?:get_media_integrity_report|enqueue_media_asset_delete|enqueue_media_orphan_delete)/);
});
