process.env.DEARHER_DB = ":memory:";
process.env.DEARHER_STORAGE = "local";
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
  expected = "Create free account",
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
              "content-type": "application/x-www-form-urlencoded",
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
  assert.equal(res.statusCode, status || (mode ? 303 : 200));
  if (!mode && !status) {
    assert.ok(html.includes(expected), expected);
    assert.equal(html.includes("My financial action plan"), false);
    if (expected === "Create free account")
      assert.equal(html.includes("Plan my week"), false);
  }
  console.log(
    mode || "home",
    res.statusCode,
    res.getHeader("location"),
    html.includes("Create free account"),
    html.includes("Plan my week"),
    html.includes("Request pending"),
  );
  return String(res.getHeader("set-cookie")).split(";")[0];
}
const timeout = setTimeout(() => process.exit(1), 30000);
(async () => {
  await app.prepare();
  await call();
  let cookie = await call("signup");
  await call("", cookie, "Plan my week");
  await call("upgrade", cookie);
  await call("", cookie, "Request pending");
  await call("", cookie, "Admin sign in", "/admin");
  await call("", cookie, "", "/admin/export", 403);
  await call("review", cookie, "", "/admin/session", 403);
  const admin = await call("login", "", "", "/admin/session");
  await call("", admin, "Total members", "/admin");
  await call("", admin, "a@example.org", "/admin/export");
  await call("logout", admin, "", "/admin/session");
  await call("", admin, "Admin sign in", "/admin");
  await call("logout", cookie);
  await call("", cookie);
  const again = await call("login");
  await call("", again, "Plan my week");
  process.exit();
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
