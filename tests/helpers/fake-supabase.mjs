// A small stand-in for Supabase, kept in memory. It follows the rules the real migrations set for the
// parts of the site these tests exercise. Nothing here ever contacts a real project.
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export class FakeSupabase {
  constructor() {
    this.requests = [];
    this.delay = 0; // milliseconds added to every database answer
    this.rules = []; // see on()
    this.files = new Map(); // "bucket/path" -> { bytes, type, cacheControl }
    this.tables = { site_settings: [{ id: 1, settings: {} }], posts: [], media_assets: [], contact_messages: [], donations: [], admin_activity_logs: [] };
    this.user = { id: "11111111-1111-4111-8111-111111111111", email: "admin@example.org", password: "correct horse", factors: [] };
    this.cleanupWorks = true;
    this.rightCode = "123456";
  }

  // on("POST", "/functions/v1/contact-submit", ({ json }) => ({ status, body })): answer a request differently.
  // Return undefined to let the normal behaviour continue, or "drop" to cut the connection.
  on(method, path, answer) { this.rules.unshift({ method, path, answer }); }
  sent(method, path) { return this.requests.filter((r) => r.method === method && r.url.pathname.includes(path)); }

  session(level = "aal1") {
    const expires_at = Math.floor(Date.now() / 1000) + 3600;
    const claims = { sub: this.user.id, role: "authenticated", aal: level, exp: expires_at, amr: [{ method: "password", timestamp: 1 }] };
    return { access_token: `${encode({ alg: "HS256", typ: "JWT" })}.${encode(claims)}.c2ln`, token_type: "bearer", expires_in: 3600, expires_at, refresh_token: "r", user: this.publicUser() };
  }
  publicUser() {
    const { id, email, factors } = this.user;
    return { id, email, factors, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
  }
  levelOf(headers) {
    try { return JSON.parse(Buffer.from(headers.authorization.split(".")[1], "base64url")).aal; } catch { return null; }
  }
  secondStepDone(headers) { return this.levelOf(headers) === "aal2" || !this.user.factors.some((f) => f.status === "verified"); }

  async handle({ method, url, headers, body }) {
    const request = { method, url, headers, body, get json() { return body.length ? JSON.parse(body.toString()) : null; } };
    this.requests.push(request);
    if (url.pathname.startsWith("/rest/") && this.delay) await new Promise((done) => setTimeout(done, this.delay));
    for (const rule of this.rules) {
      if (rule.method === method && url.pathname.includes(rule.path)) {
        const answer = await rule.answer(request);
        if (answer) return answer;
      }
    }
    const [, area, , ...rest] = url.pathname.split("/");
    if (area === "auth") return this.auth(request, rest);
    if (area === "rest") return this.rest(request, rest);
    if (area === "storage") return this.storage(request, rest);
    if (area === "functions") return this.functions(request, rest[0]);
    return { status: 404, body: {} };
  }

  auth({ method, headers, json }, [action, id, step]) {
    if (action === "token") return json.password === this.user.password ? { body: this.session() } : { status: 400, body: { error_code: "invalid_credentials", msg: "Invalid login credentials" } };
    if (action === "logout") return { status: 204, body: "" };
    if (action === "user" && method === "GET") return { body: this.publicUser() };
    if (action === "user" && method === "PUT") {
      if (!this.secondStepDone(headers)) return { status: 401, body: { error_code: "insufficient_aal", msg: "AAL2 session is required to update email or password when MFA is enabled." } };
      this.user.password = json.password;
      return { body: this.publicUser() };
    }
    if (action === "factors" && !id) {
      const factor = { id: "factor-" + (this.user.factors.length + 1), factor_type: "totp", status: "unverified", friendly_name: json.friendly_name };
      if (this.user.factors.some((f) => f.friendly_name === factor.friendly_name)) return { status: 422, body: { error_code: "mfa_factor_name_conflict", msg: "A factor with this name already exists" } };
      this.user.factors.push(factor);
      return { body: { id: factor.id, type: "totp", friendly_name: factor.friendly_name, totp: { qr_code: "<svg xmlns='http://www.w3.org/2000/svg' width='10' height='10'></svg>", secret: "SETUPKEY", uri: "otpauth://totp/x" } } };
    }
    const factor = this.user.factors.find((f) => f.id === id);
    if (action === "factors" && step === "challenge") return { body: { id: "challenge", type: "totp", expires_at: 9999999999 } };
    if (action === "factors" && step === "verify") {
      if (json.code !== this.rightCode) return { status: 422, body: { error_code: "mfa_verification_failed", msg: "Invalid TOTP code entered" } };
      factor.status = "verified";
      return { body: this.session("aal2") };
    }
    if (action === "factors" && method === "DELETE") {
      this.user.factors = this.user.factors.filter((f) => f.id !== id);
      return { body: { id } };
    }
    return { status: 404, body: {} };
  }

  rest({ method, url, headers, json }, [table, fn]) {
    if (table === "rpc" && fn === "is_hopealive_admin") return { body: this.secondStepDone(headers) };
    if (table === "rpc") { this.tables.admin_activity_logs.push(json); return { status: 204, body: "" }; }
    // or=(a.ilike."%text%",b.ilike."%text%"): the text is escaped once for the search and once for the quotes.
    const contains = (row, list) => [...list.matchAll(/(\w+)\.ilike\."%((?:[^"\\]|\\.)*)%"/g)].some(([, column, text]) => String(row[column]).toLowerCase().includes(text.replace(/\\(.)/g, "$1").replace(/\\(.)/g, "$1").toLowerCase()));
    const matches = (row) => [...url.searchParams].every(([key, value]) => key === "or" ? contains(row, value) : !value.startsWith("eq.") || String(row[key]) === value.slice(3));
    const rows = this.tables[table].filter(matches);
    if (method === "GET") {
      const single = (headers.accept || "").includes("pgrst.object");
      return { body: single ? rows[0] : rows, headers: { "content-range": `0-${Math.max(0, rows.length - 1)}/${rows.length}` } };
    }
    if (method === "DELETE") { this.tables[table] = this.tables[table].filter((row) => !matches(row)); return { status: 204, body: "" }; }
    if (method === "PATCH") { rows.forEach((row) => Object.assign(row, json)); return { status: 204, body: "" }; }
    const prefer = headers.prefer || "", key = url.searchParams.get("on_conflict") || "id";
    for (const row of [json].flat()) {
      const old = this.tables[table].find((item) => row[key] !== undefined && item[key] === row[key]);
      if (old && prefer.includes("merge-duplicates")) { Object.assign(old, row); continue; }
      if (old && prefer.includes("ignore-duplicates")) continue;
      if (table === "posts" && !SLUG.test(row.slug)) return { status: 400, body: { code: "23514", message: 'new row for relation "posts" violates check constraint "posts_slug_check"' } };
      if (table === "posts" && this.tables.posts.some((post) => post.slug === row.slug)) return { status: 409, body: { code: "23505", message: 'duplicate key value violates unique constraint "posts_slug_key"' } };
      this.tables[table].push({ id: `${table}-${this.tables[table].length + 1}`, created_at: new Date().toISOString(), ...row });
    }
    return { status: 201, body: null };
  }

  async storage({ method, headers, body }, [, first, ...rest]) {
    if (first === "sign") return { body: { signedURL: `/object/sign/${rest.join("/")}?token=t` } };
    const name = (first === "public" ? rest : [first, ...rest]).map(decodeURIComponent).join("/"); // anyone may read "object/public/…"
    if (method === "GET") {
      const file = this.files.get(name);
      return file ? { raw: file.bytes, headers: { "content-type": file.type } } : { status: 404, body: { message: "Object not found" } };
    }
    if (this.files.has(name)) return { status: 409, body: { statusCode: "409", error: "Duplicate", message: "The resource already exists" } };
    const form = await new Response(body, { headers: { "content-type": headers["content-type"] } }).formData();
    const file = form.get("");
    this.files.set(name, { bytes: Buffer.from(await file.arrayBuffer()), type: file.type, cacheControl: form.get("cacheControl") });
    return { body: { Key: name, Id: name } };
  }

  functions({ json }, name) {
    if (name !== "admin-media") return { body: { ok: true } };
    if (json.action === "queue_orphan_delete") {
      if (!this.cleanupWorks) return { body: { ok: false, message: "Orphan cleanup did not finish; a retryable job was saved." } };
      return this.files.delete(json.bucket + "/" + json.path) ? { body: { ok: true, message: "Orphaned Storage object removed." } } : { body: { ok: false, message: "Storage object no longer exists" } };
    }
    return { body: { ok: true } };
  }
}
