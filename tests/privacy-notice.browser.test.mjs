// The privacy notice has to stay true when the website changes.
import test from "node:test";
import assert from "node:assert/strict";
import { openSite, skip } from "./helpers/browser.mjs";

const visit = async (run) => { const site = await openSite(); try { await run(site); } finally { await site.close(); } };
const PAGES = ["index.html", "about.html", "programmes.html", "team.html", "gallery.html", "blog.html", "contact.html", "get-involved.html", "privacy.html"];
// The outside addresses the public pages use, and the company the notice names for each. Supabase and GitHub
// are always there: they keep the data and the pages, and are replaced by this computer during the tests.
// What the browser may keep, as the notice says: light or dark, and how the picture at the top stood.
const NOTES = ["hopealive-mode", "hopealive-city"];
const COMPANIES = { "cdn.jsdelivr.net": "jsDelivr", "challenges.cloudflare.com": "Cloudflare" };

test("every page links to the privacy notice, and the contact form does so before the Send button", { skip }, () => visit(async ({ page, open }) => {
  for (const address of PAGES) {
    await open(address);
    assert.equal(await page.locator('footer a[href="privacy.html"]').count(), 1, address);
  }
  await open("contact.html");
  assert.ok(await page.evaluate(() => {
    const link = document.querySelector('#form a[href="privacy.html"]'), send = document.querySelector('#form button[type="submit"]');
    return link.compareDocumentPosition(send) & Node.DOCUMENT_POSITION_FOLLOWING;
  }));
}));

test("the notice names every company the pages contact, and the browser keeps only the two notes it speaks of", { skip }, () => visit(async ({ supabase, page, open, origin }) => {
  supabase.tables.site_settings[0].settings = { turnstileSiteKey: "key", whatsapp: "2348000000000" };
  supabase.tables.media_assets.push({ id: "1", display_name: "Sports day", caption: "", alt_text: "", category: "Education", media_type: "image", public_url: origin + "/hopealive-home-team.jpg", is_published: true });
  const hosts = new Set();
  page.on("request", (request) => { const url = new URL(request.url()); if (url.protocol.startsWith("http") && url.origin !== origin) hosts.add(url.host); });
  for (const address of PAGES) {
    await open(address);
    await page.waitForFunction(() => galleryItems.length === 1);
    await page.waitForLoadState("networkidle");
    if (address === PAGES[0]) await page.locator(".daynight").click();
    const saved = await page.evaluate(async () => [document.cookie, ...Object.keys(localStorage), ...Object.keys(sessionStorage), ...(await indexedDB.databases()).map(({ name }) => name)].filter(Boolean));
    assert.ok(saved.includes(NOTES[0]), "the choice of light or dark");
    assert.deepEqual(saved.filter((name) => !NOTES.includes(name)), [], address);
  }
  assert.deepEqual(await page.context().cookies(), []);
  assert.ok(hosts.has("challenges.cloudflare.com"), "the human check on the contact page is part of this test");
  const named = await page.locator("#companies dt").allTextContents(); // the last page visited is the notice
  assert.deepEqual([...hosts].filter((host) => !named.includes(COMPANIES[host])), [], "add these to the privacy notice and to COMPANIES");
  assert.ok(named.includes("Supabase") && named.includes("GitHub"));
  assert.match(await page.locator("main").innerText(), /two small notes .*light or dark/);
}));

test("the notice shows the address from the website settings, and is marked as a draft while questions are open", { skip }, () => visit(async ({ supabase, page, open }) => {
  supabase.tables.site_settings[0].settings = { email: "office@example.org" };
  await open("privacy.html");
  await page.waitForFunction(() => [...document.querySelectorAll("[data-email]")].every((link) => link.textContent === "office@example.org" && link.getAttribute("href") === "mailto:office@example.org"));
  const unfinished = await page.locator("main .gap").count() > 0;
  assert.equal(await page.locator("main .draft").count() > 0, unfinished, "the draft box belongs to a notice with yellow gaps, and only to that");
  assert.equal(await page.locator('meta[name="robots"][content="noindex"]').count() > 0, unfinished, "search engines should list the finished notice only");
}));
