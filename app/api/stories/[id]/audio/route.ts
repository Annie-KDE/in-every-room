import { eq } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { getDb } from "@/db";
import { stories } from "@/db/schema";
import { requireApiUser } from "@/app/api/auth";
import { parseSingleByteRange } from "@/lib/http-range";
import type { MediaObjectMetadata } from "@/lib/media-storage";
import { validStoredByteLength } from "@/lib/media-storage";

const PRIVATE_MEDIA_HEADERS = {
  "accept-ranges": "bytes",
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
};

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauthorized = await requireApiUser();
  if (unauthorized) return unauthorized;

  const { id } = await params;
  const [story] = await getDb()
    .select({
      audioKey: stories.audioKey,
      audioType: stories.audioType,
      audioName: stories.audioName,
    })
    .from(stories)
    .where(eq(stories.id, id))
    .limit(1);
  if (!story) return new Response("Not found", { status: 404 });

  const rangeHeader = request.headers.get("range");
  if (env.STORAGE_BACKEND === "r2") {
    const bucket = env.MEDIA_R2;
    if (!bucket) return new Response("Storage unavailable", { status: 503 });

    const object = await bucket.get(
      story.audioKey,
      rangeHeader ? { range: request.headers } : undefined,
    );
    if (!object) return new Response("Not found", { status: 404 });

    const headers = new Headers(PRIVATE_MEDIA_HEADERS);
    object.writeHttpMetadata(headers);
    headers.set("etag", object.httpEtag);

    if (
      rangeHeader &&
      object.range &&
      "offset" in object.range &&
      typeof object.range.offset === "number" &&
      typeof object.range.length === "number"
    ) {
      const start = object.range.offset;
      const length = object.range.length;
      headers.set("content-range", `bytes ${start}-${start + length - 1}/${object.size}`);
      headers.set("content-length", String(length));
    }

    return new Response(object.body, {
      status: rangeHeader ? 206 : 200,
      headers,
    });
  }

  const media = env.MEDIA_KV;
  if (!media) return new Response("Storage unavailable", { status: 503 });
  if (rangeHeader) {
    const stored = await media.getWithMetadata<MediaObjectMetadata>(
      story.audioKey,
      "arrayBuffer",
    );
    if (!stored.value) return new Response("Not found", { status: 404 });

    const totalSize = stored.value.byteLength;
    const range = parseSingleByteRange(rangeHeader, totalSize);
    if (!range) {
      return new Response("Requested range is not satisfiable", {
        status: 416,
        headers: {
          ...PRIVATE_MEDIA_HEADERS,
          "content-range": `bytes */${totalSize}`,
        },
      });
    }

    const headers = new Headers(PRIVATE_MEDIA_HEADERS);
    headers.set("content-type", stored.metadata?.contentType || story.audioType);
    headers.set(
      "content-disposition",
      stored.metadata?.contentDisposition || `inline; filename="${story.audioName}"`,
    );
    headers.set("content-range", `bytes ${range.start}-${range.end}/${totalSize}`);
    headers.set("content-length", String(range.length));

    return new Response(
      new Uint8Array(stored.value, range.start, range.length),
      { status: 206, headers },
    );
  }

  const stored = await media.getWithMetadata<MediaObjectMetadata>(story.audioKey, "stream");
  if (!stored.value) return new Response("Not found", { status: 404 });

  const headers = new Headers(PRIVATE_MEDIA_HEADERS);
  headers.set("content-type", stored.metadata?.contentType || story.audioType);
  headers.set(
    "content-disposition",
    stored.metadata?.contentDisposition || `inline; filename="${story.audioName}"`,
  );
  if (validStoredByteLength(stored.metadata?.byteLength)) {
    headers.set("content-length", String(stored.metadata.byteLength));
  }

  return new Response(stored.value, { headers });
}
