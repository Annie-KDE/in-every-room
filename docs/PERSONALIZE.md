# Personalise your library

The starter is deliberately opinionated, but none of the emerald velvet is welded to the floor.

## Words and identity

Edit `app/app-config.ts`:

- `name` — full app name in the header, player metadata, and installed app
- `shortName` — compact installed-app label
- `description` — browser and PWA description
- `ownerName` — greeting name
- `welcomeTagline` — small line above the moon sigil
- `welcomeTitleLines` — the two large title lines
- `welcomeDescriptionLines` — the three-line welcome description
- `enterLabel` — welcome button text
- `homePrompt` — sentence beneath the greeting
- `narratorPlaceholder` — hint shown in the upload form

The PWA manifest and page metadata read this same file, so you do not have to hunt down the app name in three places.

## Main backgrounds

Replace files using the same names to avoid code changes:

| File | Used for | Current size |
| --- | --- | --- |
| `public/emerald/welcome-gateway.png` | Welcome screen | 941 × 1672 |
| `public/emerald/home-doorway.png` | Home and Rooms | 941 × 1672 |
| `public/emerald/library-moon-leaves.png` | Library and story detail | 941 × 1672 |
| `public/emerald/player-moon-clouds.png` | Now Playing | 941 × 1672 |

Use portrait images with important details away from text-heavy central areas. Compress them before committing; mobile visitors pay for every dramatic cloud.

## Vinyl player

- `public/emerald/vinyl-disc.png` — square transparent disc, currently 1254 × 1254
- `public/emerald/vinyl-tonearm.png` — matching square transparent overlay, currently 1254 × 1254

Keep both canvases the same size so the tonearm remains aligned. The player rotates the disc only while audio is playing.

## Custom icons

The files in `public/emerald/icons/` are 256 × 256 transparent PNGs. `components/emerald-icons.tsx` maps filenames to controls. Replacing a PNG with the same filename changes the icon everywhere without touching the component.

Keep generous transparent padding and strong contrast. Tiny detailed lines become decorative dust at navigation size. A tragic fate for a perfectly good moon.

## Sample covers

The three square images in `public/covers/` are visual fixtures shown before the first real upload. Their sample text lives in `app/story-library.tsx` near `demoStories`.

You may replace the covers, rewrite those synthetic sample cards, or remove sample mode in a later customization. Never put a private real-world story or recording into a public Git repository as a sample.

## Colours and fonts

- Base theme colours and font families: `app/globals.css`
- Screen-specific gradients, spacing, animation, and layout: `app/emerald.css`
- Display font: `public/fonts/Newsreader-Variable.woff2`
- UI font: `public/fonts/SourceSans3-Variable.woff2`

Keep the font license files in `public/fonts/licenses/` if you keep the bundled fonts.

The included emerald artwork is licensed separately from the code. Read
`LICENSE-ARTWORK.md` before adapting it, and update `ASSETS.md` if a fork replaces
or adds files. New artwork does not automatically inherit the starter's license;
its owner must choose and document the permission terms.

## App icon

Replace `public/favicon.svg` for the browser and installed-app identity. After changing it, uninstall and reinstall the PWA during testing because Android may retain the old icon.

## Before publishing a customised fork

```powershell
npm run privacy:check
npm run audit:runtime
npm run lint
npm run typecheck
npm run build
```

The privacy check intentionally rejects audio files, database exports, live deployment IDs, common credential shapes, personal starter terms, and PNG text/EXIF chunks. Review the staged Git diff as well; automation is a net, not clairvoyance.
