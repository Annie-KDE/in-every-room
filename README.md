# In Every Room

A private, mobile-first library for personal audio stories. Upload a narrated
story and its cover, gather stories into rooms, and listen through a softly
spinning emerald vinyl player.

<p align="center">
  <img src="public/emerald/welcome-gateway.png" width="260" alt="Moonlit emerald gateway artwork from In Every Room" />
</p>

## What is included

- Audio and cover uploads stored in a separate Cloudflare D1 database and the listener's chosen KV namespace or R2 bucket
- A private password door with signed, secure browser sessions
- Search, rooms, tags, favourites, and remembered listening position
- Vinyl now-playing screen with 15-second skips, speed control, and sleep timer
- Android-friendly PWA shell and lock-screen Media Session controls
- Explicit offline saving for individual stories
- Confirmed, authenticated story deletion across D1 and the chosen media store, with best-effort
  cleanup of the current browser's matching offline copy
- The emerald interface, custom icon set, backgrounds, fonts, and synthetic sample covers
- One small configuration file for the app name, listener name, tagline, welcome copy, and narrator hint
- No personal stories, audio, account details, live deployment IDs, passwords, or credentials

## Start here

This edition is designed for **one person per deployment**. Each listener makes
her own private repository, Worker, database, media namespace, password, and session
secret. Nobody receives access to the project owner's library or data.

Choose **Use this template** on GitHub, create a **private** repository, and
follow [Build your own private library](docs/SETUP.md). The guide includes a
copy-and-paste Codex prompt, a privacy check, Android installation steps, and a
disposable-story test ritual.

To change the words, artwork, icons, or colours, follow
[Personalise your library](docs/PERSONALIZE.md).

## Choose your storage edition

Both editions keep the same interface, private password door, Android PWA,
cross-device library, and D1 metadata database. The difference is where the
audio and covers live.

| | **Free Edition** | **Roomier Edition** |
| --- | --- | --- |
| Media storage | Workers KV | R2 Standard |
| Published free storage | 1 GB across the Cloudflare account | 10 GB-month |
| App audio limit | 24 MiB per story | 80 MiB per story |
| Billing setup | Does not use or require activating R2 | Requires R2 checkout and a payment method |
| At the limit | Free-plan KV operations fail rather than becoming paid overage | Usage beyond R2's free allowance can be billed |
| Best for | A smaller library without R2 billing setup | Hundreds of stories, larger files, or more headroom |

The Free Edition is the simplest starting point when R2 billing setup is not
wanted. Cloudflare currently includes 100,000 KV reads and 1,000 KV writes per
day, with a 25 MiB limit for each value. At ordinary
audiobook MP3 sizes, a mostly unused 1 GB account is roughly enough for 60–110
short stories and their covers. Other KV projects in the account share that
1 GB. See [Workers KV pricing](https://developers.cloudflare.com/kv/platform/pricing/)
and [Workers KV limits](https://developers.cloudflare.com/kv/platform/limits/).

The Roomier Edition keeps the original R2 architecture. Cloudflare currently
publishes a monthly Standard-storage allowance of 10 GB-month, 1 million Class A
operations, 10 million Class B operations, and free internet delivery. R2 is a
usage-billed service, so enabling it requires a billing profile and overage is
possible. See [R2 pricing](https://developers.cloudflare.com/r2/pricing/).

> **Do not change an existing deployment's edition in place.** Switching the
> binding does not copy audio or covers between KV and R2. Keep using the edition
> that already holds the library until a documented migration path is available.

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
npm test
```

Then use `npm run build:free` and `npm run dev:free`, or
`npm run build:roomier` and `npm run dev:roomier`, for the edition you chose.

Replace the example values in `.env` before opening the preview. The local file
is ignored by Git. A visual preview can use the synthetic sample cards; uploads
need a configured D1 database, the chosen media binding, and applied migrations.

On some Windows machines, the local Workers runtime can exit with a Miniflare
or `workerd` access violation even when Linux CI is green. Install the current
[Microsoft Visual C++ Redistributable](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist),
or run the Workers-only checks in WSL/Linux and test the deployed Worker. Do
not weaken the app's privacy checks to work around a local runtime crash.

Cloudflare sign-in, first deployment, resource creation, secrets, and database
migrations are covered in
[docs/SETUP.md](docs/SETUP.md).

## Storage shape

- D1 stores titles, descriptions, tags, room names, favourites, duration, progress, and storage keys.
- Workers KV or R2 stores the uploaded cover and audio bytes, depending on the selected edition.
- Explicitly saved offline copies live in that browser profile's Cache Storage.
- The Git repository never contains uploaded stories.

Keep the original audio and artwork somewhere safe. The app is a library, not
the only backup.

## Useful commands

| Command | Purpose |
| --- | --- |
| `npm ci` | Install the exact locked dependencies |
| `npm run dev` | Start the backward-compatible Roomier preview |
| `npm run dev:free` | Start the Free Edition preview |
| `npm run dev:roomier` | Start the Roomier Edition preview explicitly |
| `npm run build` | Build the backward-compatible Roomier Edition |
| `npm run build:free` | Build the Free Edition explicitly |
| `npm run build:roomier` | Build the Roomier R2 Edition |
| `npm start` | Preview the production build locally |
| `npm run deploy` | Build and deploy the backward-compatible Roomier Edition |
| `npm run deploy:free` | Build and deploy the Free Edition explicitly |
| `npm run deploy:roomier` | Build and deploy the Roomier R2 Edition |
| `npm run lint` | Check the source for common mistakes |
| `npm run typecheck` | Check TypeScript with the tracked Cloudflare binding types |
| `npm run typegen` | Regenerate backward-compatible Roomier binding types |
| `npm run typegen:free` | Regenerate Free Edition binding types |
| `npm run typegen:roomier` | Regenerate Roomier Edition binding types explicitly |
| `npm test` | Check edition wiring and Free Edition byte-range handling |
| `npm run audit` | Reject known high-severity dependency advisories, including build tools |
| `npm run audit:runtime` | Reject known high-severity runtime dependency advisories |
| `npm run privacy:check` | Reject personal data, credentials, audio, and metadata-bearing PNGs |
| `npm run db:generate` | Generate a migration after an intentional schema change |

## Current limits

- Story deletion removes the D1 record and matching media values or objects,
  but D1, KV or R2, and browser Cache Storage cannot share one transaction. A failure
  is reported clearly and the deletion can be retried.
- After a successful deletion, the app makes a best-effort attempt to remove
  that story's explicitly saved offline audio and cover from the current browser.
  Copies in other browser profiles or devices cannot be erased remotely.
- Offline saving is per browser profile and is not separate encryption.
- The service worker saves only stories chosen for offline use; it does not promise that every screen works forever without a connection.
- The Free Edition accepts audio up to 24 MiB; the Roomier Edition accepts audio
  up to 80 MiB. Both accept covers up to 10 MiB. A cover below 2 MiB is kinder
  to storage allowances and mobile connections.
- The password route does not include a durable brute-force limiter. Use a long random password and add a Cloudflare rate-limiting rule before sharing the URL widely.

## Licenses and permissions

This repository contains several clearly separated license scopes. Project-owned
application code uses MIT; the included emerald artwork uses CC BY-NC 4.0 to the
extent licensable rights exist; fonts and vendored components keep their own
licenses. See [LICENSES.md](LICENSES.md) for the exact map.

The starter is offered free. The bundled artwork is not licensed for commercial
use, and the project name or branding receives no trademark license. This is a
practical project notice, not legal advice.
