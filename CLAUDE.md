# sale-management-ui

Read [DESIGN.md](DESIGN.md) before building or changing any UI.

- Use the shared controls in `src/components/ui` before writing new markup.
- Colors, radii, shadows and type sizes come from the tokens in `src/styles/index.css`. No hex values in components.
- A new token goes into `@theme` and into DESIGN.md in the same change; a new type size is also registered in `src/lib/cn.ts`.
- Check with `npm run build`.
