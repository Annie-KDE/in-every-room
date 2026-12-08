import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { stories } from "@/db/schema";
import { requireApiUser } from "@/app/api/auth";
import { isSameOriginRequest } from "@/app/library-auth";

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
