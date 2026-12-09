import { eq } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { getDb } from "@/db";
import { stories } from "@/db/schema";
import { requireApiUser } from "@/app/api/auth";
import { isSameOriginRequest } from "@/app/library-auth";

const NO_STORE_HEADERS = { "cache-control": "no-store" };
const STORY_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauthorized = await requireApiUser();
  if (unauthorized) return unauthorized;

  if (!isSameOriginRequest(request)) {
    return Response.json(
      { error: "Cross-origin request rejected." },
      { status: 403, headers: { "cache-control": "no-store" } },
    );
  }

  try {
    const { id } = await params;
    const payload = await request.json() as { isFavourite?: boolean; progressSeconds?: number };
    const values: { isFavourite?: boolean; progressSeconds?: number } = {};

    if (typeof payload.isFavourite === "boolean") values.isFavourite = payload.isFavourite;
    if (Number.isFinite(payload.progressSeconds)) {
      values.progressSeconds = Math.max(0, Math.round(payload.progressSeconds ?? 0));
    }
    if (!Object.keys(values).length) {
      return Response.json({ error: "Nothing to update." }, { status: 400 });
    }

    const [story] = await getDb().update(stories).set(values).where(eq(stories.id, id)).returning();
    if (!story) return Response.json({ error: "Story not found." }, { status: 404 });
    return Response.json(
      { ok: true },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    console.error("Unable to update story", error);
    return Response.json({ error: "The change could not be saved." }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauthorized = await requireApiUser();
  if (unauthorized) return unauthorized;

  if (!isSameOriginRequest(request)) {
    return Response.json(
      { error: "Cross-origin request rejected." },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  const storage = env.STORAGE_BACKEND === "r2" ? env.MEDIA_R2 : env.MEDIA_KV;
  if (!storage) {
    return Response.json(
      { error: "Story storage is unavailable." },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  const { id } = await params;
  if (!STORY_ID_PATTERN.test(id)) {
    return Response.json(
      { error: "That story identifier is invalid." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }
  let db: ReturnType<typeof getDb>;
  let story: { audioKey: string; coverKey: string } | undefined;

  try {
    db = getDb();
    [story] = await db
      .select({ audioKey: stories.audioKey, coverKey: stories.coverKey })
      .from(stories)
      .where(eq(stories.id, id))
      .limit(1);
  } catch (error) {
    console.error("Unable to find story before deletion", error);
    return Response.json(
      { error: "The story could not be checked for deletion. Try again." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  const audioKey = story?.audioKey ?? `stories/${id}/audio`;
  const coverKey = story?.coverKey ?? `stories/${id}/cover`;
  const storageResults = await Promise.allSettled([
    storage.delete(audioKey),
    storage.delete(coverKey),
  ]);
  const storageFailures = storageResults.filter(
    (result): result is PromiseRejectedResult => result.status === "rejected",
  );

  if (storageFailures.length) {
    console.error(
      "Unable to remove all story objects",
      storageFailures.map(({ reason }) => reason),
    );
    return Response.json(
      {
        error: story
          ? "The stored files could not be fully removed. The story is still in your library; try again."
          : "A previous deletion could not be fully cleaned up. Try again.",
      },
      { status: 502, headers: NO_STORE_HEADERS },
    );
  }

  if (!story) {
    return Response.json(
      { ok: true, alreadyDeleted: true },
      { headers: NO_STORE_HEADERS },
    );
  }

  try {
    await db.delete(stories).where(eq(stories.id, id));
    return Response.json({ ok: true }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error("Unable to remove story record after deleting stored files", error);
    return Response.json(
      {
        error: "The stored files were removed, but the library entry remains. Try deleting the story again.",
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
