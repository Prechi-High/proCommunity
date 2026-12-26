/** Hosts that refuse hotlinked catalog photos in the browser. */
const BLOCKED_PRODUCT_IMAGE_HOSTS = ["static.sweetcare.com"];

/**
 * Catalog rows can point at a blocked hotlink while a brand photo of the same
 * product can be shown. Keep the card on a URL the browser can load.
 */
const PRODUCT_IMAGE_FALLBACKS: Record<string, string> = {
  "https://static.sweetcare.com/img/prd/max/v-638592533968347362/the-ordinary-017605td_01.jpg":
    "https://theordinary.com/on/demandware.static/-/Sites-deciem-master/default/dw2f8c0c0e/Images/products/The%20Ordinary/rdn-niacinamide-10pct-zinc-1pct-30ml.png",
};

export function loadableProductImage(url?: string | null): string | null {
  if (!url) return null;
  const mapped = PRODUCT_IMAGE_FALLBACKS[url];
  if (mapped) return mapped;
  try {
    const host = new URL(url).hostname;
    if (BLOCKED_PRODUCT_IMAGE_HOSTS.includes(host)) return null;
  } catch {
    return url;
  }
  return url;
}
