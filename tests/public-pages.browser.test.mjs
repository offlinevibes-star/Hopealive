// The public pages for every visitor: what they ask the database for, and how they work without a mouse.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { openSite, skip } from "./helpers/browser.mjs";

const visit = async (run) => { const site = await openSite(); try { await run(site); } finally { await site.close(); } };
const PAGES = ["index.html", "about.html", "programmes.html", "team.html", "gallery.html", "blog.html", "post.html?p=a-post", "contact.html", "get-involved.html", "privacy.html"];
// What visitors may read about a photo. Everything else, such as the original file name, is for administrators.
const PUBLIC_COLUMNS = ["display_name", "caption", "alt_text", "category", "media_type", "public_url", "is_published", "created_at"];

const addPhotos = ({ supabase, origin }, extra = {}) => {
  for (const name of ["Sports day", "Reading club", "Music lesson"]) {
    supabase.tables.media_assets.push({ id: name, filename: "Full Name age 9.jpg", display_name: name, caption: "", alt_text: "", category: "Education", media_type: "image", public_url: origin + "/hopealive-home-team.jpg", is_published: true, ...extra });
  }
};
const focused = (page) => page.evaluate(() => { const here = document.activeElement; return { label: here.getAttribute("aria-label") || here.className || here.tagName, inViewer: Boolean(here.closest("#lb")) }; });

test("the site never asks for file names, so the database can keep them private", { skip }, () => visit(async (site) => {
  const { supabase, page, open } = site;
  addPhotos(site);
  // The database refuses the whole question when it contains a column that visitors may not read.
  supabase.on("GET", "/rest/v1/media_assets", ({ url }) => {
    const asked = [...url.searchParams.get("select").split(","), ...url.searchParams.get("order").split(".").slice(0, 1), "is_published"];
    if (!asked.every((column) => PUBLIC_COLUMNS.includes(column))) return { status: 401, body: { code: "42501", message: "permission denied for table media_assets" } };
  });
  await open("gallery.html");
  await page.waitForSelector("#gal .gal-image");
  assert.equal(await page.locator("#gal .gal-image").count(), 3);
}));

test("in the large frame of the gallery a tall photo is shown whole, and a wide one fills it", { skip }, () => visit(async (site) => {
  const { page, open, origin } = site;
  const fitted = () => page.locator("#gallery-slide-image").evaluate((image) => image.complete && image.naturalWidth > 0 && getComputedStyle(image).objectFit);
  addPhotos(site, { public_url: origin + "/tall.svg" });
  await page.route(/tall\.svg/, (route) => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="500"/>' }));
  await open("gallery.html");
  await page.waitForSelector("#gallery-slideshow.tall");
  assert.equal(await fitted(), "contain");
  for (const photo of site.supabase.tables.media_assets) photo.public_url = origin + "/hopealive-home-team.jpg";
  await open("gallery.html");
  await page.waitForFunction(() => document.querySelector("#gallery-slide-image").naturalWidth > 0);
  assert.equal(await fitted(), "cover");
}));

test("photos on the home page open and close with the keyboard", { skip }, () => visit(async (site) => {
  const { page, open } = site;
  addPhotos(site);
  await open("index.html");
  await page.waitForSelector("#strip img");
  await page.locator("#moments h2").evaluate((heading) => { heading.tabIndex = -1; heading.focus(); });
  await page.keyboard.press("Tab");
  assert.equal((await focused(page)).label, "View photo: Sports day");
  await page.keyboard.press("Enter");
  await page.waitForSelector("#lb.on");
  assert.equal(await page.textContent("#lc"), "Sports day");
  await page.keyboard.press("Escape");
  await page.waitForSelector("#lb:not(.on)", { state: "attached" });
  assert.equal((await focused(page)).label, "View photo: Sports day", "the visitor continues where they were");
}));

test("an opened photo fills the viewer on a computer and on a phone", { skip }, () => visit(async (site) => {
  const { page, open } = site;
  addPhotos(site);
  for (const [width, height] of [[1200, 900], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await open("gallery.html");
    await page.locator(".gal-open").first().click();
    await page.waitForSelector("#lb.on");
    const photo = await page.locator("#lb .lb-image").boundingBox();
    assert.ok(photo.width > width * 0.7, `the photo is only ${Math.round(photo.width)} of ${width} pixels wide`);
    for (const button of [".viewer-close", ".pv", ".nx"]) {
      const box = await page.locator("#lb " + button).boundingBox();
      assert.ok(box.x + box.width <= photo.x || box.x >= photo.x + photo.width || box.y + box.height <= photo.y || box.y >= photo.y + photo.height, `${button} covers the photo at ${width} pixels`);
    }
  }
}));

test("Next and Previous can be pressed again and again with the keyboard", { skip }, () => visit(async (site) => {
  const { page, open } = site;
  addPhotos(site);
  await open("gallery.html");
  await page.locator(".gal-open").first().click();
  await page.waitForSelector("#lb.on");
  await page.locator("#lb .nx").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  assert.equal(await page.textContent("#lb-count"), "3 / 3");
  assert.ok(await page.locator("#lb.on").count(), "the viewer is still open");
}));

// One second of plain colour. With a file that cannot be played, Chrome switches the video's own buttons off and the focus is lost.
const VIDEO = "data:video/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAIVEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHYTbuMU6uEElTDZ1OsggEeTbuMU6uEHFO7a1OsggH/7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsirXsYMPQkBNgI1MYXZmNjAuMTYuMTAwV0GNTGF2ZjYwLjE2LjEwMESJiECPQAAAAAAAFlSua8GuAQAAAAAAADjXgQFzxYhJSiAtZs0k75yBACK1nIN1bmSIgQCGhVZfVlA4g4EBI+ODhB3NZQDgibCBILqBIJqBAhJUw2f8c3OgY8CAZ8iaRaOHRU5DT0RFUkSHjUxhdmY2MC4xNi4xMDBzc9ZjwItjxYhJSiAtZs0k72fIoUWjh0VOQ09ERVJEh5RMYXZjNjAuMzEuMTAyIGxpYnZweGfIoUWjiERVUkFUSU9ORIeTMDA6MDA6MDEuMDAwMDAwMDAwAB9DtnXb54EAo7+BAACA0AIAnQEqIAAgAABHCIWFiIWEiAICAnWqA/gCCCEIPQD+/olof/esr71lfesr/vWV/79pe+0vfaX+oQCjlYEB9ACxAQABEBAAGAAYWC/0AAhwABxTu2uRu4+zgQC3iveBAfGCAZ/wgQM=";
test("the Tab key stays inside the open photo viewer, in both directions", { skip }, () => visit(async (site) => {
  const { page, open, supabase } = site;
  addPhotos(site);
  Object.assign(supabase.tables.media_assets[1], { media_type: "video", public_url: VIDEO });
  await open("gallery.html");
  await page.locator(".gal-open").first().click();
  await page.waitForSelector("#lb.on");
  for (const key of ["Tab", "Shift+Tab"]) {
    for (let press = 1; press <= 7; press++) {
      await page.keyboard.press(key);
      assert.ok((await focused(page)).inViewer, `${key} ${press} left the viewer`);
    }
  }
  await page.locator("#lb .lb-image").click(); // clicking the picture takes the focus off the buttons
  await page.keyboard.press("Tab");
  assert.ok((await focused(page)).inViewer);
  await page.keyboard.press("ArrowRight"); // the video has controls of its own
  await page.waitForFunction(() => document.querySelector("#lb .lb-video").readyState >= 2);
  for (let press = 1; press <= 20; press++) {
    await page.keyboard.press("Tab");
    assert.ok((await focused(page)).inViewer, `Tab ${press} left the viewer at the video`);
  }
}));

test("no page has a known accessibility problem", { skip }, () => visit(async (site) => {
  const { supabase, page, open, origin } = site;
  addPhotos(site);
  supabase.tables.site_settings[0].settings = { stats: [{ n: "250", l: "children supported" }], bank: { bank: "Bank", name: "HopeAlive", number: "0123456789" }, phone: "+234 800 000 0000", whatsapp: "2348000000000", social: { Facebook: "https://facebook.com/x" } };
  supabase.tables.posts.push({ id: "1", slug: "a-post", title: "A post", excerpt: "Short text", body_html: "<p>Hello</p>", category: "News", tags: ["arts"], author: "HopeAlive", featured_image: "", published_at: "2026-12-01", is_draft: false, media: [{ type: "image", url: origin + "/hopealive-home-team.jpg", caption: "" }] });
  const axe = await readFile(new URL("../node_modules/axe-core/axe.min.js", import.meta.url), "utf8");
  for (const colorScheme of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme }); // a visitor who has not used the switch gets the setting of the device
    for (const address of PAGES) {
      await open(address);
      await page.waitForFunction(() => galleryItems.length === 3);
      await page.waitForTimeout(200);
      await page.addScriptTag({ content: axe });
      const problems = await page.evaluate(() => axe.run(document, { runOnly: ["wcag2a", "wcag2aa"] }).then(({ violations }) => violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(" ")).join(", ")}`)));
      assert.deepEqual(problems, [], address + ", " + colorScheme);
    }
  }
}));
