const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const tmpDb = path.join(os.tmpdir(), "dh-smoke-" + process.pid + ".sqlite");
process.on("exit", () => {
  for (const suffix of ["", "-wal", "-shm"]) {
    try {
      fs.unlinkSync(tmpDb + suffix);
    } catch {}
  }
});
process.env.RESEND_API_KEY = ""; // Never send external mail from smoke tests.
process.env.DEARHER_DB = tmpDb;
process.env.DEARHER_STORAGE = "local";
process.env.GOOGLE_CLIENT_ID = "test-client";
process.env.DH_ADMIN_EMAIL = "admin@example.org";
process.env.DH_ADMIN_HASH = require("crypto")
  .createHash("sha256")
  .update("test-only-staff-key")
  .digest("hex");
process.env.NODE_ENV = "production";
const app = require("next")({ dev: false }),
  handle = app.getRequestHandler();
const assert = require("node:assert/strict");
async function call(
  mode,
  cookie = "",
  expected = "Inside your planner",
  path = "",
  status = 0,
) {
  let body =
    "mode=" +
    mode +
    "&name=Test&email=a%40example.org&password=testing12345&confirm=testing12345";
  if (path === "/admin/session")
    body =
      "mode=" +
      mode +
      "&email=admin%40example.org&password=test-only-staff-key";
  const googlePost = mode && typeof mode === "object";
  if (googlePost) body = JSON.stringify(mode);
  let html = "";
  const { req, res } =
    require("next/dist/server/lib/mock-request").createRequestResponseMocks({
      socket: new (require("net").Socket)(),
      url: path || (mode ? "/account" : "/"),
      method: mode ? "POST" : "GET",
      headers: {
        host: "localhost",
        origin: "http://localhost",
        cookie,
        ...(mode
          ? {
              "content-type": googlePost
                ? "application/json"
                : "application/x-www-form-urlencoded",
              "content-length": String(body.length),
            }
          : {}),
      },
      bodyReadable: mode
        ? require("stream").Readable.from([Buffer.from(body)])
        : undefined,
      resWriter: (c) => {
        html += Buffer.from(c);
        return true;
      },
    });
  if (mode) {
    req.push(Buffer.from(body));
    req.push(null);
  }
  await handle(req, res);
  assert.equal(res.statusCode, status || (mode && !googlePost ? 303 : 200));
  if (!mode && !status) {
    assert.ok(html.includes(expected), expected);
    if (path !== "/sample" && path !== "/sample/cards")
      assert.equal(html.includes("My financial action plan"), expected === "My financial action plan");
    if (expected === "Inside your planner") {
      assert.ok(
        html.includes('href="/?signup=1"') && html.includes('href="/?login=1"'),
      );
      assert.ok(!html.includes("Plan my week"));
      assert.ok(!html.includes("Open Dear Her Guide"));
      assert.match(html, /href="\/\?signup=1&amp;cards=1">Explore the cards/);
      assert.ok(!html.includes("/cards/january.webp"));
      const photos = html.match(/<img[^>]+src="\/landing\/\d.jpg"/g) || [];
      assert.equal(photos.length, 7);
      assert.equal(new Set(photos.map((x) => x.slice(-6))).size, 7);
    }
    if (expected === "Welcome, Test") {
      assert.match(html, /<nav>.*?Monthly Cards.*?<\/nav>/s);
      assert.match(html, /class="plannerCards" href="\/cards\?month=1"/);
      assert.ok(html.includes("Founder Edition"));
      assert.ok(!html.includes(">Interactive</button>"));
      assert.ok(html.includes("Open Dear Her Guide"));
      assert.equal(html.includes("Plan my week"), false);
    }
    if (expected === "Create free account")
      assert.equal(html.includes("Plan my week"), false);
  }
  if (path.startsWith("/cards")) {
    const images = require("../app/cards/images.json");
    if (status === 307) {
      assert.equal(res.getHeader("location"), "/?signup=1&cards=1");
      assert.ok(!html.includes("New beginnings") && !html.includes("data:image/webp"));
    } else if (path === "/cards") {
      assert.ok(html.includes(images[0]) && html.includes(images[1]));
      assert.match(html, /<nav>.*?Home.*?Monthly Cards.*?<\/nav>/s);
      assert.ok(html.includes("Back to planner"));
      assert.ok(html.includes("Open Dear Her Guide"));
      assert.ok(!html.includes("Read card as text"));
    } else
      assert.ok(
        !images.slice(2).some((src) => html.includes(src)) &&
          !html.includes("How will I show myself love?"),
      );
  }
  if (path === "/api/assistant" && status === 200) {
    const parsed = JSON.parse(html);
    assert.ok(parsed.reply.includes("January intentions"));
    assert.ok(Array.isArray(parsed.actions) && parsed.actions.length >= 1);
  }
  if (!googlePost && mode?.includes("destination=cards"))
    assert.equal(res.getHeader("location"), "/cards");
  console.log(
    googlePost ? "google" : mode || "home",
    res.statusCode,
    res.getHeader("location"),
    html.includes("Create free account"),
    html.includes("Welcome,"),
    html.includes("Request pending"),
  );
  if (path === "/admin/google" && !status) {
    const cookies = String(res.getHeader("set-cookie"));
    assert.ok(!cookies.includes("dh_session="));
    if (!mode) {
      assert.ok(
        cookies.includes("dh_staff_google_nonce=" + JSON.parse(html).nonce),
      );
    } else {
      assert.equal(JSON.parse(html).to, "/admin");
      assert.match(cookies, /dh_staff=[a-f0-9]{64}; Path=\/admin;/);
      return cookies.match(/dh_staff=[a-f0-9]{64}/)[0];
    }
  }
  return String(res.getHeader("set-cookie")).split(";")[0];
}
const timeout = setTimeout(() => process.exit(1), 30000);
(async () => {
  await app.prepare();
  await call();
  await call("", "", "Amina Wanjiku", "/sample");
  await call("", "", "I am ready to begin with one savings transfer", "/sample/cards");
  await call("", "", "Create free account", "/?signup=1");
  await call("", "", "Log In", "/?login=1");
  await call("", "", "name=\"destination\" value=\"cards\"", "/?signup=1&cards=1");
  await call("", "", "", "/cards", 307);
  await call("", "dh_session=invalid", "", "/cards?month=1", 307);
  await call("", "", "", "/cards?month=2", 307);
  let cookie = await call("signup&destination=cards");
  await call("", cookie, "Write your thoughts", "/cards");
  await call("", cookie, "View Premium", "/cards?month=2");
  await call("", cookie, "Welcome, Test");
  const { user } = await import("../app/storage.mjs");
  const { persist } = await import("../app/vault.mjs");
  const signedMember = await user(cookie.split("=")[1]);
  await persist(signedMember.id, 0, {
    "1-0": "Esther",
    "5-0": "Steadiness",
    "12-0": "Walk in peace today",
    "13-0": "Save KSh 5,000 monthly",
    card1: "Begin 2027 with gratitude",
  });
  await call("", cookie, "Welcome, Esther");
  await call("", cookie, "Begin 2027 with gratitude", "/cards");
  await call({ message: "Where do I start?" }, "", "", "/api/assistant", 401);
  await call(
    { message: "Give me a hint for this page", context: { page: 13, month: 0 } },
    cookie,
    "",
    "/api/assistant",
    200,
  );
  await call("", cookie, "January intentions", "/api/assistant");
  await call("", cookie, "← Back to planner", "/?print=1");
  await call("", cookie, "← Back to planner", "/?help=1");
  await call("", cookie, "Profile details", "/?plans=1");
  await call("", cookie, "Change password", "/?plans=1");
  await call("", cookie, "No charge is made", "/?plans=1");
  await call("upgrade", cookie);
  await call("", cookie, "Please do not pay twice", "/?plans=1");
  await call("", cookie, "Request pending");
  await call("", cookie, "Admin sign in", "/admin");
  await call("", cookie, "or use your staff password", "/admin");
  const originalHash = process.env.DH_ADMIN_HASH;
  const originalEmail = process.env.DH_ADMIN_EMAIL;
  delete process.env.DH_ADMIN_HASH;
  delete process.env.DH_ADMIN_EMAIL;
  await call("", "", "The owner must configure staff access first.", "/admin");
  await call("", "", "", "/admin/google", 503);
  process.env.DH_ADMIN_EMAIL = originalEmail;
  await call("", "", "For authorised staff only", "/admin");
  const challenge = await call("", cookie, "nonce", "/admin/google");
  await call({ credential: "invalid" }, challenge, "", "/admin/google", 403);
  await call("login", cookie, "", "/admin/google", 403);
  const crypto = require("node:crypto");
  const pair = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const originalFetch = global.fetch;
  try {
    global.fetch = async (url, ...args) =>
      String(url) === "https://www.googleapis.com/oauth2/v3/certs"
        ? Response.json({
            keys: [
              { ...pair.publicKey.export({ format: "jwk" }), kid: "local" },
            ],
          })
        : originalFetch(url, ...args);
    const now = Math.floor(Date.now() / 1000);
    const signed = (email) => {
      const body = [
        { alg: "RS256", kid: "local" },
        {
          email,
          email_verified: true,
          hd: "example.org",
          sub: "staff-test",
          iss: "https://accounts.google.com",
          aud: "test-client",
          nonce: challenge.split("=")[1],
          iat: now,
          exp: now + 300,
        },
      ]
        .map((value) =>
          Buffer.from(JSON.stringify(value)).toString("base64url"),
        )
        .join(".");
      return {
        credential:
          body +
          "." +
          crypto
            .sign("RSA-SHA256", Buffer.from(body), pair.privateKey)
            .toString("base64url"),
      };
    };
    await call(
      signed("reader@example.org"),
      challenge,
      "",
      "/admin/google",
      403,
    );
    const staffCookie = await call(
      signed("admin@example.org"),
      challenge,
      "",
      "/admin/google",
    );
    await call("", staffCookie, "Total members", "/admin");
    await call("logout", staffCookie, "", "/admin/session");
    await call("", staffCookie, "Admin sign in", "/admin");
  } finally {
    global.fetch = originalFetch;
    process.env.DH_ADMIN_HASH = originalHash;
  }
  await call("", cookie, "", "/admin/export", 403);
  await call("review", cookie, "", "/admin/session", 403);
  const admin = await call("login", "", "", "/admin/session");
  await call("", admin, "Total members", "/admin");
  await call("", admin, "Pending requests", "/admin");
  await call("", admin, "dhSidebar", "/admin?inbox=1");
  await call("", admin, "Train Dear Her Guide", "/admin?guide=1");
  await call("", admin, "a@example.org", "/admin/export");
  const db = new (require("node:sqlite").DatabaseSync)(tmpDb);
  const reader = db.prepare("SELECT id,plan FROM users WHERE email=?");
  const pending = reader.get("a@example.org");
  assert.equal(pending.plan, "pending");
  const approval = "review&id=" + encodeURIComponent(pending.id) + "&decision=premium";
  await call(approval, cookie, "", "/admin/session", 403);
  assert.equal(reader.get("a@example.org").plan, "pending");
  await call(approval, admin, "", "/admin/session");
  assert.equal(reader.get("a@example.org").plan, "premium");
  db.close();
  await call("logout", admin, "", "/admin/session");
  await call("", admin, "Admin sign in", "/admin");
  await call("logout", cookie);
  await call("", cookie);
  const again = await call("login&destination=cards");
  await call("", again, "My financial action plan");
  process.exit();
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
