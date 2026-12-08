import { eq } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { getDb } from "@/db";
import { stories } from "@/db/schema";
import { requireApiUser } from "@/app/api/auth";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauthorized = await requireApiUser();
  if (unauthorized) return unauthorized;

  if (!env.BUCKET) return new Response("Storage unavailable", { status: 503 });
  const { id } = await params;
  const [story] = await getDb().select({ audioKey: stories.audioKey }).from(stories).where(eq(stories.id, id)).limit(1);
  if (!story) return new Response("Not found", { status: 404 });

  const hasRange = request.headers.has("range");
  const object = await env.BUCKET.get(
    story.audioKey,
    hasRange ? { range: request.headers } : undefined,
  );
  if (!object) return new Response("Not found", { status: 404 });

  const headers = new Headers({
    "accept-ranges": "bytes",
    "cache-control": "private, no-store",
  });
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);

  if (
    hasRange &&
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

  return new Response(object.body, { status: hasRange ? 206 : 200, headers });
}
