# Build your own private library

This is the gentle route. You do not need to understand the framework before
you begin. You need your own private repository, a Cloudflare account, Node.js
24.22.x LTS, and either Codex or a patient willingness to follow the steps. The
pinned Cloudflare CLI also supports Node.js 22.23.x and 26.12.x, but not every
in-between major release.

## Before you begin: choose one edition

Both editions create a private cloud library with the same interface, password
door, Android installation, cross-device access, and D1 metadata database.

### Free Edition — smaller, no R2 setup

- Stores audio and covers in Workers KV.
- Uses up to 1 GB of KV storage across the Cloudflare account.
- Accepts audio up to 24 MiB and covers up to 10 MiB.
- Does not use or require activating R2 or adding a payment method for R2.
- Free-plan KV operations fail when their allowance is reached instead of
  automatically becoming paid overage.

Cloudflare currently publishes allowances of 100,000 KV reads and 1,000 writes
per day, with a 25 MiB maximum for each value. At ordinary audiobook MP3 sizes,
a mostly unused account can usually hold about 60–110 short stories and their
covers. Other KV projects in the account share the 1 GB. Read the current
[Workers KV pricing](https://developers.cloudflare.com/kv/platform/pricing/)
and [Workers KV limits](https://developers.cloudflare.com/kv/platform/limits/).

### Roomier Edition — R2 storage

- Stores audio and covers in R2 Standard storage.
- Includes Cloudflare's published 10 GB-month free storage allowance.
- Accepts audio up to 80 MiB and covers up to 10 MiB.
- Requires activating R2 with a billing profile and payment method.
- Usage beyond R2's free allowance can be billed automatically.

Cloudflare currently also publishes 1 million Class A operations, 10 million
Class B operations, and free internet delivery in the monthly R2 allowance.
Read the current [R2 pricing](https://developers.cloudflare.com/r2/pricing/)
before deployment because platform allowances and rates can change.

This guide covers only this project. Unrelated paid Cloudflare products or plan
upgrades remain outside its setup.

> **Do not switch an existing deployment's edition in place.** Changing the
> binding does not migrate existing audio or covers between KV and R2. Keep the
> edition that already holds the library until a documented migration path is
> available.

## 1. Make your own private copy

On GitHub, choose **Use this template**, then **Create a new repository**. Give
it any name you like and select **Private**. A template copy starts with its own
history and keeps later personal changes out of the public starter.

Do not ask for access to somebody else's Worker, database, media namespace, secrets, or
deployed app. Every listener should have her own small universe.

Clone or open the new repository, then install its locked dependencies:

```powershell
npm ci
```

## 2. Personalise the welcome

Open `app/app-config.ts` and replace the safe starter values. At minimum, change
`ownerName: "Reader"` to the name you want in the greeting.

You can keep every visual exactly as it is. To change the artwork or icons, use
[PERSONALIZE.md](PERSONALIZE.md) before publishing.

## 3. Create two private secrets

The app uses:

- `LIBRARY_PASSWORD`: the key you type at the private door. Use at least 16 random characters and do not reuse an important password.
- `SESSION_SECRET`: a random value of at least 32 characters used to sign browser sessions. It is not the password you type.

For a local preview, copy the harmless example and replace both values:

```powershell
Copy-Item .env.example .env
```

Never commit `.env`, `.env.production`, or any other real secret file. Changing
`SESSION_SECRET` later signs every device out, which is useful if a device or
session may no longer be trusted.

## 4. Check the clean copy locally

```powershell
npm run privacy:check
npm run audit
npm run audit:runtime
npm run lint
npm run typecheck
npm test
```

Then preview the edition you chose.

For **Free**:

```powershell
npm run build:free
npm run dev:free
```

For **Roomier**:

```powershell
npm run build:roomier
npm run dev:roomier
```

Open the local address shown in the terminal. The password door should appear.
The synthetic cards can be used to inspect the interface before storage exists;
real uploads need the Cloudflare resources and database migration below.

If Windows exits with Miniflare or `workerd` `ERR_RUNTIME_FAILURE` or an access
violation during `typegen`, build, or preview, that can be a local Workers
runtime problem rather than an application failure. Install the current
[Microsoft Visual C++ Redistributable](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist),
or run those checks in WSL/Linux and test the deployed Worker. Do not remove
the password or privacy checks to make the local runtime start.

## 5. Let Codex do the Cloudflare setup

If you prefer the human-sized version, give Codex the prompt for your chosen
edition.

For **Free**:

```text
Set up this repository as my own NEW private In Every Room Free Edition using
mode free. Do not reuse or copy another person's Worker, D1 database, KV
namespace, secrets, deployment, or data. Use the existing cloudflare.config.ts
shape: Worker in-every-room-free, D1 database in-every-room-free-db, binding DB,
KV binding MEDIA_KV, and STORAGE_BACKEND=kv. Do not create or enable R2. Stop and
let me complete Cloudflare sign-in myself. Help me choose a random library password
of at least 16 characters and a separate session secret of at least 32 random
characters; never print or commit either value. Build the app, perform the first
deployment with its secrets, identify the newly created D1 database ID, and
apply every SQL migration in drizzle/ in filename order with cf using
--dir drizzle. Do not upload personal media. After deployment, verify in an
incognito window that only the password door appears. Then use one disposable
audio clip and cover to test upload, playback, seeking, favourite, progress
saving, offline saving, and confirmed deletion. Verify the story disappears
without a manual reload and remains absent after a refresh. Run the privacy,
runtime audit, lint, typecheck, and build checks before declaring it finished.
```

For **Roomier**:

```text
Set up this repository as my own NEW private In Every Room Roomier Edition using
mode roomier. Do not reuse or copy another person's Worker, D1 database, R2
bucket, secrets, deployment, or data. Use the existing cloudflare.config.ts
shape: Worker in-every-room, D1 database in-every-room-db, binding DB, R2 bucket
in-every-room-media through binding MEDIA_R2, and STORAGE_BACKEND=r2. Stop and
let me complete Cloudflare sign-in and the protected R2 checkout myself. Help me
choose a random library password of at least 16 characters and a separate session
secret of at least 32 random characters; never print or commit either value.
Build the app, perform the first deployment with its secrets, identify the newly
created D1 database ID, and apply every SQL migration in drizzle/ in filename
order with cf using --dir drizzle. Do not upload personal media. After deployment,
verify in an incognito window that only the password door appears. Then use one
disposable audio clip and cover to test upload, playback, seeking, favourite,
progress saving, offline saving, and confirmed deletion. Verify the story
disappears without a manual reload and remains absent after a refresh. Run the
privacy, runtime audit, lint, typecheck, and both edition build checks before
declaring it finished.
```

Cloudflare authentication is protected. Complete it yourself when the browser
opens; do not paste account tokens into chat or source files.

## 6. If you chose Roomier, enable R2

Free Edition readers should skip this section.

Before deploying Roomier, open **Storage & databases → R2 → Overview** in the
Cloudflare dashboard and complete the R2 checkout. Cloudflare currently includes
a monthly free allowance, but R2 is usage-billed beyond it and requires a billing
profile with a payment method. Review the current
[R2 pricing](https://developers.cloudflare.com/r2/pricing/) before storing media.

The `cf` tool may offer to finish this during resource provisioning. If it sends
you to the dashboard instead, complete the protected checkout yourself and run
the Roomier deployment again. Do not paste payment details or account tokens into
chat or source files.

## 7. Manual first deployment

Each edition has separate resources so that choosing one cannot accidentally
replace the other:

- **Free:** Worker `in-every-room-free`, D1 database `in-every-room-free-db`,
  KV binding `MEDIA_KV`, and `STORAGE_BACKEND=kv`.
- **Roomier:** Worker `in-every-room`, D1 database `in-every-room-db`, R2 bucket
  `in-every-room-media` through `MEDIA_R2`, and `STORAGE_BACKEND=r2`.

Both use the `DB`, `LIBRARY_PASSWORD`, and `SESSION_SECRET` bindings.

Sign in:

```powershell
npx cf auth login
```

Make a production-only secret file by copying `.env.example`, replace both
values, then build and perform the first deployment:

For this dotenv file, generate values from letters, numbers, `-`, and `_`. If
you intentionally use a literal `$`, write it as `\$`, because `cf` expands
dotenv variables before uploading them.

```powershell
Copy-Item .env.example .env.production
```

For **Free**:

```powershell
npm run build:free
npx cf deploy --prebuilt --mode free --secrets-file .env.production
```

For **Roomier**:

```powershell
npm run build:roomier
npx cf deploy --prebuilt --mode roomier --secrets-file .env.production
```

The deployment output or the Cloudflare dashboard will show the ID of the new
D1 database. Apply the tracked migrations to that exact ID:

```powershell
npx cf d1 migrations apply <YOUR_NEW_DATABASE_ID> --dir drizzle
```

After deployment succeeds, delete `.env.production` from the working folder or
move the values into a password manager. Later rotations use the private CLI
prompts below, so the plaintext production file does not need to remain on disk.

`cf d1 migrations apply` currently accepts a database **ID**, not the `DB`
binding name. Do not paste somebody else's ID. After the first setup, ordinary
code updates can use the matching command:

```powershell
npm run deploy:free
npm run deploy:roomier
```

`npm run deploy` remains an alias for the original Roomier deployment. Use the
explicit edition command when following this guide so the intended target stays
obvious.

If you rotate an existing secret, Cloudflare's current command shape is:

```powershell
npx cf workers secrets update LIBRARY_PASSWORD --worker in-every-room-free
npx cf workers secrets update SESSION_SECRET --worker in-every-room-free
```

For Roomier, use:

```powershell
npx cf workers secrets update LIBRARY_PASSWORD --worker in-every-room
npx cf workers secrets update SESSION_SECRET --worker in-every-room
```

The CLI asks for the values privately. Rotating `SESSION_SECRET` signs every
browser out.

## 8. Prove the door is locked

Before uploading a real story:

1. Open the published URL in an incognito window.
2. Confirm that the library does not appear and the password door does.
3. Enter a wrong password and confirm it is rejected.
4. Enter the correct password and confirm the app opens.
5. Press the small crescent in the header to lock the library again.

Use a long random password. The starter does not include a durable brute-force
limiter, so add a Cloudflare rate-limiting rule to the login route before sharing
the URL widely.

## 9. Run the disposable-story test ritual

Use a disposable audio clip and cover that contain no private information.

1. Upload the clip with a title, narrator, universe number, room, and cover.
2. Play it, seek forward and back, and change playback speed.
3. Mark it as a favourite and refresh the page.
4. Listen for at least 15 seconds, refresh, and confirm the progress is remembered.
5. Save it offline, switch the device briefly offline, and play the saved story.
6. Return online, delete it from the story detail screen, approve the explicit
   confirmation, and confirm it disappears immediately without a manual reload.
7. Refresh and confirm it does not return. The app should also clear that story's
   explicitly saved audio and cover from this browser; copies saved in another
   browser or device must be cleared there.

If those checks pass, the database, chosen media storage, range streaming, state saving,
offline cache, and deletion path are speaking to one another.

## 10. Install it on Android

1. Open the deployed app in Chrome on Android and unlock it.
2. Open Chrome's menu.
3. Choose **Install app** or **Add to Home screen**.
4. Open it from the new icon and play the disposable story.
5. Lock the phone and confirm that title, cover, pause, and seek controls appear.

Menu wording varies by Android and Chrome version. Open the installed app once
while online before relying on an offline-saved story.

## 11. Add real stories carefully

- Keep the originals somewhere else.
- Free Edition audio must be no larger than 24 MiB; Roomier accepts audio up to
  80 MiB. Prefer JPEG or WebP covers below 2 MiB even though both editions accept
  covers up to 10 MiB; smaller art preserves storage and mobile data.
- Inspect or strip embedded ID3, EXIF, XMP, and similar metadata before upload. The app changes the served filename but does not rewrite the uploaded bytes.
- On a shared, sold, or lost device, clear this app's stored site data to remove offline Cache Storage copies.

## Updating later

Keep personal words and art changes in your private repository. When the starter
receives an update, ask Codex to compare it with the template, preserve
`app/app-config.ts` and your assets, run every check above, and repeat the
disposable-story ritual before deploying.
