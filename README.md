# In Every Room

A private, mobile-first library for personal audio stories. Upload a narrated
story and its cover, gather stories into rooms, and listen through a softly
spinning emerald vinyl player.

<p align="center">
  <img src="public/emerald/welcome-gateway.png" width="260" alt="Moonlit emerald gateway artwork from In Every Room" />
</p>

## What is included

- Audio and cover uploads stored in a separate Cloudflare D1 database and R2 bucket for each installation
- A private password door with signed, secure browser sessions
- Search, rooms, tags, favourites, and remembered listening position
- Vinyl now-playing screen with 15-second skips, speed control, and sleep timer
- Android-friendly PWA shell and lock-screen Media Session controls
- Explicit offline saving for individual stories
- Confirmed, authenticated story deletion across D1 and R2, with best-effort
  cleanup of the current browser's matching offline copy
- The emerald interface, custom icon set, backgrounds, fonts, and synthetic sample covers
- One small configuration file for the app name, listener name, tagline, welcome copy, and narrator hint
- No personal stories, audio, account details, live deployment IDs, passwords, or credentials

## Start here

This edition is designed for **one person per deployment**. Each listener makes
her own private repository, Worker, database, bucket, password, and session
secret. Nobody receives access to the project owner's library or data.

Choose **Use this template** on GitHub, create a **private** repository, and
follow [Build your own private library](docs/SETUP.md). The guide includes a
copy-and-paste Codex prompt, a privacy check, Android installation steps, and a
disposable-story test ritual.

To change the words, artwork, icons, or colours, follow
[Personalise your library](docs/PERSONALIZE.md).

## Privacy before stories

The app protects the page and story API routes with the password configured for
that installation. It is a single-owner library, not a multi-user account
system. Anyone who knows the password can see and change that copy's library.

Before uploading a personal recording, open the deployed URL in an incognito
window and prove that it shows only the password door. Read
[PRIVACY.md](PRIVACY.md) before uploading anything irreplaceable or sensitive.

## Local developer preview

Prerequisites: Git and Node.js 24.22.x LTS. The pinned Cloudflare CLI also
supports Node.js 22.23.x and 26.12.x, but not every in-between major release.

```powershell
npm ci
Copy-Item .env.example .env
npm run privacy:check
npm run lint
npm run typecheck
npm run build
npm run dev
```

Replace the example values in `.env` before opening the preview. The local file
is ignored by Git. A visual preview can use the synthetic sample cards; uploads
need a configured D1 database, R2 bucket, and applied migrations.

On some Windows machines, the local Workers runtime can exit with a Miniflare
or `workerd` access violation even when Linux CI is green. Install the current
[Microsoft Visual C++ Redistributable](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist),
or run the Workers-only checks in WSL/Linux and test the deployed Worker. Do
not weaken the app's privacy checks to work around a local runtime crash.

Cloudflare sign-in, the required R2 storage subscription, first deployment,
resource creation, secrets, and database migrations are covered in
[docs/SETUP.md](docs/SETUP.md).

## Storage shape

- D1 stores titles, descriptions, tags, room names, favourites, duration, progress, and storage keys.
- R2 stores the uploaded cover and audio bytes.
- Explicitly saved offline copies live in that browser profile's Cache Storage.
- The Git repository never contains uploaded stories.

Keep the original audio and artwork somewhere safe. The app is a library, not
the only backup.

## Useful commands

| Command | Purpose |
| --- | --- |
| `npm ci` | Install the exact locked dependencies |
| `npm run dev` | Start the local Vinext preview |
| `npm run build` | Create Cloudflare Build Output |
| `npm start` | Preview the production build locally |
| `npm run deploy` | Build and deploy after the first Cloudflare setup |
| `npm run lint` | Check the source for common mistakes |
| `npm run typecheck` | Check TypeScript with the tracked Cloudflare binding types |
| `npm run typegen` | Regenerate Cloudflare types from the deployment configuration |
| `npm run audit` | Reject known high-severity dependency advisories, including build tools |
| `npm run audit:runtime` | Reject known high-severity runtime dependency advisories |
| `npm run privacy:check` | Reject personal data, credentials, audio, and metadata-bearing PNGs |
| `npm run db:generate` | Generate a migration after an intentional schema change |

## Current limits

- Story deletion removes the D1 record and matching R2 audio and cover objects,
  but D1, R2, and browser Cache Storage cannot share one transaction. A failure
  is reported clearly and the deletion can be retried.
- After a successful deletion, the app makes a best-effort attempt to remove
  that story's explicitly saved offline audio and cover from the current browser.
  Copies in other browser profiles or devices cannot be erased remotely.
- Offline saving is per browser profile and is not separate encryption.
- The service worker saves only stories chosen for offline use; it does not promise that every screen works forever without a connection.
- The upload route accepts audio up to 80 MB and covers up to 10 MB. In practice, an MP3 below roughly 50 MB and a cover below 2 MB are kinder to mobile connections.
- The password route does not include a durable brute-force limiter. Use a long random password and add a Cloudflare rate-limiting rule before sharing the URL widely.

## Licenses and permissions

This repository contains several clearly separated license scopes. Project-owned
application code uses MIT; the included emerald artwork uses CC BY-NC 4.0 to the
extent licensable rights exist; fonts and vendored components keep their own
licenses. See [LICENSES.md](LICENSES.md) for the exact map.

The starter is offered free. The bundled artwork is not licensed for commercial
use, and the project name or branding receives no trademark license. This is a
practical project notice, not legal advice.
