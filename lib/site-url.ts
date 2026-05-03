/**
 * Link önizlemesi (Open Graph) için mutlak URL tabanı.
 * Vercel: otomatik VERCEL_URL. Kendi alanın: NEXT_PUBLIC_SITE_URL=https://senin-domain.com
 */
export function resolveSiteUrl(): URL | undefined {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) {
    try {
      return new URL(raw.startsWith("http") ? raw : `https://${raw}`);
    } catch {
      /* devam */
    }
  }
  const vercel = process.env.VERCEL_URL?.trim();
  if (vercel) {
    try {
      return new URL(`https://${vercel}`);
    } catch {
      /* devam */
    }
  }
  return undefined;
}
