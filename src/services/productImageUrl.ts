/** Hosts that refuse hotlinked catalog photos in the browser. */
const BLOCKED_PRODUCT_IMAGE_HOSTS = ["static.sweetcare.com"];

/**
 * Catalog rows can point at a blocked hotlink while metadata still has a photo
 * the product page already uses. Keep the card on a URL the browser can load.
 */
const PRODUCT_IMAGE_FALLBACKS: Record<string, string> = {
  "https://static.sweetcare.com/img/prd/max/v-638592533968347362/the-ordinary-017605td_01.jpg":
    "https://www.caretobeauty.com/cdn-cgi/image/f=auto/media/catalog/product//t/h/the-ordinary-niacinamide-10-zinc-1-60ml-1.jpg",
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
