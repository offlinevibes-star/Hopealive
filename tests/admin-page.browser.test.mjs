// What an administrator experiences, in a real browser.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { openSite, skip } from "./helpers/browser.mjs";

const visit = async (run) => { const site = await openSite(); try { await run(site); } finally { await site.close(); } };
const fixture = (name) => fileURLToPath(new URL("./fixtures/" + name, import.meta.url));
const PHOTO = fixture("photo-with-location.jpg"), VIDEO = fixture("video-with-location.mov");
const inBucket = (supabase, bucket) => [...supabase.files].filter(([name]) => name.startsWith(bucket + "/"));
const photoNamed = async (name) => ({ name, mimeType: "image/jpeg", buffer: await readFile(PHOTO) });
const uploadToLibrary = async (page, files) => {
  await page.setInputFiles("#media-files", files);
  await page.click("#media-upload-btn");
  await page.waitForFunction(() => /^(Upload complete|Uploaded \d+ of|Upload stopped)/.test(document.querySelector("#media-progress").textContent));
};

test("the import page fills an empty database but never replaces saved content", { skip }, () => visit(async ({ supabase, page, openAdmin, origin, waitForStatus, status }) => {
  await openAdmin();
  assert.equal(await page.locator("#userbox a").count(), 0, "the import page is not offered next to Sign out");
  const importNow = async () => { await page.goto(origin + "/supabase-migrate.html"); await page.click("#go"); await waitForStatus(/^(Added|Nothing|Import)/); return status(); };
  assert.match(await importNow(), /^Added: website settings, 3 starter posts\.$/);
  const saved = { phone: "+234 800 111 2222", bank: { number: "0123456789" }, turnstileSiteKey: "0xSITEKEY" };
  supabase.tables.site_settings[0].settings = structuredClone(saved);
  supabase.tables.posts = [{ id: "mine", slug: "welcome", title: "My own welcome", is_draft: true }];
  assert.match(await importNow(), /^Nothing needed adding\. Left unchanged: your website settings and your blog posts\.$/);
  assert.deepEqual(supabase.tables.site_settings[0].settings, saved);
  assert.deepEqual(supabase.tables.posts.map((post) => post.title), ["My own welcome"]);
}));

test("an uploaded photo loses its location, is made smaller, stays upright and starts out private", { skip }, () => visit(async ({ supabase, page, openAdmin }) => {
  assert.ok((await readFile(PHOTO)).includes("Exif"), "the test photo must carry hidden details");
  await openAdmin("media");
  await uploadToLibrary(page, await photoNamed("Full Name age 9.jpg"));
  assert.equal(inBucket(supabase, "hopealive-media").length, 0, "nothing is public unless the box is ticked");
  const [[, file]] = inBucket(supabase, "hopealive-private-media");
  assert.ok(!file.bytes.includes("Exif") && !file.bytes.includes("Test phone"));
  assert.equal(file.cacheControl, "3600");
  const picture = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = "data:image/jpeg;base64," + data;
    await image.decode();
    const canvas = Object.assign(document.createElement("canvas"), { width: image.naturalWidth, height: image.naturalHeight }), pen = canvas.getContext("2d");
    pen.drawImage(image, 0, 0);
    return { width: image.naturalWidth, height: image.naturalHeight, topRight: [...pen.getImageData(canvas.width - 60, 60, 1, 1).data] };
  }, file.bytes.toString("base64"));
  assert.deepEqual([picture.width, picture.height], [1067, 1600], "2400 x 1600 held upright becomes 1067 x 1600");
  assert.ok(picture.topRight[0] > 180 && picture.topRight[1] < 90, "the red corner is top right once the photo is upright");
  const [row] = supabase.tables.media_assets;
  assert.equal(row.is_published, false);
  assert.equal(row.size_bytes, file.bytes.length);
  assert.ok(!row.display_name.includes("Full Name"), "the file name is not used as the public title");
}));

test("an uploaded video loses its location and still plays", { skip }, () => visit(async ({ supabase, page, openAdmin }) => {
  const original = await readFile(VIDEO);
  assert.ok(original.includes("+10.0000+020.0000"));
  await openAdmin("media");
  await uploadToLibrary(page, VIDEO);
  const [[, file]] = inBucket(supabase, "hopealive-private-media");
  assert.ok(!file.bytes.includes("+10.0000") && !file.bytes.includes("Test phone"));
  assert.equal(file.bytes.length, original.length, "nothing in the file has to move");
  const video = await page.evaluate((data) => new Promise((done) => {
    const element = document.createElement("video");
    element.onseeked = () => done({ width: element.videoWidth, duration: Math.round(element.duration) });
    element.onloadeddata = () => { element.currentTime = 0.5; };
    element.onerror = () => done({ error: element.error.message });
    element.src = "data:video/mp4;base64," + data;
  }), file.bytes.toString("base64"));
  assert.deepEqual(video, { width: 64, duration: 1 });
}));

test("a file that cannot be cleaned is refused, and the rest of the batch still goes through", { skip }, () => visit(async ({ supabase, page, openAdmin }) => {
  await openAdmin("media");
  const broken = (name, mimeType) => ({ name, mimeType, buffer: Buffer.from("not really a photo or video") });
  await uploadToLibrary(page, [broken("broken.jpg", "image/jpeg"), broken("broken.mp4", "video/mp4"), await photoNamed("good.jpg")]);
  assert.equal(supabase.tables.media_assets.length, 1);
  assert.match(await page.textContent("#media-progress"), /Uploaded 1 of 3\. Not uploaded: broken\.jpg .*location data could not be removed.*broken\.mp4/);
}));

test("administrators can still find a photo by its file name, also when visitors only see the category", { skip }, () => visit(async ({ supabase, page, openAdmin, origin }) => {
  for (const filename of ['Sports day (2), "final" 100%.jpg', "Reading club.jpg", "Music_lesson.jpg"]) {
    supabase.tables.media_assets.push({ id: filename, filename, display_name: "Education", alt_text: "", caption: "", category: "Education", storage_path: "education/1.jpg", storage_bucket: "hopealive-media", public_url: origin + "/hopealive-home-team.jpg", media_type: "image", mime_type: "image/jpeg", size_bytes: 1, is_published: true, created_at: "2026-12-01" });
  }
  await openAdmin("media");
  const found = async (text) => {
    // Wait for the answer to this search, not for one that was already on its way.
    const answered = page.waitForResponse((response) => (new URL(response.url()).searchParams.get("or") || "").replaceAll("\\", "").includes(text));
    await page.fill("#media-search", text);
    await answered;
    await page.waitForFunction(() => !document.querySelector("#media-grid .hm-skeleton"));
    return page.locator("#media-grid h4").count();
  };
  assert.equal(await found("reading"), 1);
  assert.equal(await found('(2), "final" 100%'), 1);
  assert.equal(await found("music_"), 1);
  assert.equal(await found("education"), 3);
  assert.equal(await found("nothing like this"), 0);
}));

test("trying a failed upload again sends only what is left", { skip }, () => visit(async ({ supabase, page, openAdmin }) => {
  await openAdmin("media");
  let uploads = 0;
  supabase.on("POST", "/storage/v1/object/", () => (++uploads === 2 ? { status: 500, body: { message: "Storage busy" } } : undefined));
  await uploadToLibrary(page, await Promise.all(["one.jpg", "two.jpg", "three.jpg"].map(photoNamed)));
  assert.match(await page.textContent("#media-progress"), /^Uploaded 2 of 3\. Not uploaded: two\.jpg \(Storage busy\)/);
  assert.equal(await page.textContent("#media-upload-btn"), "Try 1 file again");
  await page.click("#media-upload-btn");
  await page.waitForFunction(() => document.querySelector("#media-progress").textContent === "Upload complete.");
  assert.deepEqual(supabase.tables.media_assets.map((row) => row.filename).sort(), ["one.jpg", "three.jpg", "two.jpg"]);
}));

const writePost = async (page, { title, slug }) => {
  await page.click("#newpost");
  await page.fill("#pf [name=title]", title);
  if (slug) await page.fill("#pf [name=slug]", slug);
  await page.setInputFiles("#post-media-files", PHOTO);
  await page.waitForFunction(() => /^Uploaded/.test(document.querySelector("#post-media-status").textContent));
};
const savePost = async (page, waitForStatus) => { await page.click("#pf button.primary"); await waitForStatus(/^(Post saved|The post was not saved|Could not save)/); };

test("a post with a photo can be saved after a first try that failed", { skip }, () => visit(async ({ supabase, page, openAdmin, waitForStatus, status }) => {
  await openAdmin("posts");
  let fail = true;
  supabase.on("POST", "/rest/v1/posts", () => (fail ? { status: 500, body: { message: "Database busy" } } : undefined));
  await writePost(page, { title: "Sports Day 2026!", slug: "Sports day" });
  await savePost(page, waitForStatus);
  assert.match(await status(), /^The post was not saved\. Database busy\. Your text and photos are still here/);
  assert.equal(inBucket(supabase, "hopealive-media").length, 0, "the photo of an unsaved post must not stay public");
  fail = false;
  await savePost(page, waitForStatus);
  assert.equal(await status(), "Post saved.");
  const [post] = supabase.tables.posts;
  assert.equal(post.slug, "sports-day");
  assert.deepEqual(inBucket(supabase, "hopealive-media").map(([name]) => name), ["hopealive-media/" + post.media[0].path]);
  assert.equal(inBucket(supabase, "hopealive-private-media").length, 0);
  assert.equal(post.media[0].caption, "", "the file name is not published under the photo");
}));

test("the web address follows the title, and a used one is refused before any photo is published", { skip }, () => visit(async ({ supabase, page, openAdmin, waitForStatus, status }) => {
  supabase.tables.posts.push({ id: "p1", slug: "sports-day", title: "Old", media: [], is_draft: false });
  await openAdmin("posts");
  await writePost(page, { title: "  Sports Day!  " });
  assert.equal(await page.inputValue("#pf [name=slug]"), "sports-day");
  await savePost(page, waitForStatus);
  assert.match(await status(), /Another post already uses the web address “sports-day”/);
  assert.equal(supabase.sent("POST", "/storage/v1/object/hopealive-media/").length, 0);
}));

test("deleting a post never claims a photo is gone while it is still public", { skip }, () => visit(async ({ supabase, page, openAdmin, waitForStatus, status }) => {
  const addPost = () => {
    supabase.files.set("hopealive-media/news/child.jpg", { bytes: Buffer.from("x"), type: "image/jpeg" });
    supabase.tables.posts = [{ id: "p1", slug: "a", title: "A", media: [{ bucket: "hopealive-media", path: "news/child.jpg", type: "image", url: "u" }], is_draft: false }];
  };
  addPost();
  supabase.cleanupWorks = false;
  await openAdmin("posts");
  await page.click("[data-rmp]");
  await waitForStatus(/^Post deleted|attachments deleted/);
  await page.waitForTimeout(300);
  assert.match(await status(), /^Post deleted, but 1 photo or video could not be removed and may still be public/);
  addPost();
  supabase.cleanupWorks = true;
  await page.click("[data-tab=messages]");
  await page.click("[data-tab=posts]");
  await page.click("[data-rmp]");
  await waitForStatus(/attachments deleted/);
  assert.equal(supabase.files.size, 0);
}));

test("switching tabs asks before throwing away unsaved work", { skip }, () => visit(async ({ supabase, page, dialogs, answer, openAdmin, waitForStatus }) => {
  supabase.tables.site_settings[0].settings = { phone: "+234 800 111 2222" };
  await openAdmin("posts");
  await page.click("#newpost");
  await page.fill("#pf [name=body]", "Two hours of writing");
  answer(false);
  await page.click("[data-tab=messages]");
  assert.match(dialogs.at(-1), /You have not saved this post/);
  assert.equal(await page.inputValue("#pf [name=body]"), "Two hours of writing");
  answer(true);
  await page.click("[data-tab=settings]");
  await page.waitForSelector("#saves");
  await page.fill('[data-setting-path="phone"]', "+234 800 999 9999");
  answer(false);
  await page.click("[data-tab=messages]");
  assert.match(dialogs.at(-1), /You have not saved your website settings/);
  assert.equal(await page.inputValue('[data-setting-path="phone"]'), "+234 800 999 9999");
  await page.click("#saves");
  await waitForStatus(/^Settings saved/);
  const asked = dialogs.length;
  await page.click("[data-tab=messages]");
  assert.equal(dialogs.length, asked, "saved work needs no question");
}));

test("bank details, social links and the contact form key can be saved on a new database", { skip }, () => visit(async ({ supabase, page, openAdmin, waitForStatus, status }) => {
  await openAdmin("settings");
  await page.waitForSelector("#saves");
  await page.fill('[data-setting-path="bank.number"]', "0123456789");
  await page.fill('[data-setting-path="social.Facebook"]', "https://facebook.com/hopealive");
  await page.fill('[data-setting-path="turnstileSiteKey"]', " 0x4AAAAAAADnPIDROrmt1Wwj ");
  await page.click("#saves");
  await waitForStatus(/^Settings saved|^Could not save/);
  assert.match(await status(), /^Settings saved/);
  const { settings } = supabase.tables.site_settings[0];
  assert.equal(settings.bank.number, "0123456789");
  assert.equal(settings.social.Facebook, "https://facebook.com/hopealive");
  assert.equal(settings.turnstileSiteKey, "0x4AAAAAAADnPIDROrmt1Wwj");
}));

test("a trustee's photo is uploaded in the settings, and a photo nobody uses any more is removed", { skip }, () => visit(async (site) => {
  const { supabase, page, open, openAdmin, waitForStatus, status, answer } = site;
  supabase.tables.site_settings[0].settings = { team: [{ n: "Ada Obi", r: "Chairman", p: "https://www.linkedin.com/in/ada-obi", b: "" }, { n: "Ben Eze", r: "Trustee", p: "", b: "" }] };
  await openAdmin("settings");
  await page.waitForSelector("#saves");
  const box = page.locator('[data-photo="team.0.p"]'), note = box.locator(".sf-photo-note"), stored = () => inBucket(supabase, "hopealive-media").map(([name]) => name);
  const said = (pattern) => page.waitForFunction((source) => new RegExp(source).test(document.querySelector('[data-photo="team.0.p"] .sf-photo-note').textContent), pattern.source);
  const save = async () => { await page.click("#saves"); await waitForStatus(/^Settings saved|^Could not save/); assert.match(await status(), /^Settings saved success/); };
  await said(/does not lead to a photo/); // a page on LinkedIn is not a photo
  assert.match(await page.locator('[data-photo="team.1.p"] .sf-photo-note').textContent(), /Visitors see the initials/);

  await box.locator("[type=file]").setInputFiles(await photoNamed("Full Name age 9.jpg"));
  await said(/^Uploaded\. Press “Save changes”/);
  assert.equal(stored().length, 1);
  assert.match(stored()[0], /^hopealive-media\/trustees\/[\w-]+\.jpg$/, "the file name does not become part of the public address");
  assert.ok(!inBucket(supabase, "hopealive-media")[0][1].bytes.includes("Exif"), "hidden details such as the location are gone");
  await box.locator("img").waitFor({ state: "visible" });
  await save();
  const [first] = stored();
  assert.ok(supabase.tables.site_settings[0].settings.team[0].p.endsWith("/object/public/" + first));

  await box.locator("[type=file]").setInputFiles(await photoNamed("second.jpg"));
  await said(/^Uploaded/);
  assert.equal(stored().length, 2, "the old photo stays until the new one is saved");
  await save();
  for (let i = 0; i < 40 && stored().includes(first); i++) await page.waitForTimeout(50);
  assert.equal(stored().length, 1);
  assert.notEqual(stored()[0], first);

  await page.locator('[data-photo="team.1.p"] [type=file]').setInputFiles(await photoNamed("third.jpg"));
  await page.waitForFunction(() => /^Uploaded/.test(document.querySelector('[data-photo="team.1.p"] .sf-photo-note').textContent));
  answer(true);
  await page.click("#resetsettings");
  await waitForStatus(/^Unsaved changes discarded/);
  for (let i = 0; i < 40 && stored().length > 1; i++) await page.waitForTimeout(50);
  assert.equal(stored().length, 1, "a photo that was never saved is not left behind");

  await open("team.html");
  await page.waitForFunction(() => { const photo = document.querySelector("#crew .av img"); return photo && photo.naturalWidth > 0; });
  assert.deepEqual(await page.locator("#crew .av").allTextContents(), ["", "BE"]);
}));

test("the Messages tab shows how many are new", { skip }, () => visit(async ({ supabase, page, openAdmin }) => {
  const message = { sender_name: "Ada", sender_email: "ada@example.org", message: "Hi", created_at: "2026-12-01T00:00:00Z" };
  supabase.tables.contact_messages.push({ ...message, id: "1", is_read: false }, { ...message, id: "2", is_read: true });
  await openAdmin();
  assert.equal(await page.textContent("[data-tab=messages]"), "Messages (1 new)");
  await page.click("[data-read='1']");
  await page.waitForFunction(() => document.querySelector("[data-tab=messages]").textContent === "Messages");
}));

test("two-step sign-in: set it up, then a password alone is not enough", { skip }, () => visit(async ({ supabase, page, open, openAdmin, waitForStatus, status }) => {
  supabase.user.factors.push({ id: "old", factor_type: "totp", status: "unverified", friendly_name: "HopeAlive admin" }); // an earlier setup that was never finished
  await openAdmin("security");
  await page.click("#mfa-start");
  await page.waitForSelector("#mfa-qr");
  assert.equal(await page.textContent("#mfa-key"), "SETUPKEY");
  await page.fill("#mfa-confirm [name=code]", "000000");
  await page.click("#mfa-confirm button");
  await waitForStatus(/That code did not work/);
  await page.fill("#mfa-confirm [name=code]", "123 456");
  await page.click("#mfa-confirm button");
  await waitForStatus(/^Two-step sign-in is on/);

  const fresh = await page.context().browser().newContext(); // like another computer: nothing is saved in this browser
  await fresh.route((url) => url.hostname !== "127.0.0.1", async (route) => route.fulfill({ contentType: "text/javascript", body: route.request().url().includes("supabase-js") ? await readFile(new URL("../node_modules/@supabase/supabase-js/dist/umd/supabase.js", import.meta.url)) : "" }));
  const tab = await fresh.newPage();
  await tab.goto(new URL("/admin.html", page.url()).href);
  const said = (pattern) => tab.waitForFunction((source) => new RegExp(source).test(document.querySelector("#status").textContent), pattern.source);
  await tab.fill("#loginform [name=email]", supabase.user.email);
  await tab.fill("#loginform [name=password]", supabase.user.password);
  await tab.click("#loginform button");
  await tab.waitForSelector("#codeform:not(.hidden)");
  assert.equal(await tab.isVisible("#workspace"), false);
  assert.equal(supabase.sent("GET", "/rest/v1/contact_messages").length, 1, "no messages are fetched before the code is entered");
  await tab.fill("#codeform [name=code]", "999999");
  await tab.click("#codeform button.primary");
  await said(/That code did not work/);
  await tab.fill("#codeform [name=code]", "123456");
  await tab.click("#codeform button.primary");
  await tab.waitForSelector("#workspace:not(.hidden)");
  await tab.waitForSelector("#messages h2");
  assert.ok(supabase.tables.admin_activity_logs.some((entry) => entry.p_action === "login"));

  assert.equal(await tab.evaluate(() => localStorage.length), 1, "the session is kept in the browser while signed in");
  await Promise.all([tab.waitForEvent("load"), tab.click("#logout")]); // signing out reloads the page
  await tab.waitForSelector("#loginform");
  assert.equal(await tab.evaluate(() => localStorage.length), 0, "signing out leaves nothing behind");
  assert.equal(await tab.isVisible("#workspace"), false);
  await fresh.close();
}));

test("resetting a password also asks for the code when two-step sign-in is on", { skip }, () => visit(async ({ supabase, page, openAdmin, origin }) => {
  await openAdmin();
  const newPassword = async (password, code) => {
    await page.fill("#password", password);
    await page.fill("#confirmPassword", password);
    if (code) await page.fill("#code", code);
    await page.click("#submitBtn");
  };
  const says = (pattern) => page.waitForFunction((source) => new RegExp(source).test(document.querySelector("#message").textContent), pattern.source);
  supabase.user.factors = [{ id: "f1", factor_type: "totp", status: "verified", friendly_name: "HopeAlive admin" }];
  await page.goto(origin + "/reset-password.html");
  await page.waitForSelector("#code:not([hidden])");
  await newPassword("a brand new password", "000000");
  await says(/that code did not work/);
  assert.equal(supabase.user.password, "correct horse");
  await newPassword("a brand new password", "123456");
  await says(/has been updated/);
  assert.equal(supabase.user.password, "a brand new password");
}));
