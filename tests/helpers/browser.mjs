// Opens the site's real pages in Chrome, with the fake Supabase in place of the live project.
// Library files come from node_modules, and every other outside address is blocked.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { FakeSupabase } from "./fake-supabase.mjs";

const PRODUCTION = "https://thnrxtxhkmfqnoooqcwc.supabase.co";
// HOPEALIVE_SITE_ROOT lets the same tests run against another copy of the site, for example an older version.
const root = resolve(process.env.HOPEALIVE_SITE_ROOT || fileURLToPath(new URL("../..", import.meta.url)));
const modules = fileURLToPath(new URL("../../node_modules/", import.meta.url));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg" };
const LIBRARIES = [
  [/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@/, "@supabase/supabase-js/dist/umd/supabase.js"],
  [/cdn\.jsdelivr\.net\/npm\/jszip@/, "jszip/dist/jszip.min.js"],
  [/cdn\.jsdelivr\.net\/npm\/dompurify@/, "dompurify/dist/purify.min.js"],
];
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" };

let chromium = null;
try { ({ chromium } = await import("playwright-core")); } catch { /* handled below */ }
if (!chromium && process.env.CI) throw new Error("The browser tests must run in CI. Run npm ci first.");
export const skip = chromium ? false : "run npm ci first to include the browser tests";

// "city: true" draws the 3D city, for the tests that look at it. The others get the still picture, as visitors without a graphics chip do.
export async function openSite({ city = false } = {}) {
  const supabase = new FakeSupabase();
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    if (/^\/(rest|auth|storage|functions)\/v1\//.test(url.pathname)) {
      if (request.method === "OPTIONS") return response.writeHead(200, CORS).end();
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const answer = await supabase.handle({ method: request.method, url, headers: request.headers, body: Buffer.concat(chunks) });
      if (answer === "drop") return request.socket.destroy();
      const { status = 200, body, raw, headers = {} } = answer;
      response.writeHead(status, { ...CORS, "content-type": "application/json", ...headers });
      return response.end(raw || (typeof body === "string" ? body : JSON.stringify(body)));
    }
    const file = resolve(root, "." + decodeURIComponent(url.pathname));
    try {
      if (!file.startsWith(root + sep)) throw new Error("outside the site");
      let content = await readFile(file);
      if ([".html", ".js"].includes(extname(file))) content = content.toString().replaceAll(PRODUCTION, origin);
      response.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" }).end(content);
    } catch { response.writeHead(404).end("Not found"); }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const origin = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launch({ channel: "chrome", args: ["--no-sandbox", "--disable-background-networking", "--disable-component-update", "--enable-unsafe-swiftshader"] });
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  context.setDefaultTimeout(city ? 30000 : 15000);
  await context.addInitScript((city) => {
    const own = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, options) { return kind !== "webgl2" ? own.call(this, kind, options) : city ? own.call(this, kind, { ...options, failIfMajorPerformanceCaveat: false }) : null; };
  }, city);
  const outside = new Map();
  await context.route((url) => url.origin !== origin, async (route) => {
    const address = route.request().url();
    const library = LIBRARIES.find(([pattern]) => pattern.test(address));
    if (library) return route.fulfill({ contentType: "text/javascript", body: await readFile(modules + library[1]) });
    for (const [part, script] of outside) if (address.includes(part)) return route.fulfill({ contentType: "text/javascript", body: script });
    return route.abort();
  });
  const page = await context.newPage();
  const dialogs = [];
  let answerDialogs = true;
  page.on("dialog", async (dialog) => { dialogs.push(dialog.message()); await (answerDialogs ? dialog.accept() : dialog.dismiss()); });
  return {
    supabase, page, dialogs, origin,
    answer(yes) { answerDialogs = yes; },
    serve(part, script) { outside.set(part, script); },
    open: (path) => page.goto(origin + "/" + path),
    status: () => page.textContent("#status"),
    waitForStatus: (pattern) => page.waitForFunction((source) => new RegExp(source).test(document.querySelector("#status").textContent), pattern.source),
    // Puts a signed-in session in the browser and opens the admin page.
    async openAdmin(tab) {
      await context.addInitScript((session) => localStorage.setItem("sb-127-auth-token", JSON.stringify(session)), supabase.session());
      await page.goto(origin + "/admin.html");
      await page.waitForSelector("#logout");
      await page.waitForSelector("#messages h2");
      if (tab) await page.click(`[data-tab=${tab}]`);
    },
    async close() { await browser.close(); server.closeAllConnections(); await new Promise((done) => server.close(done)); },
  };
}
