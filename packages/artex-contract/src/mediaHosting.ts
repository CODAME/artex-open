// Where ARTEX's own media lives (#8386). A zero-import leaf: catalog code reads
// it as a value, and the creator pins it into `09-contract-listing`
// (vite.config.ts) so that import never welds the whole contract chunk onto
// the catalog's routes. Mirrored by the platform API (mediaWorkPackage.mjs).

/**
 * ARTEX's own storage buckets: production (its Firebase bucket and the legacy
 * default bucket) and staging. Exact names, never a prefix: bucket names are
 * global, so anyone can create an `artex-…` bucket.
 */
export const ARTEX_MEDIA_BUCKETS: readonly string[] = [
  "artex-490510.firebasestorage.app",
  "artex-490510.appspot.com",
  "artex-staging.firebasestorage.app",
];

/**
 * Whether a hosted video lives in one of ARTEX's own buckets. A Display
 * never hotlinks a third-party origin: a video anywhere else is left out.
 * Recognises the three ways a Cloud Storage object is addressed: path-style
 * (storage.googleapis.com/<bucket>/…), virtual-hosted
 * (<bucket>.storage.googleapis.com/…) and the Firebase download URL
 * (firebasestorage.googleapis.com/v0/b/<bucket>/o/…).
 */
export const isArtexHostedMediaUrl = (value: string): boolean => {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  const host = parsed.hostname.toLowerCase();
  let bucket: string | null = null;
  if (host === "storage.googleapis.com") {
    bucket = parsed.pathname.split("/")[1] ?? null;
  } else if (host === "firebasestorage.googleapis.com") {
    bucket = /^\/v0\/b\/([^/]+)\/o\//.exec(parsed.pathname)?.[1] ?? null;
  } else if (host.endsWith(".storage.googleapis.com")) {
    bucket = host.slice(0, -".storage.googleapis.com".length);
  }
  if (!bucket) return false;
  try {
    return ARTEX_MEDIA_BUCKETS.includes(decodeURIComponent(bucket).toLowerCase());
  } catch {
    return false;
  }
};
