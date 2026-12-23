// The look of the public pages: the 3D city, the doors and the evening, and what remains when 3D or movement is not possible.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { openSite, skip } from "./helpers/browser.mjs";

const visit = async (run, how) => { const site = await openSite(how); try { await run(site); } finally { await site.close(); } };
const read = (name) => readFile(new URL("../" + name, import.meta.url), "utf8");
const PAGES = ["index.html", "about.html", "programmes.html", "team.html", "gallery.html", "blog.html", "post.html?p=a-post", "contact.html", "get-involved.html", "privacy.html"];
const STATS = [{ n: "700+ ", l: "girls reached" }, { n: "200+", l: "students supported" }, { n: "7", l: "communities" }, { n: "5", l: "scholarships" }];
const fill = ({ supabase, origin }) => {
  supabase.tables.site_settings[0].settings = { stats: STATS, whatsapp: "2348000000000", phone: "+234 800 000 0000", bank: { bank: "Bank", name: "HopeAlive", number: "0123456789" } };
  supabase.tables.posts.push({ id: "1", slug: "a-post", title: "A post", excerpt: "Short text", body_html: "<p>Hello</p>", category: "News", tags: ["arts"], author: "HopeAlive", featured_image: "", published_at: "2026-12-01", is_draft: false, media: [] });
  for (let i = 0; i < 14; i++) supabase.tables.media_assets.push({ id: String(i), display_name: "Photo " + i, caption: "", alt_text: "", category: "Education", media_type: "image", public_url: origin + "/hopealive-home-team.jpg", is_published: true });
};
const ready = (page) => page.waitForFunction(() => typeof galleryItems !== "undefined" && galleryItems.length === 14);

test("no page scrolls sideways, from a small phone to a wide screen", { skip }, () => visit(async (site) => {
  fill(site);
  for (const width of [320, 390, 768, 1280]) {
    await site.page.setViewportSize({ width, height: 800 });
    for (const address of PAGES) {
      await site.open(address);
      await ready(site.page);
      assert.equal(await site.page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `${address} at ${width} pixels`);
    }
  }
}));

test("in the evening city every figure has a building with exactly that many lights", { skip }, () => visit(async (site) => {
  const { page } = site;
  fill(site);
  await site.open("index.html");
  await ready(page);
  assert.equal(await page.evaluate(() => Boolean(document.querySelector(".evening").city)), false, "it waits until the visitor comes near");
  await page.evaluate(() => document.querySelector("#impact").scrollIntoView());
  await page.waitForFunction(() => document.querySelector(".evening").city);
  const lit = await page.evaluate(() => document.querySelector(".evening").city.lit);
  assert.deepEqual(lit.sort((a, b) => a.index - b.index).map(({ windows }) => windows), [700, 200, 7, 5]);
  assert.deepEqual(await page.evaluate(async () => { const host = document.createElement("div"); host.style.cssText = "width:300px;height:300px"; document.body.append(host); const { perLight, lit } = await HopeCity.mount(host, { numbers: [5000, 0, 40] }); return { perLight, lit }; }), { perLight: 4, lit: [{ index: 0, windows: 1250 }, { index: 2, windows: 10 }] });
  await page.waitForFunction(() => document.querySelector("[data-stat='0'] b").textContent === "700+"); // counted up to the real figure
  await page.locator("[data-stat='1']").focus();
  await page.keyboard.press("Enter");
  assert.equal(await page.getAttribute("[data-stat='1']", "aria-pressed"), "true");
  assert.equal(await page.evaluate(() => document.querySelector(".evening").city.focused), 1);
  await page.keyboard.press("Enter");
  assert.equal(await page.getAttribute("[data-stat='1']", "aria-pressed"), "false");
}, { city: true }));

test("from page to page the city stays: the next page starts where the visitor last saw it", { skip }, () => visit(async (site) => {
  const { page } = site;
  fill(site);
  await page.addInitScript(() => { // note what each page asks of the city
    let engine; window.asked = [];
    Object.defineProperty(window, "HopeCity", { get: () => engine, set: (made) => { engine = { mount: (host, options) => { asked.push({ from: options.from, time: options.time }); return made.mount(host, options); } }; } });
    addEventListener("pagereveal", (event) => { window.smooth = Boolean(event.viewTransition); });
  });
  const city = () => page.evaluate(() => document.querySelector(".hero .city, .top .city").city.state());
  const arrived = (time) => page.waitForFunction((to) => { const made = document.querySelector(".hero .city, .top .city").city; return made && Math.abs(made.state().time - to) < .001; }, time);
  await site.open("index.html");
  await ready(page); await arrived(.03);
  assert.equal((await page.evaluate(() => asked[0])).from, null, "the first page has nothing to continue");
  await page.waitForTimeout(300);
  const before = await city();
  await page.locator("nav a", { hasText: "Contact" }).first().click();
  await page.waitForURL(/contact/); await arrived(.765);
  const { from, time } = await page.evaluate(() => asked[0]);
  assert.equal(time, .765);
  assert.equal(from.time, .03, "it is still morning when the visitor arrives");
  assert.ok(from.lived >= before.lived && (await city()).lived >= from.lived, "the people walk on from where they were");
  for (const key of ["x", "y", "unit"]) assert.ok(Math.abs(from[key] - before[key]) < 1, `${key}: ${from[key]} instead of ${before[key]}`);
  assert.ok(await page.evaluate(() => smooth), "the browser takes over the last picture");
  await page.waitForFunction(() => getComputedStyle(document.querySelector(".top h1")).color === "rgb(255, 246, 226)"); // light letters once the sun goes down
  await page.locator("nav a", { hasText: "Home" }).first().click();
  await page.waitForURL(/index/); await arrived(.03);
  await page.waitForFunction(() => !document.documentElement.classList.contains("late") && getComputedStyle(document.querySelector(".hero h1")).color === "rgb(42, 30, 20)");
}, { city: true }));

test("people in the 3D city come and go through doors that open, and never through a wall or each other", async () => {
  const parts = {}; // what the city keeps to itself
  new Function("window", (await read("city.js")).replace("window.HopeCity = { mount };", "Object.assign(window, { plan, ways, people, whereabouts, life, doorOf, seenFrom });"))(parts);
  const { plan, ways, people, whereabouts, life, doorOf, seenFrom } = parts, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  for (const numbers of [[700, 300, 200, 50, 7, 5], [700, 200, 7, 5], [5000, 0, 40], [7], [12, 9, 8, 7, 6, 5, 4, 3]]) {
    const { buildings } = plan(numbers), streets = ways(buildings), town = people(streets), used = new Set(), before = [], city = numbers.join();
    for (let time = 0; time < town.day; time += .2) {
      const { open } = life(time * 1000, null, town, buildings), where = town.folk.map((one) => whereabouts(one, (time + one.start) % town.day)), seen = where.map((spot) => spot && !spot.inside ? spot : null);
      seen.forEach((spot, i) => {
        if (time && Boolean(spot) !== Boolean(before[i])) { // somebody comes or goes: through an open door, or so far down the path that no screen shows it
          const at = spot || before[i], door = buildings.findIndex((b) => far(doorOf(b), at) < .8);
          if (door < 0) assert.ok(seenFrom(at.x, at.z)[1] > 20, `${city}: somebody vanishes in the open after ${time.toFixed(1)} s`);
          else { assert.ok(open[door] > .9, `${city}: door ${door} is closed after ${time.toFixed(1)} s`); used.add(door); }
        }
        before[i] = spot; if (!spot) return;
        assert.ok(spot.near < .45 || buildings.every((b) => Math.max(Math.abs(b.x - spot.x), Math.abs(b.z - spot.z)) > b.width / 2 + .1), `${city}: somebody walks into a wall`);
        for (const other of seen.slice(i + 1)) assert.ok(!other || far(spot, other) > .2, `${city}: two people walk through each other after ${time.toFixed(1)} s`);
      });
    }
    assert.deepEqual([...used].sort(), streets.doors.map(({ id }) => id), `${city}: every door with a way is used`);
  }
});

test("the button turns day into night on every page, and the choice lasts", { skip }, () => visit(async (site) => {
  const { page } = site;
  fill(site);
  await page.addInitScript(() => { // which mode is set when the page begins to appear?
    new MutationObserver((_, watch) => { if (document.body) { window.atStart = document.documentElement.dataset.mode; watch.disconnect(); } }).observe(document, { childList: true, subtree: true });
  });
  const button = page.locator(".daynight"), paper = (colour) => page.waitForFunction((c) => getComputedStyle(document.body).backgroundColor === c, colour);
  const DAY = "rgb(255, 255, 255)", NIGHT = "rgb(20, 17, 43)";
  await site.open("index.html");
  await ready(page); await paper(DAY);
  assert.equal(await button.getAttribute("aria-checked"), "false");
  await button.click();
  await paper(NIGHT);
  assert.equal(await button.getAttribute("aria-checked"), "true");
  await page.waitForFunction(() => { const { time, lights } = document.querySelector(".hero .city").city.state(); return time === 1 && lights === 1; }); // night over the city, and the windows are lit
  await site.open("about.html");
  assert.equal(await page.evaluate(() => atStart), "dark", "the next page starts dark, without a white flash");
  await paper(NIGHT);
  await button.focus();
  await page.keyboard.press("Space");
  await paper(DAY);
  await page.emulateMedia({ colorScheme: "dark" }); // the visitor's own choice counts more than the setting of the device
  await site.open("blog.html");
  await paper(DAY);
  await page.evaluate(() => localStorage.removeItem("hopealive-mode"));
  await site.open("blog.html");
  await paper(NIGHT);
}, { city: true }));

test("the lettering has the letters of Igbo and Yoruba and the naira sign", { skip }, () => visit(async (site) => {
  await site.open("blog.html");
  for (const text of ["ỤụỌọỊịṄṅ", "ẸẹṢṣ", "₦"]) assert.ok(await site.page.evaluate((letters) => document.fonts.load("17px Lexend", letters).then((faces) => faces.length > 0 && faces.every((face) => face.status === "loaded")), text), text);
}));

test("every page asks for the smooth change itself, and the menu stays until the next page is there", { skip }, () => visit(async (site) => {
  for (const address of PAGES) {
    const html = await readFile(new URL("../" + address.split("?")[0], import.meta.url), "utf8");
    assert.ok(html.indexOf("@view-transition{navigation:auto}") > 0 && html.indexOf("@view-transition") < html.indexOf('rel="stylesheet"'), address + ": Chrome often reads the rule too late when it stands in a style file");
    assert.ok(html.indexOf('localStorage.getItem("hopealive-mode")') > 0 && html.indexOf("hopealive-mode") < html.indexOf('rel="stylesheet"'), address + ": day or night is decided before the page appears");
    assert.ok(html.includes('rel="expect" href="#ready"') && html.indexOf('id="ready"') > html.indexOf('src="template.js"'), address + ": the top bar is there from the first picture");
  }
  const { page } = site;
  fill(site);
  await page.setViewportSize({ width: 390, height: 760 });
  await site.open("index.html");
  await page.locator("#bg").click();
  await page.evaluate(() => { document.addEventListener("click", (event) => { if (event.target.closest("#menu a")) event.preventDefault(); }); });
  await page.locator("#menu a", { hasText: "Gallery" }).click();
  assert.equal(await page.getAttribute("#bg", "aria-expanded"), "true");
  await page.evaluate(() => dispatchEvent(new Event("pagehide")));
  assert.equal(await page.getAttribute("#bg", "aria-expanded"), "false", "a visitor who comes back finds it closed");
}));

test("on a phone the WhatsApp button keeps out of the way while reading, and keeps its name", { skip }, () => visit(async (site) => {
  const { page } = site;
  fill(site);
  site.supabase.tables.site_settings[0].settings.whatsapp = "+234 800 000-0000";
  await page.setViewportSize({ width: 390, height: 760 });
  await site.open("programmes.html");
  await ready(page);
  const button = page.getByRole("link", { name: "WhatsApp", exact: true }), narrow = (yes) => page.waitForFunction((small) => (document.querySelector(".wa").offsetWidth < 60) === small, yes);
  await narrow(false);
  await page.evaluate(() => scrollTo({ top: 600, behavior: "instant" }));
  await narrow(true);
  assert.equal(await button.count(), 1);
  assert.equal(await button.getAttribute("href"), "https://wa.me/2348000000000", "WhatsApp does not accept a + or spaces");
}));

test("the 3D city rests when nobody touches the page, and wakes up again", { skip }, () => visit(async (site) => {
  const { page } = site;
  fill(site);
  await page.setViewportSize({ width: 360, height: 560 });
  await page.clock.install();
  await page.addInitScript(() => { window.pictures = 0; const draw = WebGL2RenderingContext.prototype.drawArrays; WebGL2RenderingContext.prototype.drawArrays = function (...what) { window.pictures++; return draw.apply(this, what); }; });
  await site.open("about.html");
  await page.waitForFunction(() => window.pictures > 0);
  const drawn = async () => { const before = await page.evaluate(() => pictures); await page.clock.runFor(120); return await page.evaluate(() => pictures) - before; };
  await page.clock.fastForward(4000);
  assert.ok(await drawn() > 0, "children walk and the kite flies");
  await page.clock.fastForward(46_000);
  await page.clock.runFor(100);
  assert.equal(await drawn(), 0, "a forgotten page costs no battery");
  await page.mouse.move(200, 300);
  assert.ok(await drawn() > 0);
}, { city: true }));

test("when a phone takes the 3D away the city comes back as it is now, and the second time a still picture stands in", { skip }, () => visit(async (site) => {
  const { page } = site;
  fill(site);
  await page.setViewportSize({ width: 390, height: 640 });
  await site.open("about.html");
  const lose = () => page.evaluate(() => { const host = document.querySelector(".top .city"); window.gone = host.city; host.querySelector("canvas").getContext("webgl2").getExtension("WEBGL_lose_context").loseContext(); });
  await page.waitForSelector(".top .city-on canvas");
  await lose();
  await page.locator(".daynight").click(); // the visitor switches while there is no city
  const back = (time, late) => page.waitForFunction(([time, late]) => { const { city } = document.querySelector(".top .city"); return city && city !== gone && Math.abs(city.state().time - time) < .001 && document.documentElement.classList.contains("late") === late; }, [time, late]);
  await back(.97, true); // light letters over the night
  await page.waitForSelector(".top .city-on canvas");
  await page.locator(".daynight").click();
  await back(.1, false);
  await lose();
  await page.waitForSelector(".top .city.flat");
  assert.equal(await page.locator(".top canvas").count(), 0);
}, { city: true }));

test("the doors open with the keyboard, one at a time, and a closed room cannot be reached", { skip }, () => visit(async (site) => {
  const { page } = site;
  fill(site);
  await site.open("index.html");
  await ready(page);
  const state = () => page.evaluate(() => [...document.querySelectorAll(".doors .door")].map((door) => (door.querySelector(".leaf").getAttribute("aria-expanded") === "true" ? "open" : "closed") + (door.querySelector(".room").inert ? "" : "+")));
  assert.deepEqual(await state(), ["closed", "closed", "closed", "closed", "closed"]);
  await page.locator(".leaf").first().focus();
  await page.keyboard.press("Enter");
  assert.deepEqual(await state(), ["open+", "closed", "closed", "closed", "closed"]);
  await page.locator(".leaf").nth(1).focus();
  await page.keyboard.press("Space");
  assert.deepEqual(await state(), ["closed", "open+", "closed", "closed", "closed"]);
  assert.match(await page.locator(".room").nth(1).innerText(), /Educational opportunity/);
}));

test("without 3D a still picture stands in, and every figure and text is there", { skip }, () => visit(async (site) => {
  const { page } = site;
  fill(site);
  await site.open("index.html");
  await ready(page);
  await page.waitForSelector(".hero .city.flat");
  await page.evaluate(() => document.querySelector("#impact").scrollIntoView());
  await page.waitForSelector("#impact .city.flat");
  assert.deepEqual(await page.locator("#stats b").allTextContents(), ["700+", "200+", "7", "5"]);
  assert.equal(await page.isVisible("#lights-note"), false, "it would speak of lights that are not there");
  await page.locator("[data-stat='2']").click();
  assert.equal(await page.getAttribute("[data-stat='2']", "aria-pressed"), "false");
}));

test("with reduced motion everything is in its final place at once", { skip }, () => visit(async (site) => {
  const { page } = site;
  fill(site);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await site.open("index.html");
  await ready(page);
  assert.deepEqual(await page.locator("#stats b").allTextContents(), ["700+", "200+", "7", "5"]);
  assert.equal(await page.locator(".turn-hint").count(), 0);
  await site.open("programmes.html");
  await ready(page);
  await page.waitForFunction(() => document.querySelectorAll(".pill .door.open").length === 5);
}));

test("before the first post there is no empty news section, and the blog says so", { skip }, () => visit(async (site) => {
  const { page, supabase } = site;
  fill(site);
  supabase.tables.posts.length = 0;
  await site.open("index.html");
  await ready(page);
  await page.waitForSelector("#stats b", { state: "attached" });
  await page.waitForTimeout(200);
  assert.equal(await page.isVisible("#news"), false);
  await site.open("blog.html");
  await page.waitForFunction(() => /No posts yet/.test(document.querySelector("#posts").innerText));
  assert.equal(await page.locator("#side .wd").count(), 1, "no empty lists of posts, categories and tags");
}));

test("a trustee's photo that cannot be shown gives way to the initials", { skip }, () => visit(async (site) => {
  const { page, supabase } = site;
  fill(site);
  supabase.tables.site_settings[0].settings.team = [
    { n: "Ada Obi", r: "Chairman", p: "www.linkedin.com/in/ada-obi", b: "A page is not a photo." },
    { n: "Ben Eze", r: "Trustee", p: "hopealive-home-team.jpg", b: "" },
    { n: "Chi  Uba", r: "Secretary", p: "", b: "" },
  ];
  await site.open("team.html");
  await ready(page);
  await page.waitForFunction(() => document.querySelectorAll("#crew .av img").length === 1);
  assert.deepEqual(await page.locator("#crew .av").allTextContents(), ["AO", "", "CU"]);
  assert.equal(await page.locator("#crew .av img").evaluate(async (img) => { await img.decode(); return img.alt; }), "Ben Eze");
}));

test("a shared link shows a title, a text and a picture", async () => {
  const picture = await readFile(new URL("../share.jpg", import.meta.url));
  assert.ok(picture.length < 300_000, "WhatsApp leaves out large pictures");
  const seen = new Set();
  for (const address of PAGES) {
    const html = await readFile(new URL("../" + address.split("?")[0], import.meta.url), "utf8"), said = (name) => html.match(new RegExp(`<meta property="og:${name}" content="([^"]+)">`))?.[1];
    assert.equal(said("image"), "https://offlinevibes-star.github.io/Hopealive/share.jpg", address + ": the full address, because other websites read it");
    assert.ok(said("title") && said("description") && said("image:alt"), address);
    assert.ok(!seen.has(said("title")), address + " has a title of its own"); seen.add(said("title"));
  }
});

test("the admin page keeps its own look, and the 3D city stays lighter than a photo", async () => {
  const admin = await read("admin.html");
  assert.ok(admin.includes('href="style.css"') && !admin.includes("site.css"));
  assert.ok(gzipSync(await read("city.js")).length < 24_000);
});
