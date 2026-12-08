import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { DEFAULT_ROOM } from "../lib/story-metadata";

export const stories = sqliteTable("stories", {
  id: text("id").primaryKey(),
  universe: integer("universe").notNull(),
  title: text("title").notNull(),
  narrator: text("narrator").notNull(),
  kind: text("kind").notNull().default("A narrated story"),
  description: text("description").notNull().default(""),
  tags: text("tags").notNull().default("[]"),
  durationSeconds: integer("duration_seconds").notNull().default(0),
  coverKey: text("cover_key").notNull(),
  coverType: text("cover_type").notNull(),
  audioKey: text("audio_key").notNull(),
  audioType: text("audio_type").notNull(),
  audioName: text("audio_name").notNull(),
  room: text("room").notNull().default(DEFAULT_ROOM),
  isFavourite: integer("is_favourite", { mode: "boolean" }).notNull().default(false),
  progressSeconds: integer("progress_seconds").notNull().default(0),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_stories_created_at").on(table.createdAt)]);
