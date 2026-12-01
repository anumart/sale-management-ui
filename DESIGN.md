# Design Guide — sale-management-ui

This is the design system for this React app. Follow it whenever you build or change UI so new screens look like they belong to the same product.

- **Shared controls:** `src/components/ui`. Use them before writing new markup.
- **Tokens:** `src/styles/index.css` (`@theme`). Every token is a Tailwind utility.
- **Live reference:** run `npm run dev` and open **/ui-kit**. It shows every shared control.
- **Approved mockups:** [supplier detail design](https://claude.ai/artifact/JXs3EGmvbRuA5s1PgpWMK2) (boards Main, Tablet and Mobile; private, ask the owner for access). When this guide and the mockup disagree, fix this guide first, then the code.

---

## 1. Design principles

Theme: **"Porcelain" content and top bar with "Ink Coral" navigation.** One theme only: there is no user-selectable background, glass style or theme color, and no dark mode. The Porcelain colors come from variant 1 of [Design Token 5 แบบ](https://claude.ai/artifact/2VVv75NyDnG9FVLmWjVA7W) (private); where the mockups below show rose tints, Porcelain wins.

1. **Calm, neutral canvas.** The page is one flat light gray (`bg`, set on `<html>`), with no gradient or pattern. Cards are near-white with neutral gray lines and a soft gray shadow.
2. **Gradients in three places only:** the navigation (`--nav-bg`), one hero block on a detail page, and the login page (artwork and headline). Everything else is a flat fill.
3. **Ink does, coral points.** `primary` (ink) is the main action and selection. `theme` (coral) marks identity and emphasis: the current page in the navigation, section accent bars, the hero value block, charts. Coral is not a button color, except as the `theme` tone of the CTA button (§5).
4. **Coral is never light-surface text.** Text or icons in coral on white or on the page use `text-theme-fg`. Text on a coral fill is `text-on-theme` (dark), never white.
5. **Status colors are semantic only.** `success` (green), `danger` (red), `warning` (orange), `info` (blue). Don't use them for decoration. A CTA button `tone` follows the meaning of its action.
6. **Soft and rounded.** Cards 28px, inner panels 20px, controls 14px or pill, icon buttons and avatars circles.
7. **Generous whitespace.** Cards use `p-6 xl:p-7`; table rows have about 14px vertical padding.
8. **Use Tailwind utilities and the tokens below.** No inline hex values, CSS modules or UI libraries. Icons are inline SVG components in `src/components/icons`.

---

## 2. Design tokens

Defined in `src/styles/index.css`. Use them as utilities, for example `bg-primary`, `text-muted`, `rounded-card`, `shadow-card`, `glass`.

| Token (utility suffix) | Value | Use |
|---|---|---|
| `bg` | `#f5f5f5` | Page background, flat (set on `<html>`) |
| `surface` | `#ffffff` | Solid white: inputs, tables, modals |
| `glass` / `glass-strong` / `glass-edge` | white 84% / white 90% / `#ececec` | Card fill, floating layers, card edge |
| `field` / `field-edge` | white / `#e5e5e5` (light by choice; below 3:1 on white) | Form controls and their borders |
| `field-edge-active` | `#b9b8bf` (below 3:1 on white) | Hovered border of buttons and cards, unchecked checkbox and radio border, global focus outline |
| `field-accent` / `field-tint` | `#5d6275` / `#f4f4f5` | Form controls only: focus ring and icon, checked state / resting fill |
| `field-edge-hover` / `field-focus-edge` | `#cdced5` / `#b4b6c0` (below 3:1 on white by choice) | Form box border: hover / focus |
| `field-invalid-edge` / `field-off-edge` | `#cf8282` / `#d4d3da` | Form box border: invalid / disabled (dashed) |
| `line` / `line-strong` | `#ececec` / `#e0e0e0` | Dividers / stronger borders |
| `fill` / `fill-strong` | `#f5f5f6` / `#e9e9eb` | Neutral fills |
| `ink` / `ink-2` | `#221a22` / `#3f393f` | Primary text / form labels |
| `muted` / `placeholder` | `#625c66` / `#6f6a72` | Captions / placeholders |
| `theme` / `-hover` / `-soft` / `-fg` / `on-theme` | `#ff6b6b` / `#ff5252` / `#ffe3e3` / `#b3262f` / `#260505` | Coral (principles 3 and 4) |
| `primary` / `-hover` / `-soft` / `on-primary` | `#1b1d2e` / `#33354e` / `#e9e9ee` / white | Main action, selection |
| `primary-fg` / `-fg-hover` | ink / `#b3262f` | Links |
| `theme-light` / `brand` | `#ffc2b8` / `#e33f4f` | Login page only: headline gradient end / the large "Flower" wordmark |
| `success` / `-fg` / `-bg` | `#17784a` / `#12603a` / `#dff1e5` | Positive; `accent` has the same values (switch, activate actions) |
| `danger` / `-fg` / `-bg` | `#a81c1c` / `#a81c1c` / `#fbe5e3` | Destructive, error |
| `warning` / `-fg` / `-bg` | `#f79009` / `#7d4804` / `#fdebd0` | Needs attention |
| `info` / `-fg` / `-bg` | `#0a6a96` / `#095f87` / `#dcf0fa` | Neutral information; text on the solid fill is white |
| `table-hover` / `-foot` | `#eeeef4` / `#f7f7f9` | Row hover and footer of `DataTable`. Table headers (`DataTable` and `.data-table`) are `primary` with `on-primary` text, plain in print |
| `nav`, `nav-deep`, `nav-ink`, `nav-muted`, `nav-caption`, `nav-line`, `nav-pill` | Ink Coral set | Sidebar and bottom bar, over `--nav-bg` |
| `topbar-bg` / `topbar-line` | white / `#ececec` | Top bar fill and bottom line |
| `topbar-button-bg` / `topbar-button-line` | white / `#e5e5e7` | Round buttons in the top bar (`IconButton`) |
| `chart-3` / `chart-4` | `#f5d9a8` / `#d8d8de` | Extra data colors |
| `rounded-card` / `rounded-panel` / `rounded-control` | 28px / 20px / 14px | Cards / tables and inner panels / inputs |
| `shadow-card` / `shadow-pop` / `shadow-modal` | neutral gray soft layers | Cards / floating layers and CTA hover / modals and toasts |
| `ease-smooth` / `ease-spring` | ease-out / overshoot | Default motion / the CTA button lift |

**Which tone to use:** solid fill `bg-X` with `text-on-X`; text in an intent color on a light surface `text-X-fg`; tinted background `bg-X-bg`.

**Surface utilities:** `glass` for in-flow cards (no `backdrop-filter`, so dropdowns are not trapped); `glass-blur` for floating layers only.

**`grad-*` utilities** are legacy names that now paint flat fills. Use `bg-*` in new code.

**Data colors (charts and legends), in order:** `theme`, `primary`, `chart-3`, `chart-4`.

If you need a new color, add it to `@theme` first. Never scatter hex values through components.

---

## 3. Typography

- **Base size:** 16px (1rem). Write arbitrary sizes in `rem` (hairline borders excepted).
- **Font:** `Sofia Sans` for Latin text and numbers, falling back per glyph to `IBM Plex Sans Thai`. Both are loaded in `index.html` in weights 300/400/500/600/700.
- **Headings:** add `tracking-tight` to page, card and modal titles.
- **Weights:** 400 for body (the default), 500 for labels, list titles and buttons, 600 for card titles and emphasized numbers. Don't set 300 on running text.
- **Numbers:** use `tabular-nums` in tables and prices.

**Type scale.** Set at a 16px base. The custom sizes are defined in `@theme` in `index.css` and registered with tailwind-merge in `lib/cn.ts`; register any new size there too, or `cn()` treats it as a text color and drops it. Do not add `xl:` size bumps; one size per role.

| Token | Size | Role |
|---|---|---|
| `text-hero` | 3rem (48px) | The one big value of a detail page |
| `text-stat` | 2rem (32px) | Summary card value |
| `text-page` | 1.625rem (26px) | Page title |
| `text-title` | 1.375rem (22px) | Card and section titles |
| `text-display` | 1.3125rem (21px) | Modal title, amounts |
| `text-base` / `text-body` | 1rem (16px) | Body, list titles, table cells |
| `text-control` / `text-sm` | 0.875rem (14px) | Buttons, tabs, labels, captions, table headers, pills |
| `text-xs` | 0.75rem (12px) | Fine print only |

| Role | Classes |
|---|---|
| Page title (`Topbar`) | `text-page font-semibold tracking-tight` |
| Page subtitle | `text-control text-muted` |
| **Section title (`SectionHeading`)** | `text-title font-semibold tracking-tight`, the same on every card and data section (§4.3) |
| Section subtitle | `text-control text-muted` |
| Section title inside a card | `text-title font-semibold` |
| Summary card title | `text-base font-semibold truncate` |
| Summary card value | `text-stat font-medium tracking-tight` |
| Summary card caption | `text-sm` |
| List item title | `text-base font-medium` |
| Table cell | `text-body` (set on the `<table>`) |
| Table header | `text-sm font-semibold text-on-primary` on `primary` |
| Labels | `text-control font-medium text-ink-2` |
| Captions, meta text | `text-sm text-muted` |

Always use `SectionHeading` for card and section titles so every title looks the same (§4.3).

---

## 4. Layout

### 4.1 App shell (`src/components/layout`)
```
AppLayout   flex: [Sidebar | main]   (wider than 900px)
            main + BottomBar         (900px and narrower)
├── main
│   ├── <Topbar />   sticky solid white bar: breadcrumb + circle action buttons
│   └── page content
├── <ConfirmHost />  (global confirm box)
└── <Toaster />      (global toasts)
```

- **Menu definition:** `navigation.tsx` is the only list of modules. Sub pages come from each feature's `…Sections` array; add a page there and both navigations show it.
- **Sidebar:** dark Ink Coral (`bg-nav bg-[image:var(--nav-bg)]`), 312px, one accordion group per module with its pages as a tree; collapses to 92px. The profile menu sits at its bottom.
- **Bottom bar:** full width, same dark background (`--nav-bg-bar`), current module marked in coral. A module opens a bottom sheet (`Sheet tone="nav"`) with its pages as equal-size tiles (`BentoMenu`), in menu order, the last row centred.
- **Top bar:** breadcrumb `module / page`, plus `/ record` on pages below. `PageHeading` supplies the record name and parent. On phones a lower page shows only a back button to its parent. With the bottom bar, the top bar also holds the logo and the profile menu.
- Only one navigation is mounted at a time (`useCompactNav()`).

**Login page.** `/login` sits outside the app shell, without navigation (`features/auth/LoginPage.tsx`). Phones show a short artwork band above the form, portrait tablets a tall one, and the `split:` variant (landscape, 1024px and wider) puts the artwork left and the form right. The artwork is in `public/login/`. Every other page redirects there when signed out.

### 4.2 Breakpoints
| Width | Navigation |
|---|---|
| ≥ 1280px | Sidebar, expanded |
| 901–1279px | Sidebar, collapsed by default |
| 640–900px | Bottom bar with every module |
| < 640px (phone) | Bottom bar with four modules plus "เพิ่มเติม" |

Use the `nav:` / `max-nav:` variants for styles that depend on which navigation is shown. `AppLayout` pads `main` so the bottom bar doesn't cover content; anything fixed or sticky at the bottom uses `max-nav:bottom-28`.

### 4.3 Section heading (mandatory)
Every card or section that holds data is introduced by `SectionHeading`:

- A 4px coral accent bar (`bg-theme`), the title (`h2`, `text-title`), and one line of subtitle (`text-control text-muted`).
- It sits **on the page background, above** the panel it introduces, and that panel has no title of its own. `<Card>` does this by itself when its first child is `<CardHeader>`: do not wrap or restyle it per page.
- A section whose content is a table has **one box only**: the table panel. `Card` drops its own panel when it holds a `DataTable` or a `data-table`, except when the tables belong to sub-items (one `<section>` each).
- `<Card inset>` keeps the title inside the panel. Use it only for a card that is one item or one tool of a page: a settings group, a chart, one route in a list of cards.
- The section's action (for example "เพิ่มจุดรับสินค้า") goes on the right; on phones it spans the width.
- A list page opens with this heading (for example "ซัพพลายเออร์ทั้งหมด"), followed by the search and filters, then the table panel.
- Do not hand-write the bar or the heading. Use `Card` + `CardHeader`, or `SectionHeading` above a panel that is not a `Card`.
- There is no floating "+": a page's create button is in its heading at every width, and spans phones.

Not covered: modals and confirm boxes, summary cards (`StatCard`), a detail page's title block and side card, and sub-items inside a panel (such as one pickup point).

### 4.4 Detail page
Reference: `features/procurement/SupplierDetailPage.tsx`.

1. **Title block** (no card): icon circle, kicker (record type), `h1` `text-page` with its status pill, one summary line, and the record-level action on the right. Use `<PageHeading hideTitle … />` so the breadcrumb still gets the record name. On phones the action spans the width.
2. **Inactive record:** a `warning` `Alert` under the title block, dismissible.
3. **Two columns:** content sections (`flex-[999_1_37.5rem]`) and a side card with contact details (`flex-[1_1_17rem]`); the side card drops below when there is no room.
4. **Section heading:** `SectionHeading` (§4.3).
5. **Hero block:** at most one value per card on `--hero-bg` with `text-on-theme` and `text-hero`; `bg-fill-strong` when the record is inactive.
6. **Tables on phones:** a table of few columns becomes a list (see `SupplierMaterials`), sharing the same sort state.

### 4.5 List page
Reference: `features/procurement/SuppliersListPage.tsx` and `SuppliersTable.tsx`.

1. **Section heading** with the create button (§4.3).
2. **Toolbar:** `ListToolbar` with the search box. A filter with up to about four choices is a `SegmentedControl variant="ink"` with counts; a longer one is a `FilterSelect`. It puts search, filters and filter button in one white bar (`rounded-panel`, `field-edge` border), with chips, result count and a text "ล้างเงื่อนไข" on one line below. A picker inside a form uses `variant="plain"` (separate controls).
3. **Table:** `RecordTable` (a `DataTable` plus the phone list, 10 rows, `jump` pager) directly on the page. Use it for every list table, including the sections of multi-table pages. The first column is the record's name as a link, with a muted second line. Counts are shown large with their unit. Hide the least important columns below 1100px. The pagination footer always shows.
4. **Row actions:** round icon buttons. Activate/deactivate is a round `IconPower` button, `accent` or `danger`. The name link opens the record, so there is no "view" button.
5. **Phones:** a list with a `SortBar`, sharing the table's sort and page state. Its pager is two large buttons, "ก่อนหน้า" and "ถัดไป", around "หน้า x / y" and the row range. `RecordTable` builds the rows from the columns (first column, `status`/`stage` at the top right); pass `renderPhoneRow` for a tighter row.

### 4.6 Dashboard
Reference: `features/dashboard/DashboardPage.tsx`. Work comes first.

1. **Greeting** as a `SectionHeading as="h1"` with the date (`<Topbar hideTitle />`).
2. **Hero block:** the amount of waiting work on `--hero-bg`, with one white shortcut per urgent kind (`TodoHero`).
3. **Two columns** from 1150px (3 : 2): work on the left (to-do, run sheets, production line), risks and small stat cards (`StatCard size="sm"`) on the right. Narrower, the left column comes first.
4. **Pipeline** across the bottom; the busiest step is coral.
5. Lists are one panel with row dividers (`ListPanel`); a section's action is a `HeadingLink`.

### 4.7 Dialogs and forms
Reference: `features/procurement/AddSupplierModal.tsx` and `AddSupplierRouteModal.tsx`.

1. **Shell:** `Modal` — a centered header (ringed icon circle, title, one line of description, close at the top right), a scrolling body, and a footer with centered buttons that stays visible. On phones it fills the screen, the footer buttons share the width and the icon is left out (also on screens 704px high or less). `centered` is only for confirm and result boxes.
2. **Groups:** split a form into `FormSection`s (coral bar, title, two columns).
3. **Footer:** `FormStatus` (asterisk hint and error count) on its own lines, then `soft` Cancel and primary Save.
4. **Errors:** under the field, cleared as the user types; a failed save calls `focusFirstInvalid()`.
5. **Unsaved input:** close, backdrop, Esc and Cancel all go through `guardDiscard(dirty, close)`.

**Dialog look ("Porcelain Halo")**

| Box | Build with | Icon circle | Buttons |
|---|---|---|---|
| Confirm | `ConfirmDialog tone="danger"` | `danger-bg` | `soft` + `danger` |
| Save, or another step that can't be undone | `confirm({ tone: 'info' })` | `info-bg` | `soft` + `info` |
| Warning | `ConfirmDialog tone="warning"` | `warning-bg` | `soft` + `warning` |
| Success | `Modal centered tone="success"` | solid `success` | one `success` |
| Information | `Modal centered tone="info"` | `info-bg` | `soft` + `info` |
| Form | `Modal` | solid `primary` | `soft` + `primary` |

- Don't ask before an ordinary save that can be edited later: save and show `toast.success`.
- A `centered` box has equal-width buttons and an optional `detail` strip (record number, amount, file); the strip is `warning-bg` on a warning.
- **Motion:** the box springs in (0.75s) and shrinks away (0.675s) while the blurred backdrop fades (0.525s). Content moves with the box. Three rings ripple from the icon for as long as the box is open (`.halo`).
- Reduced motion: no ripple, and the box appears and leaves at once.

Forms not yet migrated already use the new shell; they get sections, status and the discard question when they are redesigned.

### 4.8 Data-entry documents
Reference: `features/logistics/RecordReceiptPage.tsx` and `components/ReceiptStopCard.tsx`. For a page where staff fill in many lines of one document.

1. **Heading:** `SectionHeading as="h1"` with the document number and context (`<PageHeading hideTitle … />` for the breadcrumb).
2. **One card per group** (for example a pickup point): number, name, one line of detail, status pill, then the lines, a dashed "add line" button, notes, and the group's own save in a `bg-fill` footer.
3. **Checked groups collapse** to a one-line summary with an edit button. Editing a saved group marks it unsaved.
4. **Lines:** `entry-lines` / `entry-row` (and the `entry-*` areas) in `index.css`; the layout follows the list's width, so it stacks on phones without horizontal scrolling. Numbers are right-aligned.
5. **Summary bar:** `SummaryBar` stuck to the bottom: progress, totals and the one final action. Until everything is checked the action looks disabled; pressing it says what is missing.
6. **Errors:** under each field and once in the card's footer; a failed save focuses the first invalid field.

### 4.9 Grids
- **Gap:** `gap-4` between cards (rows and columns).
- **Summary row:** `grid-cols-1 sm:grid-cols-2 xl:grid-cols-4`.
- **Wide + narrow** (chart + donut, table + form): `xl:grid-cols-[1147fr_572fr]`.
- **Balanced** (lists): `lg:grid-cols-[818fr_901fr]`, or `grid-cols-2`.
- Card roots are `min-w-0` so grid columns can shrink. Truncate long single-line text with `truncate` instead of letting it wrap and break the layout.

---

## 5. Components (`src/components/ui`)

Import from the barrel: `import { Button, Card, TextField } from '@/components/ui'`.

| Component | Use |
|---|---|
| `SectionHeading` | Heading of every card and data section: coral bar, title, subtitle, action (§4.3) |
| `Card`, `CardHeader`, `CardLink` | Section: heading above a white panel (`inset` keeps it inside), "See All" link |
| `DataTable` | **The shared implementation of every list/data table below — always use it for a new table, never hand-roll `<table>` markup for one.** Generic over the row type; takes `columns` (each with `render`, and `sortValue` unless `sortable: false`), `rows`, `rowKey`. Client mode (default): give `pageSize` for pagination and/or nothing for sort — the table manages its own state. Server mode: pass `sort`+`onSortChange` and a `pagination` object together — the table then expects `rows` to already be the current page, pre-sorted. `selected`+`onSelectedChange`+`bulkActions` turn on the checkbox column (Data table variant); `renderActions` adds the trailing row-actions column (Simple list table variant). `emptyIcon`/`emptyTitle`/`emptyDescription` feed the built-in `EmptyState`. Small nested tables tied to fixed wizard/modal state (per-row `TextField`/`Select` inputs, conditional columns) are the one exception — those hand-write `<table className="data-table">` (see the **Tables** rule below). Reference migrations: `PropertyTable.tsx` (server mode + selection), `SuppliersTable.tsx` (controlled sort, row actions, phone list). |
| `EmptyState` | Placeholder graphic for `DataTable`'s built-in empty row (rarely used standalone). Always renders the same `IconNoData` illustration (folded document + text lines + magnifying glass + X badge, flat, built from `--color-primary` at varying opacity — no new hex colors, no per-table icon swap). Only `title`/`description` vary by subject (e.g. "No suppliers found" / "Add a supplier to get started."). |
| `Button` | `variant`: primary · success · warning · info · accent · dark · soft · outline · ghost · danger · cta (see CTA button below). `size`: sm · md · lg. `iconOnly`, `round`, `loading`, `outlined` (white field, intent-colored text, 1px border of the intent color at 30%; `soft` uses the neutral `line-strong` border). Radius 14px; pass `round` for a pill or circle. Flat fills; see Button effects below. |
| `IconButton` | 40px (44px below `xl`) circle in the top bar, with an optional `count` badge |
| `TextField` | Textbox with `label`, `required`, `error`, `hint`, `prefix`, `suffix` |
| `TextArea`, `Select` | Same look and API as `TextField` (Select is a styled native `<select>`) |
| `Autocomplete` | Combobox with keyboard navigation. Data comes from outside: `inputValue` + `options` + `loading` from a React Query hook fed with a debounced value. |
| `Checkbox` | Custom 20px box with `indeterminate` support, `field-accent` when checked |
| `Switch` | On/off toggle; the track is `accent` when on |
| `ChipGroup` | Single-choice chips |
| `SegmentedControl` | `variant="ink"` (an ink pill slides to the active item and the `count` badge under it turns coral; still under reduced motion) for list filters; `dark` (white active) for tabs; `light` (tinted) for a choice inside a form |
| `SummaryBar` | Bottom bar of a data-entry document: progress, totals, final action (§4.8) |
| `RecordTable` | List-page table with its phone list, one shared sort and page state (§4.5) |
| `SortBar` | Sort buttons above the phone list that replaces a table; use `sortRows` for the shared order |
| `Modal` | Portal dialog: `icon` + `tone`, `centered`, `detail`, `footer`, `size`. Handles Esc, backdrop click, scroll lock and focus in/out (§4.7). |
| `FormSection`, `FormStatus`, `guardDiscard`, `focusFirstInvalid` | Form groups, footer status and the shared close / error behaviour (§4.7) |
| `ConfirmDialog` | Centered confirm box. **Every destructive action goes through it.** |
| `confirm()` | Imperative version: `if (await confirm({ title, tone: 'danger' })) …` (rendered by `ConfirmHost`) |
| `toast.success/error/info()` | Dark toast at the bottom-right (rendered by `Toaster`) |
| `Dropdown`, `DropdownItem` | Popover menu. Only **one open at a time**, tracked by `useUiStore`. Closes on outside click and Esc. |
| `Pagination` | `‹ 1 … 4 5 6 … 12 ›` |
| `StatusPill` | Pill-shaped status label (`text-sm font-semibold`). Tones: primary · success · warning · info · danger · accent use the soft fill (`X-bg`; primary and accent: `X-soft`) with `X-fg` text (accent: `accent-dark`) and no colored border; neutral is white with `field-edge` border; gray is `fill-strong`. |
| `DeltaBadge`, `CountBadge` | ▲20% / ▼10% change badge; red (`grad-danger`) count bubble |
| `Avatar`, `Spinner`, `Skeleton` | Small helpers |
| `InitialsAvatar`, `AvatarGroup` | Avatar that falls back to gradient initials; overlapping group with a "+N" counter |
| `Tabs` | Tab list + panel. `variant="pill"` (gray track, white thumb) or `"line"` (primary underline). Arrow keys move between tabs |
| `Accordion` | Disclosure rows split by hairlines; `type` single · multiple |
| `Alert` | Inline callout: tint `X-bg`, border `X/40`, icon `text-X-fg`. Tones: primary · success · warning · info · danger · neutral; optional `action` |
| `RadioGroup` | Single choice with a `field-accent` dot; `variant="card"` turns each option into a bordered tile with a description |
| `Toggle`, `ToggleGroup` | Pressed state is `primary-soft` / `primary-fg`; `outline`, `single`. For a required single choice use `SegmentedControl` |
| `Progress`, `Slider` | Progress fills with the tone's `grad-*`; slider track fills with `primary` |
| `Tooltip` | CSS-only ink label on hover/focus, `side` top · bottom · left · right |
| `Popover` | Self-contained `glass-blur` panel (not tied to `useUiStore`), closes on outside click / Esc |
| `Sheet` | Panel in a portal (`side` left · right · bottom) with backdrop, Esc and scroll lock; `tone="nav"` is the dark navigation surface |
| `InputOTP` | Digit boxes with auto-advance, backspace, arrow keys and paste; `separatorAfter`, `invalid` |
| `Breadcrumb`, `Separator`, `Kbd` | Path trail (last item = current page); hairline divider; keyboard key hint |

### Form controls (`.control`)
One look for every box that takes input: text fields, `Select`, `Autocomplete`, `DatePicker`, `FilterSelect`, search boxes and `InputOTP`. Build new ones with `controlClass()`.

| State | Look |
|---|---|
| Rest | `field-tint` fill, no visible border, `rounded-control` |
| Hover | `field-edge-hover` border |
| Focus or open | White, 1px `field-focus-edge` border, a soft shadow, and one ring that spreads and fades (1.1s) |
| Invalid | `danger-bg` fill, `field-invalid-edge` border; focused: white with a `danger` border and ring |
| Disabled | `fill-strong` fill, dashed `field-off-edge` border |

- Give an icon `control-icon` so it follows the state; when it sits beside the input, the parent is `control-wrap`.
- Red means an error only. Don't use it for focus or selection.
- `Checkbox`, `RadioGroup`, `ChipGroup` and `SegmentedControl variant="light"` use `field-accent` when selected. `Switch` stays `accent` green; the `ink` list filters are unchanged.
- Reduced motion keeps the colors without the ring.

### Button effects (`.btn-fx`)
Shared by `Button` (every variant but `cta`) and `IconButton`.

- **Fills:** flat, one shade deeper on hover. `dark` is near black (`btn-dark` / `btn-dark-hover`), `soft` a gray fill (`bg`), `outline` white with a `line-strong` border. `warning` has white text (about 2.3:1, below 4.5:1; chosen for the look).
- **Hover:** lifts 3px with `shadow-btn-hover` (`ghost` lifts without a shadow), the icon rises 1px and grows slightly, and a soft light glides across in the text color.
- **Click:** presses down, then a two-layer ring spreads out and fades (1.1s). Coral for primary, soft, outline, ghost and `IconButton`; the other variants use their own color (`--btn-ring`).
- Disabled buttons don't react. Reduced motion keeps only the color change.

### CTA button (`<Button variant="cta">`)
The one prominent action of a screen, such as signing in. Ordinary actions keep the other variants.

- **Look:** ink button with `rounded-control` corners (14px, like other buttons), label on the left, a rounded icon box on the right (`icon`, a straight arrow by default; never tilted or rotated). The box radius is `rounded-control` less 5px, so its corner runs parallel to the button's. Hover lifts the button with `shadow-pop` while the box color grows over the whole button.
- **`tone`:** `theme` (default) · `accent` · `warning` · `danger` · `info`. `accent` with its white text is about 3.9:1, below 4.5:1 for text this size.
- **Props:** `size` sm (36px, 12px text) or md (46px); `wide`; `href` renders a link; `loading`; `disabled`. The default `type` is `button`.
- **Loading:** keeps the label and colors, adds a light sweep, three dots and a beating circle. With reduced motion only the dots blink.
- `outlined`, `iconOnly`, `round` and `tooltip` don't apply.

### Component rules
- **Buttons:** one `primary` button per area. The secondary action is `outline`; in a dialog, Cancel is `soft`. Destructive actions are `danger` and go through the confirm box. Icon-only buttons need an `aria-label`.
- **Forms:** two-column grid (`sm:grid-cols-2`), full-width fields use `sm:col-span-2`. Actions sit right-aligned in the footer: outline Reset/Cancel, then primary Save (§4.7).
- **Validation:** show errors under the field (`error` prop) and clear them as the user types.
- **Status pills:**

  | Status | Tone |
  |---|---|
  | Available | `success` |
  | Pending | `warning` |
  | Sold / info | `info` |
  | Rejected | `danger` |

- **Summary cards** (`features/dashboard/components/StatCard`): white cards; the variant (`theme`, `accent`, `primary`, `warning`, `plain`) colors only the icon chip.
- **Tables:** use the shared `DataTable` (§5) for any list/data table. It draws one panel (`rounded-panel border border-glass-edge bg-surface`) with a header row and rows divided by `border-b border-line`, no divider after the last row. Cell padding is `px-5 py-3.5`, hovered rows use `bg-hover`, selected rows `bg-primary-soft`, numeric columns `tabular-nums`. Small data-entry tables tied to wizard or modal state may hand-write `<table className="data-table">` inside an `overflow-x-auto` box; the class (in `index.css`) gives the same look. A document of entry lines follows §4.8 instead. Do not add borders, rounding or padding classes to its cells. The pagination footer is the last row of the same panel (white, `border-t border-line`), also under the phone list. Two variants, which differ only in bulk-select:
  - **Data table** — full CRUD list with search, filter, sort, select and bulk actions. The first column is a `Checkbox` in a `w-11` header cell (header checkbox selects/clears the current page, with `indeterminate` when partially selected); selected rows get `bg-primary-soft` instead of the hover tint; the checkbox `<td>` uses `pr-1.5 pl-3.5` padding instead of `px-3.5`. A row's leading identity column commonly pairs a `size-8 rounded-full bg-primary-soft text-sm font-semibold text-primary-fg` circular initial/icon with the name (see `PropertyTable.tsx`'s Property column); a plain numbering column zero-pads with `.padStart(2, '0')`. When `selected.size > 0`, a `primary-soft` bar (`rounded-control bg-primary-soft px-4 py-2.5`) appears above the table with a count and Clear/Delete-selected buttons. Reference: `features/properties/components/PropertyTable.tsx` (also embedded on the Dashboard).
  - **Simple list table** — read-only rows for lists that don't need bulk operations or reordering (e.g. `features/procurement/PlansListPage.tsx`, `PurchaseOrdersPage.tsx`, `logistics/VehiclesListPage.tsx`, `RunSheetsListPage.tsx`, `procurement/SuppliersListPage.tsx`, `SupplierDetailPage.tsx`, `PlanDetailPage.tsx`). Same styling and the same sortable-header pattern as Data table (see **Sorting** below) — the only difference from Data table is no `Checkbox` column and no bulk-select action bar. The last column holds per-row actions instead of row selection.
  - **Row actions (mandatory):** every per-row action — whether the row has one or several — renders as an icon-only, outlined `Button` (`size="sm" iconOnly outlined`), right-aligned in a `flex justify-end gap-1.5` container, one icon per action, each with `aria-label` + `title` describing it. `outlined` is required: row actions are never solid fills, so a table full of rows stays calm. It draws the variant's color as a 1px border + colored icon on white, tinted on hover. Each action gets its own color by semantic meaning (pick the `variant`; never `variant="outline"`): neutral/read actions (View → `IconEye`, Manage → e.g. `IconUsers`) use `variant="soft"`, which renders as a neutral gray outline; the forward/positive step in a workflow (Send → `IconArrowUpRight`, Activate → `IconPower`) uses `variant="accent"`; a confirming step (Mark confirmed → `IconCheck`) uses `variant="primary"`; destructive/reversing actions (Cancel, Deactivate/Delete → `IconTrash`) use `variant="danger"`. A toggle action also swaps its icon with its state (e.g. Activate/Deactivate shows `IconPower` when activating, `IconTrash` when deactivating). Never use a labeled text `Button` for a table row action. A redesigned page follows §4.5 instead for activate/deactivate and view. Reference: the row actions in `PurchaseOrdersPage.tsx`, `PlansListPage.tsx`, `VehiclesListPage.tsx`, `RunSheetsListPage.tsx`, `SuppliersListPage.tsx`, `SupplierDetailPage.tsx`, `PlanDetailPage.tsx`, `LinesPage.tsx`, `ProductionOrdersPage.tsx`, `FinishedGoodsPage.tsx`.
  - **Sorting (mandatory on every table, both variants — every data column must be sortable, not just some):** the `<th>` has no visible border/background — the whole header cell is a `<button type="button">` wrapping the label and a 16×16 `IconSort dir={dir} className="size-4"`. `IconSort` draws two chevrons (up + down) and fades the *inactive* direction to `opacity: 0.2` via its `dir` prop — never swap in a different icon per direction. Header text/icon color: `text-muted` when the column isn't the active sort, `text-ink` when it is; both use `inline-flex items-center gap-1.5 text-base`. The `<th>` itself sets `aria-sort` to `"ascending" | "descending" | "none"` from the same state. Clicking cycles a single shared `{ key, dir }` state: a new column → `asc`; the already-active column toggles `asc ↔ desc`; only one column is ever sorted at a time. A trailing actions-only column has a header `<th>` with no button/label. Reference: `features/properties/components/PropertyTable.tsx` (`toggleSort`) and `features/procurement/PlansListPage.tsx`/`PurchaseOrdersPage.tsx` — all four implement the identical pattern, copy it exactly rather than inventing a new one.
  - **Pagination (mandatory whenever a list can exceed one page):** always the shared `Pagination` component (`‹ 1 … 4 5 6 … 12 ›`, `src/components/ui/Pagination.tsx`) — never hand-build page-number buttons. It renders in a `<footer className="mt-5 flex flex-wrap items-center justify-between gap-4 text-control text-muted">` below the table: a left-aligned `"Showing {start+1}–{end} of {total}"` summary (plus an optional `"Rows per page"` native `<select>` when page size is user-adjustable, styled `h-9 rounded-lg border border-line bg-surface px-2 text-ink`) paired with `<Pagination page={Math.min(page, pageCount)} pageCount={pageCount} onChange={setPage} />` on the right. `pageCount = Math.max(1, Math.ceil(total / size))`; always clamp `page` into range when computing rows so a filter change that shrinks the list can't strand the view on an empty page. A short list that can never exceed one page may omit pagination entirely, but if it's shown, this exact footer layout and the shared component are required — no custom prev/next controls. Reference: `PropertyTable.tsx` (server-paginated, with page-size selector) and `PlansListPage.tsx` (client-side slicing, fixed page size).
- **Charts:** inactive bars use `bar-stripes`, and the highlighted bar is solid `theme` with a `glass-blur` tooltip. The donut uses SVG `stroke-dasharray` with small gaps.
- **Top bar:** sticky solid band (`topbar-bg`, white); breadcrumb on the left, circle `IconButton`s with red `CountBadge`s on the right. A page's create button sits in its heading (§4.3). The profile menu appears **once**: at the bottom of the sidebar, or in the top bar when the bottom bar is shown.

---

## 6. Icons
- Add icons to `src/components/icons/index.tsx`. They are 24×24, `stroke="currentColor"`, with round caps.
- **Size:** set it with Tailwind (`className="size-5"`).
- **Color:** comes from `text-*` on the icon or its parent.
- **Typical sizes:** `size-6` in nav and the top bar, `size-5` in buttons and menus, `size-4` in small buttons.

---

## 7. Interaction and accessibility
- **Hover:** a light tint (`primary-soft`, `hover`) or a darker fill for solid buttons. Transitions are about 150ms.
- **Hover and focus borders:** neutral buttons and cards use `field-edge-active`, never `primary`; `primary` borders mark selection. Form controls use the `field-*` tokens (§5).
- **Focus:** a 1px line, never a ring that stays. Form boxes follow Form controls (§5); everything else uses the global `:focus-visible` outline (1px, inset). `Switch` and `ChipGroup` use a 2px `field-edge-hover` shadow, the `Slider` thumb a 2px `field-edge-active` one.
- **Popups:** menus and dialogs set `aria-expanded`, `aria-haspopup`, `role="dialog"` and `aria-modal`. Put dynamic counts in labels, for example "Notifications, 3 unread".
- **Loading:** use `Skeleton` for first load. Keep the previous data while refetching (`placeholderData`) and fade it slightly.
- **Table loading:** pass `loading` and `fetching` to `DataTable` or `RecordTable`. `loading` shows five shimmer rows in the column positions (`.table-shimmer`, 1.8s). `fetching` covers the cells of the current rows with the same bars, so rows keep their size; row actions are hidden meanwhile. No spinner in tables.

---

## 8. Do and don't

**Do**
- Reuse `src/components/ui` and the tokens. Extend a shared component instead of copying its markup.
- Put feature-specific components in `src/features/<feature>/components`.
- Test at 1920, 1280, 1024, 768 and 390px wide.

**Don't**
- Don't add gradients or patterns outside the navigation, hero blocks and login page (§4.4, §4.6).
- Don't use coral for buttons or for text on light surfaces, and don't use green or red for decoration.
- Don't use sharp corners, heavy borders, or dark surfaces outside the navigation, toasts and tooltips.
- Don't add a second sticky/fixed header: the `Topbar` is the one sticky top bar; `PageHeading` scrolls with the content (on a section's landing pages it shows only the subtitle).
- Don't duplicate a control in two places (for example, the profile menu in both the top bar and the sidebar).
- Don't add a UI component library or an icon font.
