import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import handler, { __resetProductSearchStateForTest } from "../api/product-search.ts";

function createMockRes() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let body: any = null;
  const res = {
    setHeader(k: string, v: string) {
      headers[k.toLowerCase()] = v;
    },
    status(code: number) {
      statusCode = code;
      return {
        json(payload: any) {
          body = payload;
          return { statusCode, headers, body };
        },
        end() {
          return { statusCode, headers, body };
        },
      };
    },
    get result() {
      return { statusCode, headers, body };
    },
  };
  return res;
}

test("vercel.json enforces core security headers and allows self camera for progress photos", () => {
  const raw = fs.readFileSync(path.resolve(process.cwd(), "vercel.json"), "utf8");
  const cfg = JSON.parse(raw);
  assert.ok(Array.isArray(cfg.headers) && cfg.headers.length >= 2, "vercel.json must define headers");
  const globalRule = cfg.headers.find((h: any) => h.source === "/(.*)");
  assert.ok(globalRule, "global header rule missing");
  const map = Object.fromEntries(globalRule.headers.map((h: any) => [h.key, h.value]));
  assert.equal(map["X-Content-Type-Options"], "nosniff");
  assert.equal(map["X-Frame-Options"], "DENY");
  assert.equal(map["Referrer-Policy"], "strict-origin-when-cross-origin");
  assert.match(map["Permissions-Policy"], /camera=\(self\)/);
  assert.match(map["Strict-Transport-Security"], /max-age=31536000/);
});

test("api/product-search rejects unsupported HTTP methods with 405", async () => {
  __resetProductSearchStateForTest();
  const res = createMockRes();
  await handler({ method: "DELETE", headers: { "x-forwarded-for": "10.0.0.1" } }, res);
  assert.equal(res.result.statusCode, 405);
  assert.equal(res.result.headers["x-content-type-options"], "nosniff");
});

test("api/product-search enforces CORS allowlist strictly", async () => {
  __resetProductSearchStateForTest();
  const allowedRes = createMockRes();
  await handler(
    { method: "OPTIONS", headers: { origin: "https://unmaskers.live", "x-forwarded-for": "10.0.0.2" } },
    allowedRes,
  );
  assert.equal(allowedRes.result.headers["access-control-allow-origin"], "https://unmaskers.live");

  const blockedRes = createMockRes();
  await handler(
    { method: "OPTIONS", headers: { origin: "https://evil.example", "x-forwarded-for": "10.0.0.2" } },
    blockedRes,
  );
  assert.equal(blockedRes.result.headers["access-control-allow-origin"], undefined);
});

test("api/product-search rejects queries over 120 characters with 400", async () => {
  __resetProductSearchStateForTest();
  const res = createMockRes();
  await handler(
    {
      method: "GET",
      headers: { "x-forwarded-for": "10.0.0.3" },
      query: { q: "a".repeat(121) },
    },
    res,
  );
  assert.equal(res.result.statusCode, 400);
});

test("api/product-search rate limits bursts per IP with 429 and Retry-After", async () => {
  __resetProductSearchStateForTest();
  for (let i = 0; i < 20; i++) {
    const r = createMockRes();
    await handler(
      { method: "GET", headers: { "x-forwarded-for": "198.51.100.77" }, query: { q: "a" } },
      r,
    );
    assert.equal(r.result.statusCode, 200);
  }
  const throttled = createMockRes();
  await handler(
    { method: "GET", headers: { "x-forwarded-for": "198.51.100.77" }, query: { q: "a" } },
    throttled,
  );
  assert.equal(throttled.result.statusCode, 429);
  assert.ok(Number(throttled.result.headers["retry-after"]) >= 1);
});

test("api/product-search caches identical queries to avoid duplicate upstream Serper calls", async () => {
  __resetProductSearchStateForTest();
  const prevKey = process.env.SERPER_API_KEY;
  const prevFetch = globalThis.fetch;
  let fetchCalls = 0;
  process.env.SERPER_API_KEY = "test-key";
  globalThis.fetch = (async () => {
    fetchCalls += 1;
    return {
      ok: true,
      json: async () => ({
        organic: [{ title: "CeraVe - Hydrating Cleanser", link: "https://cerave.com/cleanser", snippet: "Gentle face wash" }],
        images: [],
        shopping: [],
      }),
    } as any;
  }) as any;

  try {
    const first = createMockRes();
    await handler({ method: "GET", headers: { "x-forwarded-for": "10.0.0.9" }, query: { q: "CeraVe Cleanser" } }, first);
    assert.equal(first.result.statusCode, 200);
    assert.equal(first.result.headers["x-cache"], "MISS");
    const callsAfterFirst = fetchCalls;
    assert.equal(callsAfterFirst, 3);

    const second = createMockRes();
    await handler({ method: "GET", headers: { "x-forwarded-for": "10.0.0.10" }, query: { q: "cerave   cleanser" } }, second);
    assert.equal(second.result.statusCode, 200);
    assert.equal(second.result.headers["x-cache"], "HIT");
    assert.equal(fetchCalls, callsAfterFirst, "cached query must not invoke upstream Serper API");
  } finally {
    globalThis.fetch = prevFetch;
    if (prevKey === undefined) delete process.env.SERPER_API_KEY;
    else process.env.SERPER_API_KEY = prevKey;
  }
});

test("routine Edge Functions enforce JWT auth and never use service-role keys (when present)", () => {
  const fnDir = path.resolve(process.cwd(), "supabase/functions");
  if (!fs.existsSync(fnDir)) return;
  const dirs = fs.readdirSync(fnDir).filter((d) => d.startsWith("routine-"));
  for (const dir of dirs) {
    const file = path.join(fnDir, dir, "index.ts");
    if (!fs.existsSync(file)) continue;
    const src = fs.readFileSync(file, "utf8");
    assert.match(src, /auth\.getUser/, `${dir} must validate user JWT via auth.getUser`);
    assert.match(
      src,
      /x-client-info/,
      `${dir} CORS must allow x-client-info for browser supabase-js invokes`,
    );
    assert.doesNotMatch(src, /SUPABASE_SERVICE_ROLE_KEY/, `${dir} must not use service-role credentials`);
    if (dir === "routine-photo") {
      assert.match(src, /startsWith\(`\$\{user\.id\}\/`\)/, "routine-photo must enforce user-scoped storage path");
      assert.match(src, /includes\("\.\."\)/, "routine-photo must block path traversal");
    }
  }
});
