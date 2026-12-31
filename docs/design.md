# Design: TrustBridge app pages

The locked system for every app screen. It is studied from the landing page and
no page may introduce a second look. Hallmark themes, macrostructures, per-page
rotation and `tokens.css` do not apply here: this file overrides them.

Sources studied: `src/app/globals.css`, `src/components/landing/*` (Hero,
Clarity, StatCard, LensCard), `src/components/layout/AppHeader.*`, and
`screenshots/home-{hero,clarity,records}-{1440x900,375x667}.png`.
Hallmark's "study" here means reading the built page, not inventing a direction.

## Consistency contract (anti-drift)

- **One theme only.** Do not run Hallmark's `theme.mjs deal` / Step 3 theme
  picking. No per-page palettes, faces, radii or motion characters.
- **No macrostructure rotation.** App screens use `shape: app screen`; there is
  no hero, fold, section deck or shape draw. Hallmark gate 8/32 variety is
  inverted: pages share the system and differ only in content.
- **No `.hallmark/log.json` diversification.** A log entry may exist for
  bookkeeping, but it never selects the next page's look.
- **No `tokens.css` / `base.css` takeover.** `src/app/globals.css` is the source
  of truth. Never import a scaffold stylesheet that re-declares `:root`,
  `--color-*`, `--text-*`, `--space-*` or the nine Tailwind names.
- **Hallmark gates that yield to this file** because the landing language is
  intentional: 54 (eyebrow), 67 (uppercase tracked labels), 63 (middle-dot
  meta), 42 (named chrome), 29 (scene glow), 1 (Geist display), 22/7b (neutral
  and `#fff` paper). App scope already skips the marketing gates.
- **What still binds:** contrast, focus visibility, 44px targets, real data
  only, no invented metrics, no fake success states, reduced motion, keyboard.

## App page background

Every app page is plain white, like the landing sections. The colour comes from
the content: the serif word in a title, one mint `CutCard`, the arrow disc on
the main action, and status badges. Do not add a gradient, a blob or a tinted
page. `AppHeader` renders a `page-ground` marker on app pages only, and
`globals.css` uses it to turn the body white; the landing page never has it.

## Colour tokens with roles

Landing tokens live in `src/app/globals.css` `:root`. App screens may use the
`@theme` aliases shown in the right column, but their values must stay in sync.

| Token | Value | Role | App alias |
| --- | --- | --- | --- |
| `--night` | `#020a16` | dark ground, overlay scrim | — |
| `--white` | `#ffffff` | panels, inverse text, landing paper | `--color-surface` |
| `--color-field` | `#808080` | field and outline-button borders, 3.9:1 on white | itself |
| `--ink` | `#161616` | strongest text on white, text on white pill | `--color-ink-900` |
| `--graphite` | `#3b3b3b` | body text, headings on light, dark pill fill | `--color-ink-700` |
| `--muted` | `#898989` | landing only: step index on dark glass | — |
| `--color-ink-500` | `#6b6b6b` | quiet labels and helper text on light app screens (`#898989` is only 3.5:1 on white) | itself |
| `--sky` | `#63c6ae` | arrow discs; landing also uses it for its serif word and metric values | `--color-mint` |
| `--blue` | `#3fd6a6` | brand bright: ring/card gradient start | `--color-brand-500` |
| `--blue-deep` | `#0c9a8c` | brand deep: ring gradient end, dark green text | `--color-brand-600` |
| `--blue-pale` | `#b3ecd9` | brand pale: emphasis card gradient end | `--color-brand-100` |
| `--card-top` | `#f6f6f6` | light card gradient start | `--color-surface-card` is the mint-leaning app version, `#edf3f1` |
| `--card-bottom` | `#eaeaea` | light card gradient end | — |
| `--rule` | `#888888` | hairline on glass/dark | `--color-line` |
| `--glass` | `rgba(102,102,102,.30)` | glass card / nav pill | — |
| `--glass-button` | `rgba(255,255,255,.15)` | glass controls, ring track | — |
| `--shade` | `rgba(0,0,0,.15)` | scene scrim | — |
| `--glow-core` / `--glow-edge` | warm rgba | hero scene glow only | — |

Semantic state tokens already exist for app screens: `--color-success-50/-600/-700`,
`--color-warning-50/-600/-700`, `--color-danger-50/-600/-700`,
`--color-dispute-50/-600`. `--color-accent-orange` is misnamed and resolves to
`#0c9a8c`; do not add an orange.

Rules: the green family is the only brand accent. On light surfaces mint is
never used for small text or links: links are `--ink` with an underline. The one
green text allowed is a single large serif word in a title (`--color-brand-700`). Semantic colours appear only
for state, never decoration. Neutrals stay neutral. No purple-blue gradients, no
new hues, no pure black (`#000`) and no gradients beyond the established card and
ring ramps.

## Type roles

Two families only:

- **Geist** (`--font-sans`), weights 400 and 500: display, body, labels,
  controls.
- **Instrument Serif italic** (`--font-serif`), weight 400: one accent word in a
  heading and the large numerals/figures. Never body copy.

Sizes are design pixels multiplied by `--u` (see scale). Values at 1440x900
where `--u` = 1.

| Role | Size / leading | Weight | Tracking | Notes |
| --- | --- | --- | --- | --- |
| Hero / section display | `92u` / `1` | 400 | `-0.04em` | Hero and Clarity headings |
| Serif accent inside head | `112u` / `0` | 400 italic | `-0.02em` | One word, e.g. "Payments", "& Proof" |
| Statement | `56u` / `1.05` | 400 | `-0.04em` | Records section |
| Stat value / ring number | `75u` / `1` | 400 italic | `-0.02em` | Cardinal numerals |
| Body | `15.3u` / `18.4u` | 400 | `-0.03em` | Paragraph copy |
| Card title / stat text | `19.2u` / `1.15`–`23u` | 500 / 400 | `-0.03em` | Titles 500, body 400 |
| List item | `16.8u` / `0.953` | 500 | `-0.03em` | LensCard step |
| Metric / footer value | `13.8u` | 500 | `-0.03em` | Values use `--sky` |
| Label / meta | `11u` / `1.25`–`1.3` | 500 | `+0.08em`–`+0.10em` | Uppercase; the landing voice |
| Small label | `10.7u` | 500 | `+0.10em` | Uppercase, ring label/tag |
| Index | `13.4u` | 400 | `-0.03em` | Muted |
| Brand / wordmark | `29u` / `26u` | 500 | `-0.05em` | Header |
| Discover link | `17.2u` | 400 | `-0.04em` | Hero bottom link |

At <=1023px the display steps to `48u` (`58.5u` serif); at <=480px to `34u`
(`41u` serif). Never add a third family, never set body in the serif, never mix
weights inside one heading. Uppercase tracked labels are a deliberate part of
the landing page; leave them there. App pages use sentence-case labels at 14px
and never put a small label or badge above a page title.

## The `--u` scale and spacing

```
--u: min(100vw / 1440, 100svh / 800);          /* desktop */
@media (max-width: 1023px)
  --u: min(100vw / 415, 100svh / 760);        /* mobile  */
```

`--u` is one design pixel. Every size is `calc(N * var(--u))`: at 1440x900,
`--u` = 1 (1 design px = 1 CSS px); at 375x667, `--u` ≈ 0.8776. This keeps the
page proportional to the viewport. On app screens reading text is 14px or larger
and badges are 12px, in fixed sizes, because `--u` shrinks on short windows. Do not introduce raw `px`, `vw` or `vh` in
components except `100svh` for full-height sections.

- `--edge`: `28u` desktop, `20u` at <=1023px (page gutter).
- `--column`: `331u` (the right-hand text/action column).
- Approved spacing stops (design px): `4, 6, 8, 12, 20, 28, 40, 60, 80, 120`.
  Dense app UI may use `16` and `24` as half-steps. Keep rhythm multiples of 4.
- Section padding: `120u` top, `20u`+ gutters; hero fills `100svh`; cards pad
  `28u`; glass card pads `20u`.

## Radii

- `--radius-pill: 100px` for nav pills, buttons, tags and single-line fields.
- `--radius-lens: calc(28 * var(--u))` for cards, overlays and textareas.
- Circles: `border-radius: 50%` for arrow discs, icon buttons and the ring.
- Concentric only: `inner = outer - padding`, minimum 2px. Do not add a set of
  8/12/16px rounded-corner cards; the cut-corner is the card's shape, not a
  radius.

## Controls: buttons and pills

- **Primary on dark:** white label pill (`--white` fill, `--ink` text) plus a
  separate circular arrow disc, both `47u` tall on the hero and `39u` on the
  header/CTA. Label padding `0 16u–18u`; arrow disc the height of the control.
- **Primary on light:** charcoal `--graphite` label pill with white text plus a
  `--sky` circular arrow disc; or white pill plus ink text over imagery.
- **Quiet / outline:** transparent pill with `1px solid currentColor`,
  `30u` (small) to `40u` (overlay). No fill.
- **Text action:** body size, opacity `.9`, hover `.6`; active nav uses a
  `1px` underline at `0.4em` offset.
- **Icon button:** `28u` glass circle or `40u` outline circle; hover scales to
  `1.03`; icon buttons scale to `1.08`.
- **Hover is one signal:** whole-control `scale(1.03)` or an opacity step. The
  fill colour does not change. No lift, no shadow, no image zoom.
- **One main action per page**, built with `actionStyles` + `ActionLabel`.
  Secondaries are outline or text.
- **Focus (app requirement):** `outline: 2px solid var(--color-brand-600)`, offset 2px,
  appearing instantly. The landing omits it; app pages must not.
- **Targets:** app controls `32u–40u` tall with a 44px minimum hit area (expand
  with a pseudo-element); mobile full-width when alone in a row.

## Cards

**Cut-corner stat card.** An SVG background `448 x 403` with a `28u` rounded
top-left, a diagonal cut at the top-right and bottom-left, and a rounded
bottom-right. Light variant: gradient `--card-top` to `--card-bottom`, graphite
text. Emphasis variant: gradient `--blue` to `--blue-pale`, white text. Padding
`28u`; serif italic `75u` number top-left; title `19.2u/500`; body `19.2u/23u`;
uppercase `11u` labels; link `15.3u/500` with the up-right arrow; `01` index
bottom-right at `.55` opacity. No border, no shadow, no card inside.

**Glass card.** `335u` wide, `20u` padding, `--radius-lens`, background
`--glass` with `backdrop-filter: blur(20px)`, white text. Houses a header
(title, `1px` rule, step row), the progress ring, a `<dl>` of metrics, and a
footer meta line plus a glass tag. Use only over the scene/dark imagery, never
on white.

**Progress ring.** `175.694u` square; track circle filled `--glass-button`;
progress stroke `5.12u`, gradient `--blue` to `--blue-deep`, rotated `-90deg`;
circumference `2πr` (`r = 85.29`) ≈ `535.9`; `stroke-dasharray` = length ×
progress/100; transition `stroke-dasharray 320ms ease`. Center overlay: serif
`75u` number over uppercase `10.7u` label.

**App cards.** Derive from the system: either a cut-corner light card or a flat
`--white` surface with a `1px` hairline. No glass on white, no cards in cards, no
rounded generic cards with drop shadows.

## Borders, surfaces and elevation

- Hairlines are always `1px`: `--rule` on glass/dark, `rgba(22,22,22,.12)` or
  `rgba(22,22,22,.08)` on white. Never increase border width on state.
- Surfaces step `--white` → `--card-top`/`#f6f6f6` → `--card-bottom`/`#eaeaea`.
  Depth comes from surface step plus glass/blur, not shadows.
- No drop shadows on cards. No coloured side stripes, no thick borders, no
  outer table borders, no card-in-card.
- Dark surfaces are `--night`; any text on them swaps to `--white` in the same
  rule.

## Motion

- One ease: `cubic-bezier(0.22, 1, 0.36, 1)`. Durations: `200ms` hover/scale,
  `300ms` colour/theme, `320ms` ring/data, `700–900ms` scene/reveal.
- App screens use `120ms` micro, `200ms` short, `320ms` long. Motion is state,
  never decoration; no load reveal on working screens.
- Animate only `transform` and `opacity` (plus stroke length for the ring). Never
  `transition: all`, never `width`, `height`, `top` or `left`.
- Hover: one signal per element, on the container, not the image.
- `prefers-reduced-motion: reduce`: all spatial motion collapses to a 150ms
  opacity change or ends instantly; content is visible without scripting.
- No parallax, cursor followers, looping decoration, bounce or overshoot on UI.

## What to avoid

- Do not introduce a new palette, gradient, font, radius, shadow or icon style.
- Do not run Hallmark theme picking, macrostructure draws, log-driven variation
  or a scaffold `tokens.css`; `globals.css` stays the source of truth.
- Do not replace the italic serif accent with a sans, and do not delete the
  landing page's uppercase tracked labels. Do not bring those labels to app
  pages.
- No purple-blue gradients, neon, glow blobs, glass on white, card-in-card,
  emoji icons, invented metrics, fake success, or two filled buttons together.
- Do not put a marketing hero, centred headline stack or photo-led fold on an
  app screen.

## How these map to app screens

**Shell.** Keep `AppHeader` (sticky on app routes, white). `PageContainer` is the one page
frame; its `--edge` gutter lines content up with the wordmark. Work pages open
with `PageHeader`: an optional back link, one title, the status under it, one or two plain sentences, and at most one main action. Prose
caps at ~65ch; tables and data grids may run full width.

**Page jobs.** Lay each page out around what the person came to do, not as equal
boxes. The dashboard follows the landing sections: white ground, `--edge`
gutters, a 64px title with the name in the serif, one mint `CutCard` for the
first task, and one large serif money figure. Everything else is open hairline
rows, never boxes. It leads with "Needs your action", which lists only what
`getAvailableEvents` already allows. Active orders show their milestones as
segments plus words ("1 of 2 approved") and a labelled due date; finished work is
summed up, not listed. There is only ever one mint card on a page.

The directory uses open comparison rows with one large serif count each and no
mint card, so no seller looks favoured. The profile's mint card is the quote
request, and its track record leads with one on-time figure, shown only when the
sample is big enough for a rate. The track record is one timeline, and the order form keeps
its milestone total in view. Sign-in pages put the form first and the demo on the
mint card.

Order and dispute pages use `<Card tone="open">` (a hairline, no box) for what
you read and the outlined `Card` only for the side column, where you act. The
order total is the one large serif figure. Results of an action scroll into view.

**Tab titles.** Every route sets its own title; nested layouts repeat the
`%s · TrustBridge` template.

**Dead ends.** `NoticePage` explains why a page has nothing to do (404, private,
wrong role) and always offers a way on.

**Forms.** Label above the field at 14px/500, sentence case, `--ink`. Inputs 44px
tall, `1px solid var(--color-field)`, `--white` fill, radius `--radius-pill` for
single-line and `--radius-lens` for textareas. The border must stay clearly
visible (3:1 or better); it darkens on hover and its width never changes. Helper
text sits under the field with the error below it, both linked to the input, with a
`--color-danger-600` border, `danger-700` text and `aria-invalid`. Success only
from a real response. Submit is the main action; disabled only while a request is
in flight. Required fields say so in words.

**Tables.** Full width, horizontal `1px` hairlines only, no outer border and no
card. Header cells 14px/500, sentence case, muted; body
`15.3u`; numeric cells `13.8u/500` tabular. Row height `56u–64u`; the name
column is `500`; hover is one `#f6f6f6` row tint. No zebra stripes, no vertical
grid. On mobile restack each row as a labelled block or pin the name and action
columns.

**Lists.** Rows parted by a hairline. Primary line `15.3u–19.2u/500` graphite;
meta 14px muted; right-hand value 500 in `--ink`. The whole row is the hit target; the action sits at the row
end.

**Badges.** Pills `24u–30u` tall, text 11–12px/500, sentence case. Status only,
never above a title. Neutral: `#f6f6f6` with muted text. Semantic: `success-50/700`,
`warning-50/700`, `danger-50/700`, `dispute-50/600`, `brand-50` with `--ink`. Demo tags
keep the "FICTIONAL DEMO DATA" treatment. No status dots, no emoji.

**Modals.** Use a `<dialog>` with `showModal()`, focus trap, Escape, backdrop
click and a visible close. Backdrop `rgba(2,10,22,.6)`, no blur. Panel: `--white`, `--radius-lens`, `1px` hairline, `28u` padding,
max-width `448u`, no shadow. Title 24px/400; body 16px; actions are pills
aligned right, one primary. Prefer inline editing/disclosure first; destructive
actions confirm, reversible ones offer Undo.

**Empty states.** One `19.2u/500` line naming what is empty, one `15.3u` muted
line on why it matters, and one action pill. No illustration, no bare "No
results". Optionally place it in a cut-corner light card.

**Loading states.** Skeletons in the shape of what is coming (table rows, list
rows, cards) from `OpenRowsSkeleton` and `PageSkeleton`; no layout shift. A spinner
belongs only inside the submitting button, beside or replacing its label. No
full-page spinner; show loading after 150–300ms and keep it at least 300ms.

**Error states.** `ErrorPanel`, inline: `--color-danger-50` background, `1px
--color-danger-600` border, `--color-danger-700` text; one `15.3u/500` line on
what broke, one line on what to do, and one retry/primary pill. Never a toast
for an error the user can see in place; never a success state without a request.

**Responsive.** Two breakpoints: `1023px` and `480px`. Swap to the mobile `--u`
formula, stack all multi-column regions, drop sticky panes, collapse sidebars
and filters behind a disclosure or menu, and let tables restack. Keep controls
single-line and tap targets at least 44px.
