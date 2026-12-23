// Applies the real migrations to a throwaway Postgres that runs inside Node, then asks who can do what.
import test, { before } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

let PGlite = null;
try { ({ PGlite } = await import("@electric-sql/pglite")); } catch { /* handled below */ }
if (!PGlite && process.env.CI) throw new Error("The database tests must run in CI. Run npm ci first.");
const skip = PGlite ? false : "run npm ci first to include the database tests";

const ADMIN = "11111111-1111-4111-8111-111111111111", VISITOR = "22222222-2222-4222-8222-222222222222";
const folder = new URL("../supabase/migrations/", import.meta.url);
// The few parts of Supabase that the migrations build on.
const SUPABASE = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
create schema auth; grant usage on schema auth to anon, authenticated, service_role;
create table auth.users(id uuid primary key);
create type auth.factor_status as enum ('unverified', 'verified');
create table auth.mfa_factors(id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id), status auth.factor_status not null);
alter table auth.mfa_factors enable row level security;
create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''), auth.jwt() ->> 'sub')::uuid $$;
create function auth.role() returns text language sql stable as $$ select auth.jwt() ->> 'role' $$;
create schema storage; grant usage on schema storage to anon, authenticated, service_role;
create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid(), bucket_id text, name text, created_at timestamptz default now());
alter table storage.objects enable row level security; grant all on storage.objects to anon, authenticated, service_role;`;

let db;
const apply = async (file) => db.exec((await readFile(new URL(file, folder), "utf8")).replace("create extension if not exists pgcrypto;", ""));
// Runs one statement the way Supabase does for a browser: with that role, that person and that sign-in level.
const as = (role, sub, aal, sql) => db.transaction(async (tx) => {
  await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role, sub, aal })]);
  await tx.exec("set local role " + role);
  return tx.query(sql);
});
const count = async (role, sub, aal, table) => (await as(role, sub, aal, `select count(*)::int as n from public.${table}`)).rows[0].n;
const refused = (promise) => assert.rejects(promise, /permission denied|row-level security/);

before(async () => {
  if (skip) return;
  db = new PGlite();
  await db.exec(SUPABASE);
  for (const file of (await readdir(folder)).filter((name) => name.endsWith(".sql")).sort()) await apply(file);
  await db.exec(`insert into auth.users values ('${ADMIN}'), ('${VISITOR}'); insert into public.admin_users(user_id) values ('${ADMIN}');
    insert into public.posts(slug, title, is_draft) values ('published', 'Published', false), ('draft', 'Draft', true);
    insert into public.donations(donor, amount, donation_date) values ('Someone', 5000, '2026-12-01');
    insert into public.contact_messages(sender_name, sender_email, message) values ('A', 'a@b.co', 'Hi');`);
});

test("outsiders read published content only", { skip }, async () => {
  assert.equal(await count("anon", null, null, "posts"), 1);
  for (const table of ["donations", "contact_messages"]) {
    assert.equal(await count("anon", null, null, table), 0);
    assert.equal(await count("authenticated", VISITOR, "aal1", table), 0);
    assert.equal(await count("authenticated", ADMIN, "aal1", table), 1);
  }
  await refused(as("anon", null, null, "insert into public.contact_messages(sender_name, sender_email, message) values ('x', 'x@x.co', 'x')"));
  await refused(as("authenticated", VISITOR, "aal1", `insert into public.admin_users(user_id) values ('${VISITOR}')`));
  await refused(as("authenticated", VISITOR, "aal1", "insert into public.posts(slug, title) values ('x', 'x')"));
  await refused(as("authenticated", ADMIN, "aal2", "delete from public.admin_activity_logs"));
});

test("once two-step sign-in is on, a password alone opens nothing", { skip }, async () => {
  const isAdmin = async (aal) => (await as("authenticated", ADMIN, aal, "select public.is_hopealive_admin() as yes")).rows[0].yes;
  assert.equal(await isAdmin("aal1"), true, "administrators who have not switched it on are not locked out");
  await db.exec(`insert into auth.mfa_factors(user_id, status) values ('${ADMIN}', 'unverified')`);
  assert.equal(await isAdmin("aal1"), true, "an unfinished setup changes nothing");
  await db.exec("update auth.mfa_factors set status = 'verified'");
  assert.equal(await isAdmin("aal1"), false);
  assert.equal(await isAdmin(undefined), false);
  assert.equal(await count("authenticated", ADMIN, "aal1", "contact_messages"), 0);
  assert.equal((await as("authenticated", ADMIN, "aal1", "update public.site_settings set settings = '{}' returning id")).rows.length, 0);
  await refused(as("authenticated", ADMIN, "aal1", "insert into public.donations(amount, donation_date) values (1, '2026-01-01')"));
  assert.equal(await isAdmin("aal2"), true);
  assert.equal(await count("authenticated", ADMIN, "aal2", "contact_messages"), 1);
  await db.exec("delete from auth.mfa_factors");
});

test("the activity log shows how the donation account and contact details changed", { skip }, async () => {
  // The same statement the admin page sends when Save changes is pressed.
  const save = (settings) => as("authenticated", ADMIN, "aal1", `insert into public.site_settings(id, settings) values (1, '${JSON.stringify(settings)}') on conflict (id) do update set settings = excluded.settings`);
  const latest = async () => (await db.query("select actor_id, summary from public.admin_activity_logs where table_name = 'site_settings' order by id desc limit 1")).rows[0];
  await save({ bank: { bank: "Real Bank", number: "0123456789" }, phone: "1", gallery: [] });
  await save({ bank: { bank: "Real Bank", number: "9999999999" }, phone: "2", gallery: [{ src: "x" }], turnstileSiteKey: "k" });
  const entry = await latest();
  assert.equal(entry.actor_id, ADMIN);
  assert.equal(entry.summary, 'Website settings: donation account number changed from "0123456789" to "9999999999"; phone number changed from "1" to "2"; also changed: contact form key, gallery items.');
  await save({ bank: { bank: "Real Bank", number: "9999999999" }, phone: "2", gallery: [{ src: "x" }], turnstileSiteKey: "k" });
  assert.equal((await latest()).summary, "Website settings were saved without changes.");
  await save({});
  assert.match((await latest()).summary, /donation account number changed from "9999999999" to ""/);
});

test("migration 010 refuses to run where it could not see who uses two-step sign-in", { skip }, async () => {
  await db.exec("create role limited; grant usage on schema auth to limited; grant select on auth.mfa_factors to limited; set role limited;");
  await assert.rejects(apply("010_two_step_sign_in_and_settings_audit.sql"), /two-step sign-in would not be enforced/);
  await db.exec("rollback; reset role;");
});

test("migration 010 can be run twice without harm", { skip }, async () => {
  await apply("010_two_step_sign_in_and_settings_audit.sql");
  assert.equal(await count("authenticated", ADMIN, "aal1", "donations"), 1);
});

test("visitors see the gallery, but only administrators see the original file names", { skip }, async () => {
  await db.exec(`insert into public.media_assets(filename, display_name, storage_path, public_url, category, media_type, mime_type, is_published) values
    ('Full Name age 9.jpg', 'Full Name age 9.jpg', 'a', 'https://x/a', 'Education', 'image', 'image/jpeg', true),
    ('Other Name.jpg', 'Sports day', 'b', 'https://x/b', 'Education', 'image', 'image/jpeg', true),
    ('Private Name.jpg', 'Private Name.jpg', 'c', 'https://x/c', 'Youth empowerment', 'image', 'image/jpeg', false);`);
  const notes = async () => (await db.query("select summary from public.admin_activity_logs where summary like 'Database update 011%'")).rows.map((row) => row.summary);
  for (const run of ["first run", "second run"]) {
    await apply("011_hide_original_file_names.sql");
    // Exactly what the website asks for.
    const columns = (await readFile(new URL("../site.js", import.meta.url), "utf8")).match(/from\('media_assets'\)\.select\('([^']+)'\)/)[1];
    const gallery = (await as("anon", null, null, `select ${columns} from public.media_assets where is_published = true order by created_at desc`)).rows;
    assert.deepEqual(gallery.map((row) => row.display_name).sort(), ["Education", "Sports day"], run);
    for (const hidden of ["filename", "storage_path", "id", "*"]) await refused(as("anon", null, null, `select ${hidden} from public.media_assets`));
    await refused(as("anon", null, null, "select public_url from public.media_assets where filename like 'Full%'"));
    const all = (await as("authenticated", ADMIN, "aal1", "select filename, display_name from public.media_assets order by storage_path")).rows;
    assert.deepEqual(all.map((row) => row.filename + " > " + row.display_name), ["Full Name age 9.jpg > Education", "Other Name.jpg > Sports day", "Private Name.jpg > Youth empowerment"], run);
    assert.deepEqual(await notes(), ["Database update 011: 2 display names that were copies of file names now show the category."], run);
  }
});
