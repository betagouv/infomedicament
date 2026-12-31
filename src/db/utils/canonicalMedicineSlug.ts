import "server-cli-only";
import db from "@/db";
import { getSlug } from "@/utils/slug";
import remoteCacheHandler from "../../../cache-handlers/remote-cache-handler";

const CACHE_LIFETIME_SECONDS = 24 * 60 * 60;
const pendingLookups = new Map<number, Promise<string | undefined>>();

async function loadCanonicalMedicineSlug(CIS: number) {
  const cacheKey = `canonical-medicine-slug:v1:${CIS}`;
  const cached = await remoteCacheHandler.get(cacheKey, []);
  if (cached) return (await new Response(cached.value).text()) || undefined;

  const metadata = await db
    .selectFrom("specialites_metadata")
    .where("CIS", "=", CIS)
    .select(["CIS", "title"])
    .executeTakeFirst();
  const slug = metadata ? getSlug(metadata.CIS, metadata.title) : undefined;

  // Reuse the existing Redis cache and bounded local fallback. An empty value
  // caches missing medicines too, so repeated invalid IDs do not hit the DB.
  await remoteCacheHandler.set(
    cacheKey,
    Promise.resolve({
      value: new Response(slug ?? "").body!,
      timestamp: Date.now(),
      tags: [],
      stale: CACHE_LIFETIME_SECONDS,
      revalidate: CACHE_LIFETIME_SECONDS,
      expire: CACHE_LIFETIME_SECONDS,
    }),
  );
  return slug;
}

// Next's cache directives do not run in Proxy. Use the external cache directly
// and share concurrent lookups until the first result has been stored.
export async function getCanonicalMedicineSlug(CIS: number) {
  const pending = pendingLookups.get(CIS);
  if (pending) return pending;

  const lookup = loadCanonicalMedicineSlug(CIS);
  pendingLookups.set(CIS, lookup);
  try {
    return await lookup;
  } finally {
    pendingLookups.delete(CIS);
  }
}
