import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

function requireDatabaseBinding(): D1Database {
  const database = env.DB;
  if (!database) {
    throw new Error(
      "Cloudflare D1 binding `DB` is unavailable. Check cloudflare.config.ts and your local environment."
    );
  }
  return database;
}

export function getDb() {
  return drizzle(requireDatabaseBinding(), { schema });
}
