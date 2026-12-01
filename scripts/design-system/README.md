# Design system preview build

Builds the files of a Design System artifact from the app source. The first artifact was deleted on 2026-12-01, so publishing needs a new one, with its own brand book, cover and `design-system.json`.

```bash
npm run ds:build
```

Output goes to `.design-system/` (not committed):

| Path | Content |
|---|---|
| `project/tokens.json` | Colors, radii, shadows and type sizes read from `@theme` in `src/styles/index.css` |
| `project/components/bundle.js`, `bundle.css` | The real components and demos, compiled |
| `project/components/<Name>/` | One preview and README per card |
| `check.html` | Open in a browser to see every preview before publishing |

## What to edit

- **A new or changed card:** edit `demos.tsx`, then add its group, height, export list and description to the `C` table in `build.mjs`. Keep `export const demos = { … }` on one line.
- **Token descriptions and spacing values:** the `usage` and `tokens` objects in `build.mjs`.

## Publishing

The build does not publish. Ask Claude to publish `.design-system/project/` to the artifact.

The brand book (`README.md`), the cover and `design-system.json` live only in the artifact and are not generated here.

`tokens.json` and the card READMEs are overwritten on publish. Bring token changes made on the artifact into `index.css` first, or they are lost.
