// What a visitor experiences on the contact form, in a real browser.
import test from "node:test";
import assert from "node:assert/strict";
import { openSite, skip } from "./helpers/browser.mjs";

const visit = async (run) => { const site = await openSite(); try { await run(site); } finally { await site.close(); } };
const fillIn = async (page) => {
  await page.fill("[name=name]", "Ada Test");
  await page.fill("[name=email]", "ada@example.org");
  await page.fill("[name=msg]", "Please call me back");
};
const send = (page) => page.click("#form button[type=submit]");
const answerAfterSending = async (page) => {
  await page.waitForFunction(() => !["", "Sending…"].includes(document.querySelector("#fs").textContent));
  return page.textContent("#fs");
};
// Cloudflare's widget: hands out a new single-use token when it starts and whenever it is reset.
const TURNSTILE = `let n=0,give;window.turnstile={render(box,o){give=()=>o.callback("token-"+(++n));setTimeout(give,50);return "w1"},reset(){setTimeout(give,50)}}`;

test("pressing Send before the database has answered still delivers the message", { skip }, () => visit(async ({ supabase, page, open }) => {
  supabase.delay = 1500;
  await open("contact.html");
  await fillIn(page);
  await send(page);
  assert.equal(await answerAfterSending(page), "Thank you. Your message has been sent.");
  assert.equal(new URL(page.url()).search, "", "the message must never appear in the address bar");
  const [request] = supabase.sent("POST", "contact-submit");
  assert.equal(request.json.message, "Please call me back");
}));

test("visitors read the server's reason and another way to get in touch, never a technical error", { skip }, () => visit(async ({ supabase, page, open }) => {
  await open("contact.html");
  for (const [status, error] of [[400, "Please complete the verification challenge."], [429, "Too many messages. Please try again later."], [503, "Message verification is temporarily unavailable."]]) {
    supabase.on("POST", "contact-submit", () => ({ status, body: { error } }));
    await fillIn(page);
    await page.evaluate(() => { document.querySelector("#fs").textContent = ""; });
    await send(page);
    const shown = await answerAfterSending(page);
    assert.ok(shown.startsWith(error), shown);
    assert.match(shown, /email us at \S+@\S+/);
  }
  supabase.on("POST", "contact-submit", () => "drop");
  await page.evaluate(() => { document.querySelector("#fs").textContent = ""; });
  await send(page);
  assert.match(await answerAfterSending(page), /^Sorry, your message could not be sent\. You can also email us at/);
  assert.equal(await page.inputValue("[name=msg]"), "Please call me back", "the text stays in the form after a failure");
}));

test("a message can be sent again after a failure, because each try gets a new human check", { skip }, () => visit(async ({ supabase, page, open, serve }) => {
  supabase.tables.site_settings[0].settings = { turnstileSiteKey: "0xSITEKEY" };
  serve("challenges.cloudflare.com", TURNSTILE);
  const used = new Set();
  supabase.on("POST", "contact-submit", ({ json }) => {
    if (!json.turnstile_token || used.has(json.turnstile_token)) return { status: 400, body: { error: "Verification failed. Please try again." } };
    used.add(json.turnstile_token);
    return used.size === 1 ? { status: 500, body: { error: "Your message could not be saved. Please try again later." } } : { body: { ok: true } };
  });
  await open("contact.html");
  await fillIn(page);
  await send(page); // sent before the check has finished: the form waits for it
  assert.match(await answerAfterSending(page), /could not be saved/);
  await page.evaluate(() => { document.querySelector("#fs").textContent = ""; });
  await send(page);
  assert.equal(await answerAfterSending(page), "Thank you. Your message has been sent.");
}));

test("a connection that never answers ends with a clear message", { skip }, () => visit(async ({ supabase, page, open }) => {
  supabase.on("POST", "contact-submit", () => new Promise(() => {}));
  await page.clock.install();
  await open("contact.html");
  await fillIn(page);
  await send(page);
  await page.waitForFunction(() => document.querySelector("#fs").textContent === "Sending…");
  await page.clock.fastForward(46000);
  assert.match(await answerAfterSending(page), /^This is taking too long, .* email us at/);
  assert.equal(await page.inputValue("[name=msg]"), "Please call me back");
}));

test("when the database is down, visitors see the saved copy within a few seconds", { skip }, () => visit(async ({ supabase, page, open }) => {
  supabase.on("GET", "/rest/v1/", () => "drop");
  const started = Date.now();
  await open("index.html");
  await page.waitForSelector(".deep img");
  assert.equal(await page.locator("#tiles .door").count(), 5);
  assert.equal(await page.locator("#latest .row").count(), 3);
  assert.ok(Date.now() - started < 5000, `took ${Date.now() - started} ms`);
}));

test("file names of photos are not shown to visitors as captions", { skip }, () => visit(async ({ supabase, page, open, origin }) => {
  const photo = { public_url: origin + "/hopealive-logo.jpg", category: "Education", media_type: "image", is_published: true, caption: "", alt_text: "" };
  supabase.tables.media_assets.push({ ...photo, id: "1", filename: "Full Name age 9.jpg", display_name: "Full Name age 9.jpg" }, { ...photo, id: "2", filename: "b.jpg", display_name: "Sports day" });
  await open("gallery.html");
  await page.waitForSelector("#gal figure");
  const html = await page.innerHTML("main");
  assert.ok(!html.includes("Full Name"), "the file name must not reach the page");
  assert.ok(html.includes("Sports day"));
}));
