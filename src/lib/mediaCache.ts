const CACHE = "unmask-media-v1";
const MAX_ITEMS = 24;
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

type Meta = { key: string; at: number; bytes: number };

function metaKey() {
  return "unmask-media-meta";
}

function readMeta(): Meta[] {
  try {
    return JSON.parse(localStorage.getItem(metaKey()) || "[]") as Meta[];
  } catch {
    return [];
  }
}

function writeMeta(rows: Meta[]) {
  localStorage.setItem(metaKey(), JSON.stringify(rows.slice(0, MAX_ITEMS)));
}

async function open() {
  return caches.open(CACHE);
}

export async function cachedMediaUrl(key: string, remote: string): Promise<string> {
  if (!key || !remote || typeof caches === "undefined") return remote;
  const cache = await open();
  const hit = await cache.match(key);
  const meta = readMeta();
  const row = meta.find((item) => item.key === key);
  if (hit && row && Date.now() - row.at < MAX_AGE_MS) {
    writeMeta([{ ...row, at: Date.now() }, ...meta.filter((item) => item.key !== key)]);
    return URL.createObjectURL(await hit.blob());
  }
  const response = await fetch(remote);
  if (!response.ok) return remote;
  const blob = await response.blob();
  await cache.put(key, new Response(blob, { headers: { "content-type": blob.type } }));
  const next = [{ key, at: Date.now(), bytes: blob.size }, ...meta.filter((item) => item.key !== key)];
  const keep = next.slice(0, MAX_ITEMS);
  for (const dropped of next.slice(MAX_ITEMS)) await cache.delete(dropped.key);
  writeMeta(keep);
  return URL.createObjectURL(blob);
}
