import { eq } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { getDb } from "@/db";
import { stories } from "@/db/schema";
import { requireApiUser } from "@/app/api/auth";
import type { MediaObjectMetadata } from "@/lib/media-storage";
import { validStoredByteLength } from "@/lib/media-storage";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauthorized = await requireApiUser();
  if (unauthorized) return unauthorized;

  const { id } = await params;
  const [story] = await getDb()
    .select({ coverKey: stories.coverKey, coverType: stories.coverType })
    .from(stories)
    .where(eq(stories.id, id))
    .limit(1);
  if (!story) return new Response("Not found", { status: 404 });

  if (env.STORAGE_BACKEND === "r2") {
    const bucket = env.MEDIA_R2;
    if (!bucket) return new Response("Storage unavailable", { status: 503 });
    const object = await bucket.get(story.coverKey);
    if (!object) return new Response("Not found", { status: 404 });

    const headers = new Headers({
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    });
    object.writeHttpMetadata(headers);
    headers.set("etag", object.httpEtag);
    return new Response(object.body, { headers });
  }

  const media = env.MEDIA_KV;
  if (!media) return new Response("Storage unavailable", { status: 503 });
  const stored = await media.getWithMetadata<MediaObjectMetadata>(story.coverKey, "stream");
  if (!stored.value) return new Response("Not found", { status: 404 });

  const headers = new Headers({
    "cache-control": "private, no-store",
    "content-type": stored.metadata?.contentType || story.coverType,
    "x-content-type-options": "nosniff",
  });
  if (validStoredByteLength(stored.metadata?.byteLength)) {
    headers.set("content-length", String(stored.metadata.byteLength));
  }
  return new Response(stored.value, { headers });
}
