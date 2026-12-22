// The public pages, as a visitor sees and uses them.
import test from "node:test";
import assert from "node:assert/strict";
import { openSite, skip } from "./helpers/browser.mjs";

const visit = async (run) => { const site = await openSite(); try { await run(site); } finally { await site.close(); } };

const addPhotos = ({ supabase, origin }, extra = {}) => {
  for (const name of ["Sports day", "Reading club", "Music lesson"]) {
    supabase.tables.media_assets.push({ id: name, filename: "Full Name age 9.jpg", display_name: name, caption: "", alt_text: "", category: "Education", media_type: "image", public_url: origin + "/hopealive-home-team.jpg", is_published: true, ...extra });
  }
};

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
      assert.ok(box.x + box.width <= photo.x || box.x >= photo.x + photo.width || box.y + box.height <= photo.y, `${button} covers the photo at ${width} pixels`);
    }
  }
}));
