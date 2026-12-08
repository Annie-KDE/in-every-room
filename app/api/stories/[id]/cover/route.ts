import { eq } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { getDb } from "@/db";
import { stories } from "@/db/schema";
import { requireApiUser } from "@/app/api/auth";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauthorized = await requireApiUser();
  if (unauthorized) return unauthorized;

  if (!env.BUCKET) return new Response("Storage unavailable", { status: 503 });
  const { id } = await params;
  const [story] = await getDb().select({ coverKey: stories.coverKey }).from(stories).where(eq(stories.id, id)).limit(1);
  if (!story) return new Response("Not found", { status: 404 });
  const object = await env.BUCKET.get(story.coverKey);
  if (!object) return new Response("Not found", { status: 404 });
  const headers = new Headers({ "cache-control": "private, no-store" });
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  return new Response(object.body, { headers });
}
