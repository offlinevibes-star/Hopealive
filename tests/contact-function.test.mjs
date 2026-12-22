// Runs the real contact-submit function with stand-ins for Supabase, Cloudflare and the email service.
import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const state = globalThis.contactTest = { env: {} };
const CLIENT = `export const createClient = () => ({
  rpc: async (name, { p_key_hash, p_limit }) => { const t = globalThis.contactTest; if (t.limiterDown) return { data: null, error: {} }; const n = (t.counts.get(p_key_hash) || 0) + 1; t.counts.set(p_key_hash, n); return { data: n <= p_limit, error: null }; },
  from: () => ({ insert: async (row) => { globalThis.contactTest.messages.push(row); return { error: null }; } }),
});`;
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("jsr:")) return { url: "data:text/javascript,", shortCircuit: true };
    if (specifier.startsWith("https://esm.sh/@supabase/supabase-js@")) return { url: "data:text/javascript," + encodeURIComponent(CLIENT), shortCircuit: true };
    return next(specifier, context);
  },
});
let handler;
globalThis.Deno = { env: { get: (name) => state.env[name] }, serve: (fn) => { handler = fn; } };
globalThis.fetch = async (address, options) => {
  if (address.includes("siteverify")) {
    state.checks++;
    return Response.json({ success: options.body.get("response").startsWith("real-"), hostname: "offlinevibes-star.github.io" });
  }
  if (address === "https://api.resend.com/emails") {
    state.emails.push(JSON.parse(options.body));
    if (state.emailDown) throw new Error("no connection");
    return Response.json({ id: "1" });
  }
  throw new Error("unexpected address " + address);
};
console.warn = console.error = () => {};
await import("../supabase/functions/contact-submit/index.ts");

beforeEach(() => Object.assign(state, {
  counts: new Map(), messages: [], emails: [], checks: 0, emailDown: false, limiterDown: false,
  env: { TURNSTILE_SECRET_KEY: "secret", SUPABASE_URL: "http://test", SUPABASE_SERVICE_ROLE_KEY: "key", RATE_LIMIT_SALT: "salt" },
}));
const send = (fields = {}, headers = {}) => handler(new Request("http://test/contact-submit", {
  method: "POST",
  headers: { "content-type": "application/json", ...headers },
  body: JSON.stringify({ sender_name: "Ada", sender_email: "ada@example.org", message: "A child needs help", turnstile_token: "real-1", ...fields }),
}));

test("junk requests cannot lock genuine visitors out of the form", async () => {
  for (let i = 0; i < 400; i++) assert.equal((await send({ turnstile_token: "" })).status, 400);
  for (let i = 0; i < 400; i++) assert.equal((await send({ turnstile_token: "made-up" })).status, 400);
  assert.equal(state.counts.size, 0, "junk uses none of the shared allowance");
  assert.equal(state.checks, 400, "requests without a token never reach Cloudflare");
  const answer = await send();
  assert.equal(answer.status, 200);
  assert.equal(state.messages.length, 1);
});

test("verified messages are still limited, per sender and overall", async () => {
  const statuses = [];
  for (let i = 0; i < 6; i++) statuses.push((await send()).status);
  assert.deepEqual(statuses, [200, 200, 200, 200, 200, 429]);
  for (let i = 0; i < 294; i++) await send({ sender_email: `person${i}@example.org` });
  assert.equal((await send({ sender_email: "last@example.org" })).status, 429, "the overall limit is 300");
  assert.equal(state.messages.length, 299);
});

test("wrong origin, bots, bad input and missing configuration are refused", async () => {
  assert.equal((await send({}, { origin: "https://evil.example" })).status, 403);
  assert.equal((await send({ website: "http://spam.example" })).status, 200, "a bot is told it worked");
  assert.equal((await send({ sender_email: "not an address" })).status, 400);
  state.limiterDown = true;
  assert.equal((await send()).status, 503);
  state.limiterDown = false;
  delete state.env.TURNSTILE_SECRET_KEY;
  assert.equal((await send()).status, 503);
  assert.equal(state.messages.length, 0);
});

test("the team can be alerted by email, without any of the sender's details", async () => {
  await send();
  assert.equal(state.emails.length, 0, "off until both secrets are set");
  Object.assign(state.env, { RESEND_API_KEY: "re_test", CONTACT_ALERT_EMAIL: "team@example.org" });
  await send({ sender_email: "second@example.org" });
  assert.deepEqual(state.emails[0].to, ["team@example.org"]);
  assert.doesNotMatch(JSON.stringify(state.emails[0]), /Ada|second@example|child/);
  for (let i = 0; i < 10; i++) await send({ sender_email: `more${i}@example.org` });
  assert.equal(state.emails.length, 5, "at most 5 alerts in one window");
});

test("a problem with the alert never looks like a failed message", async () => {
  Object.assign(state.env, { RESEND_API_KEY: "re_test", CONTACT_ALERT_EMAIL: "team@example.org" });
  state.emailDown = true;
  const answer = await send();
  assert.equal(answer.status, 200);
  assert.equal(state.messages.length, 1);
});
