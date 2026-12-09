# Privacy model

In Every Room is a single-person library. Each installation has its own
Cloudflare Worker, D1 database, chosen Workers KV namespace or R2 bucket,
library password, and session secret.
It does not connect to the project owner's private app or data.

## What the repository contains

- Application source and database migrations
- Synthetic sample story cards and generated sample art
- Emerald interface art, icons, and fonts
- No uploaded audio, real story records, account information, live resource IDs, passwords, or credentials

## What each installation stores

- **D1:** story text, tags, room, duration, favourite state, listening progress, and storage keys
- **Workers KV or R2:** cover and audio bytes, depending on the selected edition
- **Secure session cookie:** a signed expiry token; the password itself is not stored in the cookie
- **Browser Cache Storage:** stories explicitly saved for offline listening
- **Browser and media-session state:** normal state needed for playback and PWA installation

The app does not add analytics, advertising trackers, or a connection to the
starter maintainer.

## The important boundary

The password protects the page and story API routes. The schema has no per-user
ownership column: everyone who knows one deployment's password shares that
library and can change it. Give every listener a separate deployment and do not
share the password casually.

The media store is not the only privacy boundary. The application routes can
serve its values or objects, so the password, signed session, HTTPS deployment, and secret
handling all matter.

Use a unique random password of at least 16 characters. The starter currently
has no durable brute-force limiter; add a Cloudflare rate-limiting rule to the
login route before sharing the URL widely.

## Offline copies

Offline audio and covers are stored in that browser profile's Cache Storage only
after the listener chooses **Save offline**. They are not separately encrypted by
the app, and they may remain playable in that browser after the web session
expires.

Clear the app's stored site data before giving away a device, changing a shared
browser profile, or after a device is lost. Pressing the lock button ends the
web session but cannot remotely erase a browser's offline storage.

## Metadata and filenames

The server replaces the original served audio filename with a generic one. It
does not rewrite the uploaded audio or cover bytes. Embedded ID3, EXIF, XMP, or
similar metadata may therefore remain. Inspect or strip metadata before
uploading sensitive media.

## Backups and deletion

Keep original stories and covers somewhere else. Offline browser copies are a
convenience, not a backup.

The authenticated story-detail delete action requires explicit confirmation. It
removes the story's D1 row and matching KV values or R2 objects. D1 and the media
store cannot share one transaction, so a partial failure is reported clearly
and the deletion is safe to retry.

After the server-side deletion succeeds, the app makes a best-effort attempt to
remove that story's explicitly saved audio and cover from the current browser's
Cache Storage. It cannot remotely erase offline copies stored in another browser
profile or on another device; clear those copies on each device that saved them.

## Release privacy gate

Before sharing source from a customised copy:

1. Run `npm run privacy:check`.
2. Run `npm run audit:runtime`, `npm run lint`, `npm run typecheck`, `npm test`,
   `npm run build:free`, and `npm run build:roomier`.
3. Review every staged file and the staged diff.
4. Confirm no ignored `.env*` file, database export, KV or R2 export, or media file was forced into Git.
5. Confirm the repository has clean template history rather than copied private history.
6. Verify repository visibility and collaborators after pushing.
