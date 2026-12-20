declare const process: { env: Record<string, string | undefined> };

const ALLOWED_ORIGINS = new Set([
  "https://unmaskers.live",
  "https://www.unmaskers.live",
  "https://unmaskers.vercel.app",
  "http://localhost:3000",
  "http://localhost:5173",
]);

const MAX_QUERY_LENGTH = 120;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const CACHE_TTL_MS = 5 * 60_000;
const CACHE_MAX_ENTRIES = 500;
const PROVIDER_TIMEOUT_MS = 4_500;
const CIRCUIT_FAILURE_THRESHOLD = 5;
const CIRCUIT_OPEN_MS = 30_000;

interface CacheEntry {
  expiresAt: number;
  products: any[];
}

const searchCache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<any[]>>();
const ipBuckets = new Map<string, { count: number; resetAt: number }>();

let consecutiveFailures = 0;
let circuitOpenUntil = 0;

export function __resetProductSearchStateForTest() {
  searchCache.clear();
  inFlight.clear();
  ipBuckets.clear();
  consecutiveFailures = 0;
  circuitOpenUntil = 0;
}

function getClientIp(req: any): string {
  const fwd = String(req.headers?.["x-forwarded-for"] ?? "").split(",")[0].trim();
  return fwd || String(req.headers?.["x-real-ip"] ?? req.socket?.remoteAddress ?? "unknown");
}

function setSecurityHeaders(req: any, res: any) {
  const origin = String(req.headers?.origin || "");
  if (origin && (ALLOWED_ORIGINS.has(origin) || /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin))) {
    res.setHeader?.("Access-Control-Allow-Origin", origin);
    res.setHeader?.("Vary", "Origin");
  }
  res.setHeader?.("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader?.("Access-Control-Allow-Headers", "Authorization,Content-Type");
  res.setHeader?.("X-Content-Type-Options", "nosniff");
}

function checkRateLimit(ip: string, now = Date.now()): { allowed: boolean; retryAfterSec: number } {
  if (ipBuckets.size > 5000) {
    for (const [k, v] of ipBuckets) {
      if (v.resetAt <= now) ipBuckets.delete(k);
    }
  }
  const existing = ipBuckets.get(ip);
  if (!existing || existing.resetAt <= now) {
    ipBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function readCache(key: string): any[] | null {
  const entry = searchCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    searchCache.delete(key);
    return null;
  }
  return entry.products;
}

function writeCache(key: string, products: any[]) {
  if (searchCache.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = searchCache.keys().next().value;
    if (oldestKey) searchCache.delete(oldestKey);
  }
  searchCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, products });
}

async function fetchJsonWithTimeout(url: string, key: string, body: Record<string, unknown>) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "X-API-KEY": key, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!r.ok) return { ok: false, status: r.status, data: null };
    return { ok: true, status: r.status, data: await r.json() };
  } catch {
    return { ok: false, status: 504, data: null };
  } finally {
    clearTimeout(timer);
  }
}

async function runLiveSearch(query: string, qNorm: string, key: string): Promise<any[]> {
  const payload = { q: query, gl: "ng", hl: "en", num: 10 };
  const [searchRes, imagesRes, shoppingRes] = await Promise.all([
    fetchJsonWithTimeout("https://google.serper.dev/search", key, { ...payload, num: 12 }),
    fetchJsonWithTimeout("https://google.serper.dev/images", key, payload),
    fetchJsonWithTimeout("https://google.serper.dev/shopping", key, payload),
  ]);

  if (!searchRes.ok) {
    consecutiveFailures += 1;
    if (consecutiveFailures >= CIRCUIT_FAILURE_THRESHOLD) {
      circuitOpenUntil = Date.now() + CIRCUIT_OPEN_MS;
    }
    throw new Error("Search provider unavailable.");
  }

  consecutiveFailures = 0;
  circuitOpenUntil = 0;

  const rows = Array.isArray(searchRes.data?.organic) ? searchRes.data.organic : [];
  const imageRows = Array.isArray(imagesRes.data?.images) ? imagesRes.data.images : [];
  const shoppingRows = Array.isArray(shoppingRes.data?.shopping) ? shoppingRes.data.shopping : [];

  const out: any[] = [];
  const seen = new Set<string>();

  const imageFor = (title: string) => {
    const t = title.toLowerCase();
    const tokens = t.split(/[^a-z0-9]+/).filter((x: string) => x.length > 2);
    const best = imageRows
      .map((im: any) => ({
        im,
        score: tokens.filter((x: string) => String(im?.title ?? "").toLowerCase().includes(x)).length,
      }))
      .sort((a: any, b: any) => b.score - a.score)[0];
    return best?.score ? String(best.im?.imageUrl ?? "") : "";
  };

  const categoryFor = (text: string) => {
    const t = text.toLowerCase();
    if (/sunscreen|spf/.test(t)) return "Sunscreen";
    if (/cleanser|face wash|facial wash/.test(t)) return "Cleanser";
    if (/serum/.test(t)) return "Serum";
    if (/toner/.test(t)) return "Toner";
    if (/moisturizer|moisturiser|cream|lotion|body butter/.test(t))
      return /body|lotion|butter/.test(t) ? "Body Care" : "Moisturizer";
    if (/hair|shampoo|conditioner/.test(t)) return "Hair Care";
    if (/perfume|fragrance|parfum/.test(t)) return "Fragrance";
    if (/foundation|concealer|lipstick|mascara/.test(t)) return "Makeup";
    return "Other";
  };

  const exact = rows.find(
    (row: any) =>
      String(row?.title ?? "").toLowerCase().includes(qNorm) &&
      !/review|ideas|tagged|shop /.test(String(row?.title ?? "").toLowerCase()),
  );
  if (exact) {
    const exactTitle = String(exact?.title ?? "");
    const exactImage =
      shoppingRows.find((s: any) => {
        const st = String(s?.title ?? "").toLowerCase();
        return (
          st.includes(qNorm) ||
          qNorm
            .split(" ")
            .filter((t: string) => t.length > 2)
            .every((t: string) => st.includes(t))
        );
      })?.imageUrl || imageFor(exactTitle);
    const exactParts = exactTitle.split(/\s+[-|–—]\s+/);
    const exactBrand = exactParts.length > 1 ? exactParts[0] : "";
    out.push({
      id: "online:" + qNorm.replace(/\s+/g, "-"),
      name: query,
      brand: exactBrand,
      category: categoryFor(exactTitle + " " + String(exact?.snippet ?? "")),
      variant: null,
      canonicalKey: qNorm,
      officialUrl: String(exact?.link ?? ""),
      image: String(exactImage || ""),
      source: "serper",
      description: String(exact?.snippet ?? ""),
    });
    seen.add(qNorm);
  }

  for (const row of rows) {
    const title = String(row?.title ?? "").trim();
    const link = String(row?.link ?? "").trim();
    const snippet = String(row?.snippet ?? "").trim();
    if (!title || !link) continue;
    const cleaned = title
      .replace(/\s*[-|–—]\s*(Amazon|Jumia|Konga|eBay|Walmart|Etsy|TikTok Shop|Shopee).*$/i, "")
      .trim();
    const parts = cleaned.split(/\s+[-|–—]\s+/);
    const brand = parts.length > 1 ? parts[0] : "";
    const name = parts.length > 1 ? parts.slice(1).join(" - ") : cleaned;
    const canonicalKey = (brand + "|" + name).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const category = categoryFor(title + " " + snippet);
    if (seen.has(canonicalKey)) continue;
    seen.add(canonicalKey);
    const shopping = shoppingRows.find((s: any) =>
      String(s?.title ?? "").toLowerCase().includes(name.toLowerCase()),
    );
    out.push({
      id: "online:" + canonicalKey.replace(/\s+/g, "-").slice(0, 90),
      name,
      brand,
      category,
      variant: null,
      canonicalKey,
      officialUrl: link,
      image: String(shopping?.imageUrl ?? imageFor(title) ?? ""),
      source: "serper",
      description: snippet,
    });
    if (out.length >= 8) break;
  }

  return out;
}

export default async function handler(req: any, res: any) {
  setSecurityHeaders(req, res);

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  if (req.method !== "GET" && req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const rate = checkRateLimit(getClientIp(req));
  if (!rate.allowed) {
    res.setHeader("Retry-After", String(rate.retryAfterSec));
    return res.status(429).json({ error: "Too many search requests. Please retry shortly." });
  }

  const query = String(req.method === "GET" ? req.query?.q : req.body?.query ?? "").trim();
  if (query.length > MAX_QUERY_LENGTH) {
    return res.status(400).json({ error: `Query must be at most ${MAX_QUERY_LENGTH} characters.` });
  }
  if (query.length < 2) return res.status(200).json({ products: [] });

  const qNorm = query.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (qNorm.length < 2) return res.status(200).json({ products: [] });

  const cached = readCache(qNorm);
  if (cached) {
    res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
    res.setHeader("X-Cache", "HIT");
    return res.status(200).json({ products: cached });
  }

  if (Date.now() < circuitOpenUntil) {
    return res.status(503).json({
      error: "Live search is temporarily cooling down; local catalog remains available.",
      degraded: true,
      products: [],
    });
  }

  const key = process.env.SERPER_API_KEY;
  if (!key) return res.status(500).json({ error: "Live product search is not configured." });

  try {
    let pending = inFlight.get(qNorm);
    if (!pending) {
      pending = runLiveSearch(query, qNorm, key).finally(() => {
        inFlight.delete(qNorm);
      });
      inFlight.set(qNorm, pending);
    }
    const products = await pending;
    writeCache(qNorm, products);
    res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
    res.setHeader("X-Cache", "MISS");
    return res.status(200).json({ products });
  } catch (e) {
    return res.status(502).json({
      error: e instanceof Error ? e.message : "Search failed",
      degraded: true,
      products: [],
    });
  }
}
