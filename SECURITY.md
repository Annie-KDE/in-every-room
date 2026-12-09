# Security

## Supported shape

This repository supports one password-protected Cloudflare Worker deployment per
listener. It is not a multi-user identity system. Anyone with the deployment's
password can view, upload, change, and delete stories in the same library.

Use a unique random `LIBRARY_PASSWORD` of at least 16 characters and an unrelated
`SESSION_SECRET` of at least 32 random characters. The application rejects short
configuration values, signs sessions with HMAC-SHA256, and uses an HttpOnly,
Secure, SameSite=Strict cookie.

The login route does not include durable brute-force throttling. Add a
Cloudflare rate-limiting rule before sharing the URL widely. Test the actual
deployed URL from an incognito window after every deployment or access change.

## Never commit

- `.env`, `.env.production`, `.dev.vars`, or other real secret files
- Cloudflare API tokens, passwords, private keys, session cookies, or account exports
- Generated `.cloudflare`, `dist`, dependency, or local runtime directories
- Audio exports, database files, backups, KV or R2 exports, or deployment archives
- D1, KV, or R2 identifiers and logs that reveal private story data when they are not needed in source

The `.gitignore` and privacy checker cover common cases. Always inspect the
staged diff too; a guardrail is useful, but it does not possess clairvoyance.

## If a secret may have leaked

1. Stop sharing the affected URL or repository.
2. Rotate `LIBRARY_PASSWORD` and `SESSION_SECRET` in Cloudflare.
3. Rotate any exposed Cloudflare token in the Cloudflare dashboard.
4. Remember that rotating `SESSION_SECRET` signs every browser out.
5. Remove the secret from Git history, not only the newest file, before making a repository visible again.
6. Check D1, the selected KV or R2 store, Worker, and access logs for unexpected activity without publishing private contents.

## Report a problem

Do not open a public issue containing a private story, recording, account
identifier, database ID, credential, or complete log. Describe the affected file
or route without attaching personal data, and rotate exposed credentials before
discussing the bug.

## Hosting check

Before a private upload, open the deployed URL in an incognito window. The
library must remain hidden behind the password door. Enter a wrong password to
confirm rejection, then use a disposable clip to verify the authenticated route.
