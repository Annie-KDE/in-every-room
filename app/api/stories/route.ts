import { desc } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { getDb } from "@/db";
import { stories } from "@/db/schema";
import { requireApiUser } from "@/app/api/auth";
import { isSameOriginRequest } from "@/app/library-auth";
import {
  canonicalRoomName,
  displayRoomName,
} from "@/lib/story-metadata";
import {
  MAX_COVER_BYTES,
  type MediaObjectMetadata,
  type StorageBackend,
  maxAudioBytesFor,
  mediaObjectMetadata,
} from "@/lib/media-storage";

const AUDIO_TYPES = new Set([
  "audio/mpeg",
  "audio/mp4",
  "audio/aac",
  "audio/ogg",
  "audio/wav",
  "audio/webm",
]);
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const AUDIO_EXTENSIONS = new Map([
  ["audio/mpeg", "mp3"],
  ["audio/mp4", "m4a"],
  ["audio/aac", "aac"],
  ["audio/ogg", "ogg"],
  ["audio/wav", "wav"],
  ["audio/webm", "webm"],
]);

function activeStorageBackend(): StorageBackend {
  return env.STORAGE_BACKEND === "r2" ? "r2" : "kv";
}

function storageIsConfigured(backend: StorageBackend): boolean {
  return backend === "r2" ? Boolean(env.MEDIA_R2) : Boolean(env.MEDIA_KV);
}

async function putMedia(
  backend: StorageBackend,
  key: string,
  file: File,
  metadata: MediaObjectMetadata,
) {
  if (backend === "r2") {
    if (!env.MEDIA_R2) throw new Error("R2 media storage is unavailable.");
    await env.MEDIA_R2.put(key, file.stream(), {
      httpMetadata: {
        contentType: metadata.contentType,
        contentDisposition: metadata.contentDisposition,
      },
    });
    return;
  }

  if (!env.MEDIA_KV) throw new Error("KV media storage is unavailable.");
  await env.MEDIA_KV.put(key, file.stream(), { metadata });
}

async function deleteMedia(backend: StorageBackend, ...keys: string[]) {
  if (backend === "r2") {
    if (!env.MEDIA_R2) throw new Error("R2 media storage is unavailable.");
    await Promise.all(keys.map((key) => env.MEDIA_R2!.delete(key)));
    return;
  }

  if (!env.MEDIA_KV) throw new Error("KV media storage is unavailable.");
  await Promise.all(keys.map((key) => env.MEDIA_KV!.delete(key)));
}

function safeTags(raw: string) {
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((tag) => typeof tag === "string") : [];
  } catch {
    return [];
  }
}

function toClientStory(row: typeof stories.$inferSelect) {
  return {
    id: row.id,
    universe: row.universe,
    title: row.title,
    narrator: row.narrator,
    kind: row.kind,
    description: row.description,
    duration: row.durationSeconds
      ? `${Math.max(1, Math.round(row.durationSeconds / 60))} min`
      : "New story",
    minutes: Math.max(1, Math.round(row.durationSeconds / 60)),
    durationSeconds: row.durationSeconds,
    tags: safeTags(row.tags),
    cover: `/api/stories/${row.id}/cover`,
    audioUrl: `/api/stories/${row.id}/audio`,
    room: displayRoomName(row.room),
    isFavourite: row.isFavourite,
    progressSeconds: row.progressSeconds,
    createdAt: row.createdAt,
    uploaded: true,
  };
}

export async function GET() {
  const unauthorized = await requireApiUser();
  if (unauthorized) return unauthorized;

  try {
    const rows = await getDb().select().from(stories).orderBy(desc(stories.createdAt));
    return Response.json(
      { stories: rows.map(toClientStory) },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    console.error("Unable to load stories", error);
    return Response.json({ error: "Your library could not be loaded just now." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const unauthorized = await requireApiUser();
  if (unauthorized) return unauthorized;

  if (!isSameOriginRequest(request)) {
    return Response.json(
      { error: "Cross-origin request rejected." },
      { status: 403, headers: { "cache-control": "no-store" } },
    );
  }

  const backend = activeStorageBackend();
  if (!storageIsConfigured(backend)) {
    return Response.json({ error: "Story storage is unavailable." }, { status: 503 });
  }

  try {
    const form = await request.formData();
    const title = String(form.get("title") ?? "").trim();
    const narrator = String(form.get("narrator") ?? "").trim();
    const description = String(form.get("description") ?? "").trim();
    const kind = String(form.get("kind") ?? "A narrated story").trim();
    const requestedRoom = form.get("room");
    const tags = String(form.get("tags") ?? "")
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean)
      .slice(0, 8);
    const universe = Number.parseInt(String(form.get("universe") ?? ""), 10);
    const durationSeconds = Math.max(0, Number.parseInt(String(form.get("durationSeconds") ?? "0"), 10) || 0);
    const audio = form.get("audio");
    const cover = form.get("cover");

    if (!title || !narrator || !Number.isFinite(universe) || universe < 1) {
      return Response.json({ error: "Add a title, narrator, and universe number." }, { status: 400 });
    }
    if (!(audio instanceof File) || !(cover instanceof File)) {
      return Response.json({ error: "Choose both an MP3 and a cover image." }, { status: 400 });
    }
    const maxAudioBytes = maxAudioBytesFor(backend);
    if (!AUDIO_TYPES.has(audio.type) || audio.size > maxAudioBytes) {
      const maxAudioMegabytes = Math.round(maxAudioBytes / (1024 * 1024));
      return Response.json(
        { error: `Use an audio file no larger than ${maxAudioMegabytes} MB.` },
        { status: 400 },
      );
    }
    if (!IMAGE_TYPES.has(cover.type) || cover.size > MAX_COVER_BYTES) {
      return Response.json({ error: "Use a JPG, PNG, or WebP cover smaller than 10 MB." }, { status: 400 });
    }

    const db = getDb();
    const existingRooms = await db.select({ room: stories.room }).from(stories);
    const room = canonicalRoomName(
      requestedRoom,
      existingRooms.map(({ room: existingRoom }) => existingRoom),
    );

    const id = crypto.randomUUID();
    const audioKey = `stories/${id}/audio`;
    const coverKey = `stories/${id}/cover`;
    const storedAudioName = `story-audio.${AUDIO_EXTENSIONS.get(audio.type) ?? "bin"}`;

    await putMedia(
      backend,
      audioKey,
      audio,
      mediaObjectMetadata(
        audio.type,
        audio.size,
        `inline; filename="${storedAudioName}"`,
      ),
    );

    try {
      await putMedia(
        backend,
        coverKey,
        cover,
        mediaObjectMetadata(cover.type, cover.size),
      );
      const [row] = await db
        .insert(stories)
        .values({
          id,
          universe,
          title,
          narrator,
          description,
          kind: kind || "A narrated story",
          tags: JSON.stringify(tags),
          durationSeconds,
          coverKey,
          coverType: cover.type,
          audioKey,
          audioType: audio.type,
          audioName: storedAudioName,
          room,
        })
        .returning();
      return Response.json({ story: toClientStory(row) }, { status: 201 });
    } catch (error) {
      await Promise.allSettled([deleteMedia(backend, audioKey, coverKey)]);
      throw error;
    }
  } catch (error) {
    console.error("Unable to add story", error);
    const storageHint = backend === "kv"
      ? " The Free Edition may have reached its 1 GB storage allowance or today’s write limit."
      : "";
    return Response.json({
      error: `The story could not be added and its files were not kept.${storageHint}`,
    }, { status: 500 });
  }
}
