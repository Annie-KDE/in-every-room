// Checked-in fallback types keep ordinary TypeScript checks independent from
// the local Workers runtime. `npm run typegen` remains the authoritative CI and
// deployment check for the current Cloudflare configuration.
declare namespace Cloudflare {
  interface Env {
    ASSETS: Fetcher;
    DB: D1Database;
    BUCKET: R2Bucket;
    LIBRARY_PASSWORD: string;
    SESSION_SECRET: string;
  }
}
