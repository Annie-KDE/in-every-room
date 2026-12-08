# License map

This repository uses multiple licenses because its application code, artwork,
fonts, and vendored components do not have the same permission terms.

| Material | Scope | License |
| --- | --- | --- |
| Project-owned application code and documentation | Source files in this repository except the exclusions below | [MIT](LICENSE) |
| Included emerald artwork and sample covers | Files listed in [ASSETS.md](ASSETS.md) | [CC BY-NC 4.0](LICENSE-ARTWORK.md), only to the extent licensable rights exist and are held by `@annieandkai-bot` |
| Newsreader font | `public/fonts/Newsreader-Variable.woff2` | SIL Open Font License in `public/fonts/licenses/Newsreader-OFL.txt` |
| Source Sans 3 font | `public/fonts/SourceSans3-Variable.woff2` | SIL Open Font License in `public/fonts/licenses/SourceSans3-LICENSE.md` |
| shadcn-derived UI source and configuration | `components.json` and `components/ui/` | MIT terms in `components/ui/SHADCN-LICENSE.md` |
| npm dependencies | Packages installed from `package-lock.json` | Each package's own upstream license |

The top-level MIT license covers only material for which the project owner holds
the rights needed to offer that license. It does not relicense the artwork,
fonts, vendored code, or installed dependencies listed above.

The bundled artwork is limited to non-commercial licensed use. The project name
and branding receive no trademark license. This map is a practical statement of
the repository's intended permission boundaries, not legal advice.
