# OVERRIDES (read first; these win over everything else in this file)

1. PROJECT. Do not create a new Vite project. Build inside the existing TrustBridge repo (Next.js App Router, TypeScript). Landing components go in src/components/landing/ (each with a CSS Module); design tokens go in src/app/globals.css. Ignore "Stack and setup", the folder layout, and src/content/*. The only new dependency is gsap.
2. COPY. All "hush" text (brand, nav labels, headlines, paragraphs, card text, stats) is placeholder. Use TrustBridge's own text, given in each phase prompt. Never show hush strings.
3. PICTURES. Ignore scene.ts, hush.ts, the shaders, WebGL, bakePair, the "Assets" table, and the "Done when" item describing the lake. Day picture = public/images/landscape.jpg. Night picture = made once in the browser from the same photo on a 2D canvas (hook src/lib/useScenePictures.ts).
4. PRELOADER. The hand image, the spiral PATH and getPointAtLength are NOT used. The visitor wipes the fog with the pointer (mouse, touch, or pen): same fog canvas, but wiped wherever the pointer moves (round-capped strokes with destination-out). The counter shows how much of the glass is cleared (sampled from the canvas at low resolution). The preloader opens when about 60% is clear, or after a fallback timer if the visitor does not wipe (exact numbers come in the phase prompt). After that, the intro timeline (M2) runs as written, without the hand-drop step. The preloader layer must accept pointer events (touch-action: none). Reduced motion: no preloader, as written.
5. PAGE BACKGROUND. The body stays white because the site has other pages. Night is only the Scene's background, and the Scene exists only on the landing page ("/").
6. HEADER. Do not build a new nav. Restyle the existing AppHeader and keep its logic. On "/" it is position: fixed over the picture (z-index above the Scene); on every other route it is position: sticky with the light theme. The demo banner text must stay visible on every page (the reference has no banner).
7. PHASING. Early phases show everything: no [data-reveal] hiding rule and no animation. The hiding rule and the motion are added in later phases.

---
# lucid-hush — build prompt
<!--⁠​​​​‌​​​​​‌‌‌​‌‌‌​​‌‌​‌​​​‌‌​​​‌‌​‌​‌‌​​​‌‌‌‌‌​​⁠ uberdesigner prompt format v1 · lucid · v1.0.0 · style hush -->


## Goal
You're building a two-section website for a fictional sleep and recovery app called "hush". It opens on the night picture seen through misted glass: a finger wipes a spiral clear while a counter runs
to 100%, then the clear patch grows over the whole screen. The headline blurs in letter by letter, a glow turns the
picture from night to day, and a frosted card draws its score ring. As the visitor scrolls, the picture dissolves into
white, tile by tile, and a white section with three stat cards reveals in place. The two pictures are not photos: they
are one 3D scene rendered twice by a fragment shader (night, then day) while the preloader counts, so they match pixel
for pixel. All the motion is built in code (canvas, CSS masks and GSAP), not played from video. Match everything below
exactly: layout, type, colors, the pictures and motion. Keep the copy as given; the user swaps in their own content
afterwards.

## Stack and setup
- Vite + React 19 + TypeScript. Plain CSS: one global tokens file plus CSS Modules per component. No CSS framework.
- Libraries: `gsap` 3.15 (the timelines). Nothing else: no ScrollTrigger, no smooth-scroll library, no 3D library (the
  pictures use the browser's own WebGL 2).
- Create and run:
  ```bash
  npm create vite@latest lucid-hush -- --template react-ts --no-interactive
  cd lucid-hush
  npm install gsap
  npm run dev
  ```
- Folder layout:
  ```
  index.html                     fonts, title, empty favicon, preload for the hand image
  src/main.tsx                   sets the brand's tokens, renders <Page />
  src/styles/tokens.css          all design tokens as CSS variables
  src/styles/global.css          reset, base styles, [data-reveal] { opacity: 0 }
  src/content/types.ts           the shape of the content (given below)
  src/content/hush.ts            the brand, the copy, the tokens it changes, the scene's shaders (given below)
  src/content/index.ts           export { content as CONTENT } from "./hush"
  src/lib/scene.ts               renders the night and day pictures from the scene's shaders (given below)
  src/lib/loadImages.ts          image loading with byte progress, one promise per file
  src/components/Page.tsx        loading, the intro timeline, nav theme and section 2 reveal on scroll
  src/components/Scene.tsx       fixed background: night + day pictures, glow, shade, white tiles (+ .module.css)
  src/components/Preloader.tsx   fog canvas, hand, counter (+ .module.css)
  src/components/Nav.tsx         fixed navigation (+ .module.css)
  src/components/Hero.tsx        section 1 (+ .module.css)
  src/components/LensCard.tsx    the frosted score card (+ .module.css)
  src/components/Clarity.tsx     section 2 (+ .module.css)
  src/components/StatCard.tsx    one stat card (+ .module.css)
  src/components/Chars.tsx       splits text into one span per character
  src/components/Icons.tsx       the three arrow icons
  ```
- Delete the scaffold's leftovers that aren't in this layout (`App.tsx`, `App.css`, `index.css`, `src/assets/`, the
  sample icons in `public/`); keep its config files (README, lint, tsconfigs). Make sure `"strict": true` is set in
  the tsconfig that covers `src/`.
- Page title: "hush — Wake Lighter Than Yesterday"; meta description: "Bad nights rarely come from too little time in bed. They come from a body that never winds down. Hush shows what your evenings do to your nights."
- `index.html` gets `preconnect` links for `fonts.googleapis.com` and `fonts.gstatic.com` (crossorigin), the font
  stylesheet, `<link rel="icon" href="data:,">` (no favicon 404) and `<link rel="preload" as="fetch" crossorigin>`
  for the hand image. It's loaded with `fetch()`, so an `as="image"` preload wouldn't be reused.
- Keep `<StrictMode>` in `main.tsx`. Every effect cleans up after itself (ignore a stale load, revert GSAP with
  `gsap.context().revert()`, cancel animation frames, remove listeners, disconnect observers), because StrictMode runs
  effects twice in development. Don't return a function from the `gsap.context()` callback: GSAP calls it on revert.
- Show the pictures and the hand through object URLs (`URL.createObjectURL(blob)`), so nothing is decoded twice.
- Content: every string on the page and the tokens this brand changes come from `CONTENT` (`src/content`).
  `main.tsx` sets each entry of `CONTENT.vars` on `document.documentElement.style` before rendering.
- Colors, fonts, type sizes, tracking, the page edge, the column and radii live in `tokens.css`. Per-element positions
  and sizes are written as `calc(N * var(--u))` in that component's CSS Module, and the preloader's comp values as
  plain px in its module (they're scaled by the comp's transform). Motion numbers (durations, brush width, the spiral
  path, tile timings) live as named constants at the top of the component that uses them.
- Write `backdrop-filter` unprefixed only. The build adds prefixes where they're needed, and hand-writing both can make
  it drop one.

## Design tokens
**Scale.** All sizes below are design pixels. Desktop (width ≥ 1024 px) is designed at 1440 × 900:
1 design px = `min(100vw / 1440, 100svh / 800)` (800, not 900: the hero needs about 760 design px, and 800 keeps a gap
between the demo button and the lens card on short, wide screens). Mobile (width < 1024 px) is a single column
designed 415 wide: 1 design px = `min(100vw / 415, 100svh / 760)`. So the design scales with the viewport width, and
shrinks on screens that are short for their width. Put this in a `--u` variable on `:root`, swap it in a
`max-width: 1023px` media query, and write every size as `calc(N * var(--u))`. JS can't read `--u` (it's a calc
string): where JS needs the unit, measure a hidden probe `div` that is `calc(100 * var(--u))` wide and divide by 100.
Borders (1 px) and blur radii are CSS pixels, not design pixels. The preloader has its own coordinate system (M1).

**Colors**
| Name | Value | Role |
|---|---|---|
| night | `#020A16` | page background before the pictures are in |
| white | `#FFFFFF` | hero text, buttons, the tiles |
| ink | `#161616` | text and arrows on white buttons |
| graphite | `#3B3B3B` | section 2 text, the brand's name on white |
| sky | `#63C6AE` | "to Rested", light-theme button |
| blue | `#3FD6A6` | metric values, ring start, card 3 top |
| blue-deep | `#0C9A8C` | ring end |
| blue-pale | `#B3ECD9` | card 3 bottom |
| card-top / card-bottom | `#F6F6F6` / `#EAEAEA` | cards 1 and 2 gradient |
| muted | `#898989` | "01" in the lens card |
| rule | `#888888` | lens card divider |
| glass | `rgba(102,102,102,0.3)` | nav pill and lens card fill |
| glass-button | `rgba(255,255,255,0.15)` | lens card arrow buttons, ring disc |
| shade | `rgba(0,0,0,0.15)` | over the pictures |
| fog-tint | `rgba(217,217,217,0.15)` | the misted glass |
| glow-core / glow-edge | `rgba(255,220,196,0.95)` / `rgba(240,160,150,0.45)` | the glow that turns night to day |

The token names sky / blue / blue-deep / blue-pale are roles (the accent family), whatever their hue here.
`tokens.css` may keep neutral defaults for night, the accent family and the glow; `CONTENT.vars` sets them at startup.

**Typography.** Two families, both from Google Fonts (SIL Open Font License). Load them in `index.html`:
`https://fonts.googleapis.com/css2?family=Geist:wght@400;500&family=Instrument+Serif:ital@1&display=swap`
- Geist (400, 500): https://fonts.google.com/specimen/Geist
- Instrument Serif, italic: https://fonts.google.com/specimen/Instrument+Serif

| Style | Family | Desktop | Mobile | Weight | Tracking | Line height |
|---|---|---|---|---|---|---|
| Display sans ("Wake ", "Than Yesterday", "From ", "to Rested") | Geist | 115 | 48 | 400 | −0.04em | trimmed |
| Display serif ("Lighter", "Restless") | Instrument Serif italic | 140 | 58.5 | 400 | −0.02em | inline in the sans line |
| Body (lead, section 2 paragraph, nav, buttons, card title) | Geist | 15.3 | 15.3 | 400 | −0.03em | 18.4 (nav, buttons: 1; card title: 1.15) |
| Discover more | Geist | 17.2 | 17.2 | 400 | −0.04em | 1 |
| Counter | Geist | 26 | 26 | 400 | −0.03em | trimmed |
| Stat value ("73%") | Instrument Serif italic | 75 | scales with the card | 400 | −0.02em | trimmed |
| Stat text | Geist | 19.2 | scales with the card | 400 | −0.03em | 23 |
| Lens card: "01" / "Wind-down" | Geist | 13.4 / 16.8 | same | 400 / 500 | −0.03em | 0.953 |
| Lens card: "87" / "Sleep Score" | Geist | 36.7 / 10.7 | same | 400 / 500 | −0.04em / −0.03em | 0.953 |
| Lens card metrics | Geist | 13.8 | same | 500 | −0.03em | 0.953 |
| Brand, in the nav ("hush") | Geist | 29 | 29 | 500 | −0.05em | 26 |

Casing as typed. Set `letter-spacing` on the same element as its `font-size`: an `em` value inherited from a parent is
computed at the parent's size. In the display lines, the serif word is an inline `<span>` with its own family, italic,
size, tracking and `line-height: 0` (so it doesn't make the line taller); it sits on the sans line's baseline.

The display lines, body paragraphs, counter, card title and stat texts use `text-box: trim-both cap alphabetic`
(display lines and counter at `line-height: 1`), so each text box runs from cap height to baseline, and every
position below is measured to those trimmed edges. `text-box` applies to block containers only, so put it on block
elements, not flex containers. For browsers without it, add the same edges as negative margins inside
`@supports not (text-box: trim-both cap alphabetic)`. Geist's cap height is 0.71em, Instrument Serif's 0.72em:
- Geist at line-height 1 (display lines, counter, stat index): `margin: -0.15em 0 -0.14em`;
- Instrument Serif at line-height 1 (stat value): `margin: -0.12em 0 -0.16em`;
- Geist body text: `margin-block: calc(size * 0.355 - leading / 2)`.

**Spacing and shape**
- Page edge: 28 desktop, 20 mobile. The right-hand text column is 331 wide, anchored 28 from the right (x 1081 at
  1440).
- Pills (buttons, nav pill): `border-radius: 100px` (a literal, fully round). Lens card radius 28.
- Section 2's cards are 448 × 403 with a cut-corner shape (see Layout → 6).

Set all of these up first as CSS variables in `tokens.css`, and use only them.

## Assets
| Asset | URL | Used in |
|---|---|---|
| Hand (705 × 576, transparent) | https://assets.uberdesigner.ai/lucid/hand.webp | Preloader |

Use this URL as it is; don't substitute or regenerate it. The server sends CORS headers, so it can be fetched from
any origin. Everything else is made in code: the night and day pictures (`src/lib/scene.ts` with the shader in
`src/content/hush.ts`), and the brand's name, which is set in Geist where a logo would be.

Icons (`Icons.tsx`) are inline SVGs with `fill="none"`, `stroke="currentColor"`, stroke width 1, so they take the
button's text color. Size them in CSS (design px):
- up-right arrow, 11.85 × 11.85, `viewBox="0 0 11.8536 11.8536"`: `M11.3536 11.5V0.5H0.353553M11.3536 0.5L0.353553 11.5`;
- left arrow, 28 × 28 (it fills its button), `viewBox="0 0 28 28"`: `M14 9L9 14L14 19M9 14L19 14`;
- right arrow, 28 × 28, `viewBox="0 0 28 28"`: `M14 19L19 14L14 9M19 14H9`.

## The pictures and the content — use these files exactly
`src/lib/scene.ts`:
```ts
// The two pictures behind the page, rendered in code in place of photos: one 3D scene in two moods (night and
// day), drawn by the same fragment shader with one number changed, so the pair matches pixel for pixel and one can
// be revealed over the other. The scene's geometry can be prepared once in "maps" (float textures both moods read),
// and each picture is drawn in thin bands across frames, so the page never freezes and the counter shows real progress.

/** The pictures' size in pixels (they fill the screen like object-fit: cover). */
export const IMAGE = { w: 2752, h: 1536 };

/** A scene: GLSL for the picture, and for the maps it reads. */
export type Art = {
  /** Defines `vec3 picture(vec2 p)`: linear colour 0…1 (already tone-mapped) for the point p; p.y runs from -0.5
   *  (bottom) to 0.5 (top), p.x from about -0.9 to 0.9. `uDay` says which mood to draw. */
  glsl: string;
  /** GLSL shared by the picture and the maps (constants, the camera, helpers). */
  common?: string;
  /** Float textures drawn once, before the pictures, and read by both: each defines `vec4 map(vec2 uv)` and is
   *  bound as uMap0, uMap1, … (a map can read the ones before it). `size` is halved on touch devices. */
  maps?: { size: number; glsl: string }[];
  /** Rays per pixel: [desktop, touch]. */
  samples?: [number, number];
};

const PRELUDE = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
out vec4 o;
uniform vec2 R;           // the size of what is being drawn, in pixels
uniform float uDay;       // 0 = the night picture, 1 = the day picture
uniform float uQuality;   // 1 on desktop, 0 on touch devices: a scene may take fewer steps
uniform int uSamples;
uniform sampler2D uNoise; // 256 × 256 random values that tile; g is r shifted by (37, 17)
uniform sampler2D uMap0, uMap1, uMap2;
int RAY = 0;               // which of the pixel's rays is being drawn (0 … uSamples - 1), for scenes that spread things over them

const float PI = 3.14159265;

// Hashes on whole numbers (no bands, no repeats)
uint pcg(uint v) { uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float hash(vec2 p) { ivec2 i = ivec2(floor(p)); return float(pcg(uint(i.x) + pcg(uint(i.y)))) / 4294967296.0; }
float hash(vec3 p) { ivec3 i = ivec3(floor(p)); return float(pcg(uint(i.x) + pcg(uint(i.y) + pcg(uint(i.z))))) / 4294967296.0; }
vec2 hash2(vec2 p) { ivec2 i = ivec2(floor(p)); uint a = pcg(uint(i.x) + pcg(uint(i.y))); return vec2(float(a), float(pcg(a))) / 4294967296.0; }
vec3 hash3(vec2 p) { ivec2 i = ivec2(floor(p)); uint a = pcg(uint(i.x) + pcg(uint(i.y))); uint b = pcg(a); return vec3(float(a), float(b), float(pcg(b))) / 4294967296.0; }

// Value noise 0…1, and with its slope (yz)
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
vec3 noised(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float a = hash(i), b = hash(i + vec2(1, 0)), c = hash(i + vec2(0, 1)), d = hash(i + vec2(1, 1));
  return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx));
}
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), u.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), u.x), u.y),
             mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), u.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), u.x), u.y), u.z);
}
// The same from the noise texture: one read each, for inner loops (soft things only: it has 256 levels)
float tnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return textureLod(uNoise, (i + f + 0.5) / 256.0, 0.0).b; }
float tnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  vec2 rg = textureLod(uNoise, (i.xy + vec2(37.0, 17.0) * i.z + f.xy + 0.5) / 256.0, 0.0).rg;
  return mix(rg.x, rg.y, f.z);
}
const mat2 ROT = mat2(0.8, 0.6, -0.6, 0.8);
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { s += a * noise(p); p = ROT * p * 2.03 + 11.7; a *= 0.5; } return s; }
float fbm(vec2 p, int n) { float s = 0.0, a = 0.5; for (int i = 0; i < n; i++) { s += a * noise(p); p = ROT * p * 2.03 + 11.7; a *= 0.5; } return s; }
float tfbm(vec2 p, int n) { float s = 0.0, a = 0.5; for (int i = 0; i < n; i++) { s += a * tnoise(p); p = ROT * p * 2.03 + 11.7; a *= 0.5; } return s; }
float tfbm(vec3 p, int n) { float s = 0.0, a = 0.5; for (int i = 0; i < n; i++) { s += a * tnoise(p); p = p * 2.03 + vec3(11.7, 3.1, 7.3); a *= 0.5; } return s; }

// Film response: scene light (any range) to display light 0…1, with a soft shoulder and a little toe
vec3 filmic(vec3 x) { x = max(x, 0.0); return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`;

const MAP_MAIN = /* glsl */ `
void main() { o = map(gl_FragCoord.xy / R); }`;

const MAIN = /* glsl */ `
void main() {
  vec3 col = vec3(0.0);
  for (int i = 0; i < uSamples; i++) {
    // rays spread inside the pixel: a rotated grid for four, a low-discrepancy set for more
    vec2 j = uSamples == 4 ? (vec2(float(i & 1), float(i >> 1)) * 0.5 + vec2(float(i >> 1), float(1 - (i & 1))) * 0.25 - 0.375)
           : uSamples == 1 ? vec2(0.0) : fract(0.5 + float(i) * vec2(0.7548776662, 0.5698402910)) - 0.5;
    RAY = i;
    col += clamp(picture((gl_FragCoord.xy + j - 0.5 * R) / R.y), 0.0, 1.0);
  }
  col /= float(uSamples);
  col = mix(col * 12.92, 1.055 * pow(col, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col)); // to sRGB
  vec3 h = hash3(gl_FragCoord.xy);
  col += (h.x + h.y - 1.0) * (0.004 + 0.012 * sqrt(luma(col)) * (1.0 - luma(col))); // grain; it also dithers the long gradients
  o = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

// Lets the page breathe while the GPU works. A message, not a timer: timers are held back in background tabs. One
// channel for all of them: a new one per wait would be tens of thousands, and freeing those stalls the browser.
let channel: MessageChannel | null = null;
let waiting: (() => void)[] = [];
const pause = () =>
  new Promise<void>((resolve) => {
    if (!channel) {
      channel = new MessageChannel();
      channel.port1.onmessage = () => waiting.shift()?.();
    }
    waiting.push(resolve);
    channel.port2.postMessage(null);
  });
// A short rest for the GPU: until the next frame, or 6 ms, whichever comes first (in a hidden tab, where neither
// frames nor timers run on time: a message)
const rest = () =>
  document.hidden
    ? pause()
    : new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
        setTimeout(resolve, 6);
      });

// The noise texture: seeded, so every visit draws the same picture
function noiseTexture(): Uint8Array {
  const n = 256, data = new Uint8Array(n * n * 4);
  let seed = 20240607;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < n * n; i++) {
    data[i * 4] = rand() * 256;
    data[i * 4 + 2] = rand() * 256;
    data[i * 4 + 3] = rand() * 256;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) data[(y * n + x) * 4 + 1] = data[(((y + 17) % n) * n + ((x + 37) % n)) * 4];
  return data;
}

/**
 * Renders the night picture, then the day picture. Progress runs 0 → 1 over both, and each resolves on its own, so
 * the preloader can start as soon as the night is in. The day is drawn in short stretches with rests in between,
 * which leaves the preloader its share of the GPU.
 */
export function bakePair(art: Art, onProgress: (p: number) => void): { night: Promise<Blob>; day: Promise<Blob> } {
  const run = async function* () {
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL 2 is not available: the pictures can't be drawn");
    const maps = art.maps ?? [];
    if (maps.length && !gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) {
      throw new Error("Float textures can't be drawn to: the pictures can't be drawn");
    }
    const scale = Math.min(touch ? 0.7 : 1, gl.getParameter(gl.MAX_TEXTURE_SIZE) / IMAGE.w);
    canvas.width = Math.round(IMAGE.w * scale);
    canvas.height = Math.round(IMAGE.h * scale);

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const vertex = compile(gl.VERTEX_SHADER, "#version 300 es\nin vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }");
    const build = (body: string) => {
      const program = gl.createProgram()!;
      const fragment = compile(gl.FRAGMENT_SHADER, PRELUDE + (art.common ?? "") + body);
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.bindAttribLocation(program, 0, "p");
      gl.linkProgram(program);
      return { program, fragment };
    };
    // Compile everything up front (the browser can do it off the main thread), then check
    const built = [...maps.map((m) => build(m.glsl + MAP_MAIN)), build(art.glsl + MAIN)];
    const parallel = gl.getExtension("KHR_parallel_shader_compile");
    if (parallel) while (!built.every((b) => gl.getProgramParameter(b.program, parallel.COMPLETION_STATUS_KHR))) await rest();
    for (const b of built) {
      if (!gl.getProgramParameter(b.program, gl.LINK_STATUS)) {
        throw new Error(gl.getShaderInfoLog(b.fragment) || gl.getProgramInfoLog(b.program) || "The scene's shader did not compile");
      }
    }
    const use = ({ program }: { program: WebGLProgram }, w: number, h: number) => {
      gl.useProgram(program);
      gl.uniform2f(gl.getUniformLocation(program, "R"), w, h);
      gl.uniform1f(gl.getUniformLocation(program, "uQuality"), touch ? 0 : 1);
      gl.uniform1i(gl.getUniformLocation(program, "uSamples"), (art.samples ?? [4, 2])[touch ? 1 : 0]);
      gl.uniform1i(gl.getUniformLocation(program, "uNoise"), 0);
      for (let i = 0; i < 3; i++) gl.uniform1i(gl.getUniformLocation(program, `uMap${i}`), i + 1);
      gl.viewport(0, 0, w, h);
      return program;
    };

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const texture = (unit: number, filter: number, wrap: number) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    };
    texture(0, gl.LINEAR, gl.REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseTexture());
    gl.enable(gl.SCISSOR_TEST);

    // Draws the current program over w × h in bands, waiting for the GPU to finish each one. The first time it
    // sizes the bands as it goes, to take about 28 ms each, and returns what every band cost (ms per row). Given
    // those costs (the night's, for the day: the same scene), it draws gently instead: bands of about 8 ms with a
    // rest after each, which leaves the page's animation its share of every frame.
    type Cost = { y: number; perRow: number };
    const draw = async (w: number, h: number, known: Cost[] | null, progress: (p: number) => void) => {
      const costs: Cost[] = [];
      let rows = Math.max(4, Math.round(h / 64));
      for (let y = 0; y < h; ) {
        if (known) {
          // as many rows as fit in 8 ms, going by what they cost last time
          let ms = 0, k = 0;
          for (rows = 0; y + rows < h && (rows < 2 || ms < 8); rows++) {
            while (k + 1 < known.length && known[k + 1].y <= y + rows) k++;
            ms += known[k].perRow;
          }
        }
        const n = Math.min(rows, h - y);
        gl.scissor(0, y, w, n);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const t0 = performance.now();
        for (;;) {
          await pause();
          const state = sync ? gl.clientWaitSync(sync, 0, 0) : gl.CONDITION_SATISFIED;
          if (state !== gl.TIMEOUT_EXPIRED || performance.now() - t0 > 4000) break;
        }
        gl.deleteSync(sync);
        const took = Math.max(0.5, performance.now() - t0);
        costs.push({ y, perRow: took / n });
        rows = Math.max(2, Math.min(Math.round(h / 12), Math.round(rows * Math.min(1.6, Math.max(0.4, 28 / took)))));
        y += n;
        progress(y / h);
        if (known && y < h) await rest();
      }
      return costs;
    };

    // Progress: the maps are a tenth of the work when there are any, the two pictures share the rest
    const share = maps.length ? 0.1 : 0;
    performance.mark("bake:start");
    const frameBuffer = gl.createFramebuffer();
    for (const [i, m] of maps.entries()) {
      const size = touch ? m.size / 2 : m.size;
      texture(i + 1, gl.LINEAR, gl.CLAMP_TO_EDGE);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, size, size);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frameBuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gl.getParameter(gl.TEXTURE_BINDING_2D), 0);
      use(built[i], size, size);
      await draw(size, size, null, (p) => onProgress((share * (i + p)) / maps.length));
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    performance.mark("bake:maps");
    const program = use(built[maps.length], canvas.width, canvas.height);
    let costs: Cost[] | null = null;
    for (let mood = 0; mood < 2; mood++) {
      gl.uniform1f(gl.getUniformLocation(program, "uDay"), mood);
      // The night as fast as the GPU goes; the day gently, because the preloader is wiping by then
      costs = await draw(canvas.width, canvas.height, costs, (p) => onProgress(share + ((1 - share) * (mood + p)) / 2));
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.94));
      if (!blob) throw new Error("A picture could not be encoded");
      performance.mark(mood ? "bake:day" : "bake:night");
      yield blob;
    }
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
  const pictures = run();
  const night = pictures.next().then((r) => r.value as Blob);
  const day = night.then(() => pictures.next()).then((r) => {
    void pictures.next(); // lets the generator finish and free the GL context
    return r.value as Blob;
  });
  return { night, day };
}
```

`src/content/types.ts`:
```ts
import type { Art } from "../lib/scene";

/** Everything the page says and shows: the brand, the copy, the tokens it changes, and the two pictures. */
export type Content = {
  brand: string;
  title: string;
  description: string;
  /** Design tokens that differ from tokens.css, as CSS custom properties. */
  vars: Record<string, string>;
  nav: { links: string[]; cta: string };
  hero: { line1: [string, string]; line2: string; lead: [string, string]; demo: string; discover: string };
  lens: { title: string; item: string; scoreLabel: string; metrics: { label: string; value: string }[] };
  clarity: { line1: [string, string]; line2: string; text: string; stats: { value: string; text: string }[] };
  /** The night and day pictures, rendered in code: a scene for src/lib/scene.ts. */
  art: Art;
};
```

`src/content/hush.ts`:
```ts
import type { Content } from "./types";

// hush — a sleep and recovery app. An alpine lake, rendered in 3D from the near shore, 2 m above the water: an
// eroded range (ridges, gullies, rock bands, snowfields) baked once into a height map, spruce standing on the shores
// as a field of cones, mist lying where the water meets the land. At night a dense star field, the Milky Way and
// aurora curtains, their green on the snow and in the lake; then dawn, the first sun warm on the summits while
// the valley is still in blue shade. The lake mirrors both by walking the mirrored ray over the same land.

// What the maps and the picture share: the camera and how the land is stored. Lengths are in km.
const COMMON = /* glsl */ `
const vec3 EYE = vec3(0.0, 0.0022, 0.0); // the camera, 2.2 m above the lake, looking along +z
const float FOCAL = 1.75;                // the lens: about 54° across
const float PITCH = 0.047;               // tilted up a little: the far shore sits at 58% from the top
const vec3 SUN = vec3(0.8643, 0.0918, -0.4862); // the dawn sun: low, from the right and a little behind the camera

// smoothstep that also runs downhill (edges in either order: the built-in one is undefined when the first is larger)
float sstep(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }

// The maps cover a wedge in front of the camera: across, the bearing; up, the distance on a log scale. So a texel
// is about as wide as a pixel of the picture at any distance.
const float WEDGE = 0.72, Z0 = 0.7, Z1 = 18.0;
vec2 toMap(vec2 q) { float z = max(q.y, Z0); return vec2(q.x / (z * WEDGE) * 0.5 + 0.5, log(z / Z0) / log(Z1 / Z0)); }
vec2 fromMap(vec2 uv) { float z = Z0 * pow(Z1 / Z0, uv.y); return vec2((uv.x * 2.0 - 1.0) * WEDGE * z, z); }

// Relief finer than the map can hold: sharp little ridges a few metres high, for the steep ground (0…1)
const float DETAIL = 0.014;
float detail(vec2 q) {
  float a = 1.0 - abs(2.0 * noise(q * 21.0) - 1.0);
  float b = 1.0 - abs(2.0 * noise(ROT * q * 55.0 + 3.0) - 1.0);
  float c = 1.0 - abs(2.0 * noise(q * 150.0 + 9.0) - 1.0);
  return a * a * 0.58 + b * b * 0.30 * (0.35 + a) + c * 0.12;
}

// The far shore's distance at x; the shore comes nearer at both sides, as wooded headlands
float shoreline(float x) {
  return 3.0 + 0.22 * sin(x * 1.3 + 0.6) + 0.3 * (noise(vec2(x * 1.1, 3.0)) - 0.5)
       - 1.6 * sstep(-0.22, -0.8, x) - 1.15 * sstep(0.45, 1.15, x) + 0.12 * (noise(vec2(x * 6.0, 8.0)) - 0.5);
}
`;

// Map 0: the land. r = height above the lake (negative: the lake bed), g = how much forest, b = gullies (0) to
// spurs (1), a = how rocky (steep and bare).
const HEIGHT = /* glsl */ `
float ridged(vec2 p) {
  float s = 0.0, a = 0.5, w = 1.0;
  for (int i = 0; i < 6; i++) { float n = 1.0 - abs(2.0 * noise(p) - 1.0); n *= n * w; w = clamp(n * 1.8, 0.0, 1.0); s += a * n; p = ROT * p * 2.07 + 5.3; a *= 0.5; }
  return s;
}
float bump(vec2 q, vec2 c, vec2 r) { vec2 d = (q - c) / r; return exp(-dot(d, d)); }

// The land before erosion: a bank, wooded hills, then the range with its named summits
float horn(vec2 q, vec2 c, vec2 r) { return exp(-1.5 * length((q - c) / r)); }
float terrain(vec2 q) {
  float land = q.y - shoreline(q.x);
  if (land < 0.0) return max(land * 0.45, -0.25);
  vec2 w = q - vec2(1.35, 0.0) + 0.5 * (vec2(noise(q * 0.35 + 2.0), noise(q * 0.35 + 9.0)) - 0.5);
  float apron = (0.012 + 0.10 * fbm(w * 0.9 + 4.0)) * (1.0 - exp(-land * 2.5));
  float rise = sstep(0.3, 3.0, land);
  float r = ridged(w * 0.26 + 1.7);
  float peaks = 1.12 * horn(w, vec2(0.45, 6.7), vec2(1.45, 1.7)) + 0.74 * horn(w, vec2(-2.2, 6.2), vec2(1.7, 1.8))
              + 0.80 * horn(w, vec2(3.6, 8.0), vec2(1.8, 2.0)) + 0.62 * horn(w, vec2(-1.0, 8.0), vec2(1.2, 1.3))
              + 2.1 * horn(w, vec2(-5.9, 13.0), vec2(3.2, 3.0)) + 1.3 * horn(w, vec2(6.5, 13.5), vec2(3.0, 3.0)) + 1.0 * horn(w, vec2(1.5, 14.0), vec2(3.0, 3.0));
  return 0.004 * sstep(0.0, 0.012, land) + land * 0.012 + apron + rise * (0.08 + 0.42 * r) + peaks * (0.42 + 0.95 * r) * sstep(0.0, 1.6, land);
}

// Erosion: stripes that run down the slope, each octave steered by the ones before (after Fewes's erosion noise)
vec3 erosion(vec2 p, vec2 dir) {
  vec2 ip = floor(p), fp = fract(p);
  vec3 va = vec3(0.0);
  float wt = 0.0;
  for (int i = -2; i <= 1; i++) for (int j = -2; j <= 1; j++) {
    vec2 o = vec2(float(i), float(j));
    vec2 pp = fp + o - (hash2(ip - o) - 0.5);
    float w = exp(-dot(pp, pp) * 2.0);
    float mag = dot(pp, dir) * 6.2832;
    wt += w;
    va += vec3(cos(mag), -sin(mag) * dir) * w;
  }
  return va / wt;
}

vec4 map(vec2 uv) {
  vec2 q = fromMap(uv);
  float e = 0.03;
  float h = terrain(q);
  vec2 g = vec2(terrain(q + vec2(e, 0.0)) - terrain(q - vec2(e, 0.0)), terrain(q + vec2(0.0, e)) - terrain(q - vec2(0.0, e))) / (2.0 * e);
  float sl = length(g);
  vec2 dir = vec2(g.y, -g.x) / (0.3 + sl) * 1.7;
  vec3 er = vec3(0.0);
  float a = 0.5, f = 1.0;
  for (int i = 0; i < 6; i++) {
    er += erosion(q / 0.8 * f, dir + er.zy * vec2(1.0, -1.0) * 0.55) * a * vec3(1.0, f, f);
    a *= 0.5; f *= 2.0;
  }
  float carve = sstep(0.1, 0.6, sl) * sstep(0.0, 0.25, h);
  float eroded = h + (er.x - 0.3) * 0.17 * carve * (0.35 + 0.65 * sstep(0.15, 1.0, h));
  // forest: on the low ground, thinning toward the tree line, kept off cliffs and out of the avalanche gullies
  float line = 0.42 + 0.2 * (fbm(q * 0.9 + 7.0) - 0.5) + 0.1 * er.x;
  float forest = sstep(line, line - 0.16, eroded) * sstep(0.0025, 0.006, eroded) * sstep(1.3, 0.8, sl)
               * (0.75 + 0.5 * noise(q * 4.0)) * mix(1.0, sstep(-0.75, -0.35, er.x - 0.5 + 0.5 * sstep(0.2, 0.35, eroded)), sstep(0.08, 0.22, eroded));
  float rocky = sstep(0.3, 0.85, sl) * sstep(0.12, 0.4, eroded) * (1.0 - clamp(forest * 1.5, 0.0, 1.0));
  return vec4(eroded, clamp(forest, 0.0, 1.0), er.x * 0.5 + 0.5, rocky);
}`;

// Map 1: light that only depends on the land. r = how much of the dawn sun reaches the ground (soft shadows of the
// range on itself), g = how much sky it sees, ba = the ground's slope.
const LIGHT = /* glsl */ `
float ground(vec2 q) { return textureLod(uMap0, toMap(q), 0.0).r; }
vec4 map(vec2 uv) {
  vec2 q = fromMap(uv);
  float h = ground(q);
  float ex = 2.0 * WEDGE * q.y / R.x, ez = q.y * log(Z1 / Z0) / R.y;
  vec2 slope = vec2(ground(q + vec2(ex, 0.0)) - ground(q - vec2(ex, 0.0)), 0.0) / (2.0 * ex);
  slope.y = (ground(q + vec2(0.0, ez)) - ground(q - vec2(0.0, ez))) / (2.0 * ez);
  float sun = 1.0, t = 0.03;
  for (int i = 0; i < 56; i++) {
    vec3 p = vec3(q.x, max(h, 0.0) + 0.003, q.y) + SUN * t;
    sun = min(sun, 0.5 + 9.0 * (p.y - ground(p.xz)) / t);
    t *= 1.1;
  }
  float sky = 0.0;
  for (int i = 0; i < 8; i++) {
    float an = (float(i) + 0.5) * 0.7854;
    vec2 d = vec2(cos(an), sin(an));
    float up = 0.0;
    for (int k = 0; k < 4; k++) { float r = 0.04 * exp2(float(k) * 1.3); up = max(up, (ground(q + d * r) - h) / r); }
    sky += 1.0 / sqrt(1.0 + up * up); // the cosine of the horizon's height that way
  }
  return vec4(clamp(sun, 0.0, 1.0), sky / 8.0, slope);
}`;

const SCENE = /* glsl */ `
vec3 ray(vec2 p) {
  vec3 d = normalize(vec3(p, FOCAL));
  float c = cos(PITCH), s = sin(PITCH);
  return vec3(d.x, d.y * c + d.z * s, d.z * c - d.y * s);
}

// ---- the forest: spruce as a field of cones standing on the ground -------------------------------------------
const float TREE = 0.0085; // km between trees
// x = the canopy's height above the ground at q, yz = the way out from the nearest trunk, w = that tree's own number
vec4 trees(vec2 q, float forest) {
  vec2 g = q / TREE + 0.35 * vec2(tnoise(q * 37.0), tnoise(q * 37.0 + 40.0)), c = floor(g - 0.5);
  vec4 best = vec4(0.0);
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
    vec2 cell = c + vec2(float(i), float(j));
    vec3 r = hash3(cell);
    if (r.z > forest * 1.1) continue;
    vec2 off = g - cell - 0.5 - (r.xy - 0.5) * 0.9;
    float size = fract(r.x * 13.7 + r.y * 7.3);
    float d = length(off), k = 1.0 - d / (0.30 + 0.24 * size);
    if (k <= 0.0) continue;
    float tall = (0.011 + 0.021 * size * size) * (0.6 + 0.4 * sstep(0.0, 0.5, forest));
    float top = tall * (k + 0.05 * sin(k * 28.0) * (1.0 - k)); // tiers of branches
    if (top > best.x) best = vec4(top, off / max(d, 1e-4), r.z / max(forest * 1.1, 0.01));
  }
  return best;
}

// The land's height at q with its trees
float surface(vec2 q) {
  vec4 m = textureLod(uMap0, toMap(q), 0.0);
  return m.r + (m.g > 0.004 ? trees(q, m.g).x : 0.0) + (m.a > 0.01 ? detail(q) * DETAIL * m.a : 0.0);
}

// Walks a ray over the land from t0 to t1: the distance to where it lands, or -1
float walk(vec3 ro, vec3 rd, float t0, float t1) {
  float t = t0, pt = t0;
  int n = uQuality > 0.5 ? 300 : 170;
  for (int i = 0; i < n; i++) {
    vec3 P = ro + rd * t;
    vec4 m = textureLod(uMap0, toMap(P.xz), 0.0);
    float h = P.y - m.r;
    bool wood = m.g > 0.004 && h < 0.04;
    if (wood) h -= trees(P.xz, m.g).x;
    if (m.a > 0.01 && h < 0.03) h -= detail(P.xz) * DETAIL * m.a;
    if (h < 0.0) {
      float a = pt, b = t;
      for (int k = 0; k < 7; k++) { float c = 0.5 * (a + b); vec3 Q = ro + rd * c; if (Q.y < surface(Q.xz)) b = c; else a = c; }
      return 0.5 * (a + b);
    }
    pt = t;
    t += wood ? clamp(h * 0.35, t * 0.0007, t * 0.004) : max(h * 0.4, t * 0.0012);
    if (t > t1 || (P.y > 3.2 && rd.y > 0.0)) break;
  }
  return -1.0;
}

// ---- the sky ---------------------------------------------------------------------------------------------------
vec3 dayAir(vec3 rd) {
  float h = max(rd.y, 0.0);
  float sunward = dot(normalize(rd.xz), normalize(SUN.xz));
  float warm = sstep(-0.9, 0.1, sunward); // 0 at the left of the picture (away from the sun), 1 at the right
  vec3 c = mix(vec3(0.25, 0.40, 0.76), vec3(0.06, 0.15, 0.46), sstep(0.08, 0.40, h));
  c = mix(c, mix(vec3(0.86, 0.56, 0.66), vec3(1.0, 0.62, 0.42), warm), exp(-h * 8.5) * (0.6 + 0.3 * warm));
  c = mix(c, vec3(1.0, 0.82, 0.58), exp(-h * 20.0) * warm * 0.8);
  return c;
}
vec3 nightAir(vec3 rd) {
  float h = max(rd.y, 0.0);
  return mix(vec3(0.010, 0.022, 0.040), vec3(0.0025, 0.005, 0.013), sstep(0.0, 0.45, h)) + vec3(0.004, 0.016, 0.012) * exp(-h * 9.0);
}

// Cloud bars high over the range at dawn, flattened by distance
float bars(vec3 rd) {
  vec2 c = rd.xz / max(rd.y, 0.03) * 6.0;
  float d = tfbm(c * vec2(0.04, 0.15) + vec2(3.2, 1.4), 5) + 0.35 * (tfbm(c * vec2(0.16, 0.42) + 9.0, 4) - 0.5);
  return sstep(0.46, 0.70, d) * sstep(0.07, 0.16, rd.y);
}

// Stars on a flat chart of the sky (the lens is narrow enough), three sizes of cell; more of them in the Milky Way
vec3 stars(vec3 rd, float soft) {
  vec2 uv = vec2(atan(rd.x, rd.z), asin(clamp(rd.y, -1.0, 1.0)));
  float px = soft / (FOCAL * R.y);
  // the Milky Way: a band climbing to the right, with dark lanes of dust
  float across = dot(uv - vec2(-0.12, 0.25), vec2(-0.30, 0.954));
  float along = dot(uv, vec2(0.954, 0.30));
  float dust = fbm(vec2(along * 9.0, across * 22.0) + 3.0, 5);
  float band = exp(-across * across / 0.0050) * (0.35 + 0.65 * sstep(0.30, 0.72, dust + 0.2 * exp(-across * across / 0.0012)));
  vec3 c = mix(vec3(0.020, 0.024, 0.036), vec3(0.034, 0.030, 0.030), exp(-across * across / 0.0010)) * band * (0.55 + 0.9 * fbm(uv * 70.0, 4));
  for (int l = 0; l < 4; l++) {
    float fl = float(l), s = 150.0 * exp2(fl * 0.85);
    vec2 g = uv * s + fl * 13.7, id = floor(g);
    vec3 r = hash3(id + fl * 71.0), r2 = hash3(id + fl * 71.0 + 500.0);
    if (r2.x > 0.30 + 0.45 * band) continue;
    vec2 d = (fract(g) - 0.5 - (r.xy - 0.5) * 0.8) / s;
    float mag = (0.02 + 1.6 * pow(r.z, 7.0)) * exp2(-fl * 1.5);
    float size = px * (0.50 + 0.45 * pow(r.z, 10.0) * exp2(-fl));
    vec3 tint = mix(vec3(1.0, 0.80, 0.60), vec3(0.68, 0.82, 1.0), r2.y);
    c += tint * mag * exp(-dot(d, d) / (size * size)) * 3.0;
  }
  return c;
}

// The aurora: three curtains hanging from about 100 km, each a sheet that follows a winding line on the map. The
// ray meets a sheet where its track on the ground crosses that line; the light depends on the height there.
vec3 aurora(vec3 rd) {
  if (rd.y < 0.03) return vec3(0.0);
  vec3 sum = vec3(0.0);
  vec2 dir = rd.xz / rd.y; // km along the ground per km of height
  for (int k = 0; k < 3; k++) {
    float fk = float(k);
    float s = (3.5 + 2.0 * fk) * 100.0 / max(rd.z, 0.2); // a first guess of the ground distance, then closing in
    float x = 0.0, line = 0.0, dl = 0.0;
    for (int i = 0; i < 4; i++) {
      x = s * rd.x / 100.0;
      float wig = 0.55 * sin(x * 0.9 + 1.7 * fk + 0.4) + 0.22 * sin(x * 2.9 + 4.0 * fk) + 0.5 * (tnoise(vec2(x * 1.4 + 9.0 * fk, 2.5)) - 0.5);
      line = 3.5 + 2.0 * fk + wig;
      s = line * 100.0 / max(rd.z, 0.2);
    }
    float e = 0.02;
    float w1 = 0.55 * sin((x + e) * 0.9 + 1.7 * fk + 0.4) + 0.22 * sin((x + e) * 2.9 + 4.0 * fk) + 0.5 * (tnoise(vec2((x + e) * 1.4 + 9.0 * fk, 2.5)) - 0.5);
    dl = (3.5 + 2.0 * fk + w1 - line) / e;
    float alt = s * rd.y / length(rd.xz); // km: how high the ray is where it meets the sheet
    // seen edge-on a sheet is brighter: the folds
    vec2 nrm = normalize(vec2(-dl, 1.0));
    float fold = 1.0 / max(abs(dot(normalize(rd.xz), nrm)), 0.4);
    // rays: fine pleats along the sheet, and stretches where it is alive
    float u = x * 100.0;
    float pleat = 0.30 + 0.70 * mix(tnoise(vec2(u * 0.22, fk * 13.0)), tnoise(vec2(u * 0.9, fk * 13.0)) * (0.5 + tnoise(vec2(u * 3.1, fk * 5.0 + 3.0))), 0.6);
    float alive = sstep(0.38, 0.72, tnoise(vec2(x * 0.9 + 4.0 * fk, 7.0 + fk)) * 0.8 + 0.2 * tnoise(vec2(x * 3.5, 2.0 + fk)));
    float foot = 97.0 + 7.0 * tnoise(vec2(u * 0.06, fk * 3.0));
    float reach = (14.0 + 50.0 * tnoise(vec2(u * 0.18 + 5.0, fk * 9.0))) * (0.5 + pleat);
    float up = alt - foot;
    float glow = sstep(-5.0, 4.0, up) * exp(-max(up, 0.0) / reach) + 0.10 * exp(-abs(up) / 55.0);
    vec3 hue = mix(vec3(0.08, 1.0, 0.40), vec3(0.06, 0.70, 0.60), sstep(8.0, 60.0, up));
    hue = mix(hue, vec3(0.42, 0.20, 0.80), sstep(40.0, 130.0, up));
    sum += hue * glow * pleat * alive * fold * (0.50 - 0.1 * fk);
  }
  return sum * sstep(0.03, 0.10, rd.y);
}

vec3 sky(vec3 rd, float soft) {
  rd.y = max(rd.y, 0.0005);
  if (uDay > 0.5) {
    vec3 c = dayAir(rd);
    float b = bars(rd);
    if (b > 0.0) {
      float lit = clamp(0.5 + 3.0 * (b - bars(normalize(rd + SUN * 0.02))), 0.0, 1.0); // the side toward the sun
      vec3 cloud = mix(vec3(0.52, 0.48, 0.66), vec3(1.0, 0.63, 0.50), lit) * (0.85 + 0.25 * lit);
      c = mix(c, cloud, b * 0.85);
    }
    return c;
  }
  vec3 a = aurora(rd);
  return nightAir(rd) + stars(rd, soft) * (1.0 - 0.6 * clamp(luma(a) * 2.5, 0.0, 1.0)) + a * 0.42;
}

// The air between the eye and something t km away
vec3 haze(vec3 col, vec3 rd, float t) {
  vec3 flat_ = normalize(vec3(rd.x, 0.045, rd.z));
  vec3 air = uDay > 0.5 ? mix(vec3(0.30, 0.42, 0.68), dayAir(flat_), 0.4) : nightAir(flat_) * 0.9;
  return mix(col, air, 1.0 - exp(-t * (uDay > 0.5 ? 0.058 : 0.038)));
}

// ---- the land's colour where a ray lands -----------------------------------------------------------------------
vec3 land(vec3 P, vec3 rd, float t) {
  vec2 uv = toMap(P.xz);
  vec4 m = textureLod(uMap0, uv, 0.0), l = textureLod(uMap1, uv, 0.0);
  float alt = P.y, over = P.y - m.r;
  vec3 n = normalize(vec3(-l.b, 1.0, -l.a));
  vec3 albedo;
  float sunlit = l.r, open = l.g;
  bool tree = m.g > 0.004 && over > 0.0012;
  if (tree) {
    vec4 tr = trees(P.xz, m.g);
    n = normalize(vec3(tr.y, 0.6, tr.z));
    float upTree = clamp(over / 0.022, 0.0, 1.0);
    albedo = mix(vec3(0.020, 0.036, 0.026), vec3(0.050, 0.070, 0.040), tr.w * tr.w) * (0.25 + 0.75 * upTree * upTree);
    albedo = mix(albedo, vec3(0.5, 0.55, 0.62), 0.5 * sstep(0.28, 0.5, alt + 0.1 * tr.w) * upTree); // rime on the high trees
    open *= 0.25 + 0.75 * upTree;
    sunlit *= 0.5;
  } else {
    // relief the map is too coarse for
    float rocky = m.a, e = max(t * 0.0005, 0.0012);
    float d0 = detail(P.xz);
    vec2 dg = vec2(detail(P.xz + vec2(e, 0.0)) - d0, detail(P.xz + vec2(0.0, e)) - d0) / e * DETAIL * rocky * 1.6;
    float steep = 1.0 - n.y;
    n = normalize(vec3(-l.b - dg.x, 1.0, -l.a - dg.y));
    float fine = noise(P.xz * 380.0), rough = 0.6 * noise(P.xz * 70.0) + 0.4 * fine;
    // the grain of a rock face: flutes down the fall line, and strata across it with ledges that hold snow
    vec2 fall = l.ba / max(length(l.ba), 1e-3);
    float across = dot(P.xz, vec2(-fall.y, fall.x));
    float flute = noise(vec2(across * 85.0, alt * 7.0 + 3.0)) * 0.6 + noise(vec2(across * 240.0, alt * 16.0)) * 0.4;
    float bed = alt * 62.0 + 3.0 * noise(P.xz * 1.6) + 0.6 * noise(P.xz * 14.0);
    float strata = noise(vec2(bed, 0.5)) * 0.6 + noise(vec2(bed * 3.1, 7.5)) * 0.4;
    float ledge = sstep(0.62, 0.9, noise(vec2(bed * 1.7, 3.5)));
    n = normalize(n + vec3(fall.y, 0.0, -fall.x) * (flute - 0.5) * 0.9 * rocky * steep);
    vec3 rock = mix(vec3(0.050, 0.048, 0.056), vec3(0.21, 0.18, 0.16), strata) * (0.5 + 0.7 * d0) * (0.65 + 0.7 * flute) * (0.85 + 0.3 * fine);
    vec3 turf = mix(vec3(0.045, 0.055, 0.030), vec3(0.085, 0.085, 0.050), noise(P.xz * 9.0));
    vec3 floor_ = vec3(0.020, 0.028, 0.018);
    float line = 0.43 + 0.2 * (m.b - 0.5);
    albedo = mix(turf, rock, sstep(0.2, 0.5, steep + (alt - line) * 0.9 + (rough - 0.5) * 0.2));
    albedo = mix(albedo, floor_, sstep(0.02, 0.3, m.g));
    // snow: above the snow line, lower in the gullies and hollows; it slides off what is too steep (the rock bands)
    float snowLine = 0.80 + 0.26 * (noise(P.xz * 0.6 + 3.0) - 0.5);
    float cover = (alt - snowLine) * 2.4 + (0.5 - m.b) * 0.7 + (0.42 - d0) * 1.1 * rocky + (rough - 0.5) * 0.35 + (n.y - 0.66) * 3.2
                + ((flute - 0.5) * 0.9 + ledge * 0.7 + (fine - 0.5) * 0.4) * sstep(0.15, 0.45, steep);
    float snow = sstep(-0.14, 0.14, cover);
    snow = max(snow, 0.8 * sstep(0.80, 0.93, n.y) * sstep(0.30, 0.45, alt + 0.1 * rough) * (1.0 - sstep(0.02, 0.2, m.g)));
    albedo = mix(albedo, vec3(0.84, 0.88, 0.94), snow);
    open *= mix(1.0, 0.45 + 0.75 * d0, rocky);
  }
  vec3 col;
  if (uDay > 0.5) {
    // only the heights are in the sun yet: the shadow of the ranges behind the camera has not sunk to the valley
    float edge = 0.86 + 0.16 * sin(P.x * 0.33 + 1.2) + 0.10 * (noise(P.xz * 0.9) - 0.5);
    float inSun = sunlit * sstep(-0.16, 0.16, alt - edge);
    vec3 sun = vec3(1.0, 0.40, 0.19) * 4.0 * max(dot(n, SUN), 0.0) * inSun;
    vec3 skyl = vec3(0.17, 0.30, 0.68) * 0.42 * open * (0.35 + 0.65 * n.y);
    vec3 glow = vec3(0.70, 0.40, 0.36) * 0.34 * open * pow(max(0.0, 0.5 + 0.5 * dot(n, normalize(vec3(0.5, 0.25, -0.83)))), 2.0); // the bright sky behind the camera
    col = albedo * (sun + skyl + glow);
  } else {
    vec3 skyl = vec3(0.010, 0.018, 0.034) * open * (0.5 + 0.5 * n.y);
    vec3 green = vec3(0.012, 0.085, 0.050) * open * max(0.0, 0.35 + 0.65 * dot(n, vec3(0.0, 0.85, 0.53)));
    col = albedo * (skyl + green) * (tree ? 2.6 : 1.0);
  }
  return haze(col, rd, t);
}

// ---- the mist that lies where the lake meets the land ----------------------------------------------------------
// A thin veil on the water under the far shore (a layer that thins with height, summed along the ray in closed
// form), and two decks of low cloud hanging over the woods behind it (sampled along the stretch of the ray that is
// inside each deck). Returns how much of the view the mist takes.
float mist(vec3 ro, vec3 rd, float t1) {
  float tau = 0.0, rz = max(rd.z, 0.05);
  float xs = ro.x + rd.x * (2.8 - ro.z) / rz, zs = shoreline(xs);
  float ta = max((zs - 0.75 - ro.z) / rz, 0.0), tb = min((zs + 0.05 - ro.z) / rz, t1);
  if (tb > ta) {
    float high = 0.003 + 0.008 * tnoise(vec2(xs * 2.3, 1.0)) + 0.002 * tnoise(vec2(xs * 9.0, 6.0));
    float ya = max(ro.y + rd.y * ta, 0.0), yb = max(ro.y + rd.y * tb, 0.0), dy = yb - ya;
    float mean = abs(dy) > 1e-6 ? high * (exp(-ya / high) - exp(-yb / high)) / dy : exp(-ya / high);
    tau += mean * (tb - ta) * 1.5 * (0.08 + 0.92 * sstep(0.3, 0.75, tnoise(vec2(xs * 1.4 + 4.0, 3.0)) * 0.7 + 0.3 * tnoise(vec2(xs * 6.0, 8.0))));
  }
  for (int k = 0; k < 2; k++) {
    float fk = float(k), lo = 0.012 + 0.060 * fk, hi = 0.105 + 0.085 * fk; // the deck drifts between these heights
    float a = max((2.2 - ro.z) / rz, 0.0), b = min((6.2 - ro.z) / rz, t1);
    if (abs(rd.y) > 1e-5) {
      float u = (lo - ro.y) / rd.y, v = (hi - ro.y) / rd.y;
      a = max(a, min(u, v)); b = min(b, max(u, v));
    } else if (ro.y < lo || ro.y > hi) continue;
    if (b <= a) continue;
    float sum = 0.0;
    const int N = 14;
    for (int i = 0; i < N; i++) {
      vec3 P = ro + rd * mix(a, b, (float(i) + 0.5) / float(N));
      float yc = mix(lo, hi, 0.25 + 0.5 * tnoise(P.xz * vec2(0.55, 1.1) + 7.0 * fk));
      float hh = 0.006 + 0.020 * tnoise(P.xz * vec2(1.3, 2.4) + 3.0 + 5.0 * fk);
      float v = 1.0 - abs(P.y - yc) / hh;
      float d = tnoise(P.xz * vec2(0.7, 1.7) + 11.0 * fk + 2.0) * 0.6 + tnoise(P.xz * vec2(2.6, 5.5) + 5.0) * 0.4;
      sum += sstep(0.55, 0.80, d) * sstep(0.0, 0.9, v) * sstep(2.2, 3.0, P.z) * sstep(6.2, 4.8, P.z);
    }
    tau += sum / float(N) * (b - a) * (1.5 - 0.5 * fk);
  }
  return 1.0 - exp(-tau);
}
vec3 mistColour(vec3 rd) {
  return uDay > 0.5 ? mix(vec3(0.40, 0.49, 0.68), vec3(0.62, 0.56, 0.66), 0.3 + 0.25 * dot(normalize(rd.xz), normalize(SUN.xz)))
                    : vec3(0.014, 0.034, 0.040);
}

// ---- the lake ----------------------------------------------------------------------------------------------------
// The slope of the water at q, t km from the eye: long swell and ripples, flattened as they shrink under a pixel,
// stronger where a breeze touches the surface
vec2 ripples(vec2 q, float t) {
  float reach = t * t / (EYE.y * FOCAL * R.y); // km of water one pixel covers, along the line of sight
  // cat's paws: long streaks, the same width on screen near and far
  vec2 bl = vec2(q.x / max(q.y, 1e-3) * 2.2, log(max(t, 1e-3)) * 5.0);
  float breeze = sstep(0.56, 0.74, tnoise(bl + 3.0) * 0.7 + 0.3 * tnoise(bl * vec2(3.0, 2.6) + 9.0)) * sstep(0.004, 0.012, t);
  vec2 s = vec2(0.0);
  float lam = 0.016, amp = 0.0019;
  for (int i = 0; i < 5; i++) {
    vec3 d = noised(q * vec2(0.4, 1.0) / lam + float(i) * 17.0);
    float keep = exp(-pow(reach / lam * 1.2, 2.0));
    s += (d.yz - 0.0) * vec2(0.4, 1.0) * amp * keep * (i > 1 ? 0.7 + 3.0 * breeze : 1.0);
    lam *= 0.42; amp *= 0.72;
  }
  // what is finer than a pixel smears the mirror up and down: each of the pixel's rays takes its own tilt
  float tilt = (float(RAY) + hash(gl_FragCoord.xy + 7.0)) / float(uSamples) - 0.5;
  s.y += tilt * (0.0010 + 0.013 * breeze);
  return s;
}

vec3 picture(vec2 p) {
  vec3 rd = ray(p);
  float tw = rd.y < 0.0 ? EYE.y / -rd.y : 1e5;
  float start = 0.75 / rd.z;
  float t = tw > start ? walk(EYE, rd, start, min(tw, 60.0)) : -1.0;
  vec3 col;
  float seen = 60.0;
  if (t > 0.0) {
    col = land(EYE + rd * t, rd, t);
    seen = t;
  } else if (tw < 1e4) {
    vec3 W = EYE + rd * tw;
    vec2 s = ripples(W.xz, tw);
    vec3 n = normalize(vec3(-s.x, 1.0, -s.y));
    vec3 r = reflect(rd, n);
    r.y = max(r.y, 0.0008);
    r = normalize(r);
    float tr = walk(W, r, max(0.0, (0.75 - W.z) / max(r.z, 0.05)), 60.0);
    vec3 mirror = tr > 0.0 ? land(W + r * tr, r, tw + tr) : sky(r, 1.6);
    float m2 = mist(W, r, tr > 0.0 ? tr : 60.0);
    mirror = mix(mirror, mistColour(r), m2);
    float fres = 0.02 + 0.98 * pow(1.0 - clamp(dot(-rd, n), 0.0, 1.0), 5.0);
    vec3 deep = uDay > 0.5 ? vec3(0.012, 0.040, 0.060) : vec3(0.0015, 0.004, 0.008);
    col = mix(deep, mirror, fres);
    seen = tw;
  } else {
    col = sky(rd, 1.0);
  }
  col = mix(col, mistColour(rd), mist(EYE, rd, seen));
  return filmic(col * (uDay > 0.5 ? 1.05 : 1.6));
}
`;

export const content: Content = {
  brand: "hush",
  title: "hush — Wake Lighter Than Yesterday",
  description:
    "Bad nights rarely come from too little time in bed. They come from a body that never winds down. Hush shows what your evenings do to your nights.",
  vars: {
    "--night": "#020a16", "--sky": "#63c6ae", "--blue": "#3fd6a6", "--blue-deep": "#0c9a8c", "--blue-pale": "#b3ecd9",
    "--glow-core": "rgba(255, 220, 196, 0.95)", "--glow-edge": "rgba(240, 160, 150, 0.45)",
  },
  nav: { links: ["Sleep", "Evenings", "Science", "Stories", "Journal"], cta: "Start free trial" },
  hero: {
    line1: ["Wake ", "Lighter"],
    line2: "Than Yesterday",
    lead: [
      "Bad nights rarely come from too little time in bed.",
      "They come from a body that never winds down. Hush shows what your evenings do to your nights.",
    ],
    demo: "Try a Night",
    discover: "Discover more",
  },
  lens: {
    title: "What you can improve",
    item: "Wind-down",
    scoreLabel: "Sleep Score",
    metrics: [
      { label: "Deep sleep", value: "+12%" },
      { label: "REM", value: "+9%" },
      { label: "Recovery", value: "+18%" },
    ],
  },
  clarity: {
    line1: ["From ", "Restless"],
    line2: "to Rested",
    text: "Hush turns heart rate, breathing, light and temperature into one understandable picture of your night. Instead of giving you more charts, it tells you the one thing to change this evening.",
    stats: [
      { value: "73%", text: "of members fall asleep faster within two weeks of following their evening plan." },
      { value: "3.4×", text: "more deep sleep on nights that follow a wind-down than on nights that don’t." },
      { value: "91%", text: "wake up feeling rested after a month, and keep the habit without reminders." },
    ],
  },
  art: { common: COMMON, maps: [{ size: 2048, glsl: HEIGHT }, { size: 2048, glsl: LIGHT }], glsl: SCENE, samples: [6, 3] },
};
```

`src/content/index.ts` is one line: `export { content as CONTENT } from "./hush";`

How they fit: `bakePair(CONTENT.art, onProgress)` returns two promises of JPEG blobs, `night` and `day`, each
2752 × 1536 (70% of that on touch devices). `CONTENT.art` is the scene: the picture's shader, the GLSL it shares with
its maps, the maps (float textures drawn once and read by both pictures: the scene's geometry, shadows and the
like), and how many rays to trace per pixel. Each picture is drawn in thin bands, waiting for the GPU after each
(`fenceSync`), so the page never freezes and the counter shows real progress; the night resolves first, and the day
is drawn in smaller bands with rests so the preloader keeps its frame rate. They are an exact pair: same camera,
same geometry, so one can be revealed over the other. Both fill the viewport like `object-fit: cover`. What they
show: an alpine lake seen from the near shore, 2 m above the water, a massif of rock and snow rising behind wooded shores, a farther range to its left, low banks of mist over the water, all of it mirrored in the lake: by night under a dense field of stars, the Milky Way and green aurora curtains with violet tops, their light on the snow and in the water, by day at dawn, the first sun warm on the summits while the forest and the lake are still in blue shade and thin clouds catch pink.

Don't shorten, "simplify" or re-derive the shaders: copy both files as they are. They need WebGL 2 and float render
targets (`EXT_color_buffer_float` or `EXT_color_buffer_half_float`); without them `bakePair` rejects and the page
falls back as described in M0.

## Layout — section by section
The page is two sections in a `<main>`, plus a fixed background (the Scene), a fixed nav and, during the intro, a
fixed preloader. Layers, bottom to top: Scene (z 0) → sections (z 1) → preloader (z 4) → nav (z 5). The body
background is night. Elements are anchored to the top or the bottom of their section as noted, so the layout holds on
screens shorter or taller than 900. Everything with a `data-reveal` attribute starts at `opacity: 0` (global CSS); the
intro and the scroll reveal it.

### 1. Scene (fixed background)
- A `position: fixed; inset: 0` layer, `pointer-events: none`, `overflow: hidden`, night background, holding, in order:
  the night picture, the day picture, the glow, the shade, the tiles, and a hidden unit probe. Both pictures
  `position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover`.
- The day picture is masked by a CSS variable `--sun` (0 → 1, set on the Scene root by the intro):
  `mask-image: linear-gradient(to bottom, #000 calc(var(--sun) * 160% - 60%), transparent calc(var(--sun) * 160%))`.
  At 0 it's invisible; as `--sun` rises, a soft edge sweeps down the screen, so the top turns to day first.
- Glow: `inset: 0`, `opacity: 0`,
  `radial-gradient(ellipse 55% 38% at 50% 22%, glow-core 0%, glow-edge 40%, transparent 75%)`,
  `mix-blend-mode: screen`.
- Shade: `inset: 0`, background shade (15% black), over both pictures.
- Tiles: a grid of white squares covering the viewport, all `opacity: 0` (behaviour: M5). Tile size 180 desktop
  (8 × 5 at 1440 × 900), 104 mobile; columns `ceil(width / size)`, rows `ceil(height / size)`, from the top left.
  Round each tile's edges to whole pixels (left = `round(col × size)`, width = `round((col + 1) × size) − left`, same
  for rows) so neighbours meet without hairline seams.
- The Scene root starts at `opacity: 0` and fades to 1 (`transition: opacity 0.6s ease-out`) when the preloader's
  images are in (with reduced motion or a failed load: when the day picture is in, or at once).

### 2. Navigation (fixed, top)
- A row at top 28, left 28, right 28, height 43, `display: flex; justify-content: space-between;
  align-items: flex-start`, `data-reveal="nav"`. The row has `pointer-events: none` and its three children `auto`, so
  the empty parts of the row don't block clicks on the page below.
- Left: the brand's name "hush" as text (Brand style), a link to `#top` with `aria-label="hush home"`:
  height 26, `margin-top: 9` (top at y 37), `white-space: nowrap`. White on the picture, graphite over section 2
  (color, 300 ms, `cubic-bezier(0.22, 1, 0.36, 1)`).
- Centre: a glass pill, absolutely centred (`left: 50%; translateX(-50%)`), top 0, height 43, padding 0 24, gap 31,
  background glass, `backdrop-filter: blur(14px)`, radius 100, holding five white links in the body style: Sleep, Evenings, Science, Stories, Journal.
  Links go to `#`.
- Right: "Start free trial" + a round arrow button, side by side with no gap, height 39, `margin-top: 2` (top at y
  30). The label is a pill, padding 0 16, body style; the arrow button is a 39 × 39 circle holding the up-right arrow
  icon (11.85 × 11.85).
- Theme: `data-theme="dark"` on the picture (white name; label and circle white with ink text and arrow), `"light"`
  over section 2 (graphite name; label and circle sky with white text and arrow). Colors transition 300 ms,
  `cubic-bezier(0.22, 1, 0.36, 1)`. The pill keeps its glass and white text in both themes.
- Mobile: the row sits at top 20, left and right 20; the pill is hidden.
- States: links go to opacity 0.6 on hover; the button scales to 1.03. 200 ms, `cubic-bezier(0.22, 1, 0.36, 1)`.

### 3. Hero (section 1, `id="top"`)
- `position: relative; z-index: 1; height: 100svh` on desktop. Its background is transparent: the picture is the Scene.
- Headline: an `<h1 aria-label="Wake Lighter Than Yesterday">` at left 28, top 170.55, `display: flex;
  flex-direction: column; gap: 32.35`, `white-space: nowrap`, `data-reveal="headline"`:
  - line 1: "Wake " + "Lighter" (the serif span), baseline at y 252.2;
  - line 2: "Than Yesterday", `padding-left: 117` (starts at x 145), baseline at y 366.2.
  Each line is a `display: block` span in the display-sans style, `aria-hidden`, with `data-line`. Every character
  (including the serif word's) is its own span with `data-char` and the inline style
  `display: inline-block; white-space: pre` (`Chars.tsx` renders them).
- Lead: a block at right 28, top 158, width 331, `data-reveal="lead"`, holding two body paragraphs, white:
  "Bad nights rarely come from too little time in bed." and "They come from a body that never winds down. Hush shows what your evenings do to your nights." (two lines each). Between them a gap of `2 × leading − 0.71 × size` (one empty line).
- The demo button: a row at right 28, top 281, width 331, holding a link (`display: inline-flex`,
  `data-reveal="demo"`, height 47, left-aligned in the row, so at x 1081): a white pill "Try a Night" (padding 0 18, ink
  text in the body style) and, touching it with no gap, a 47 × 47 white circle with the up-right arrow (11.85 × 11.85,
  ink). Links to `#`. Hover: scale 1.03, 200 ms.
- Lens card: see 4.
- Discover more: a link to `#clarity` at left 28, bottom 28, gap 12, `data-reveal="discover"`: a white pill 24 × 33
  (radius 100) holding "↓" (17.2, ink), then "Discover more" (white, Discover-more style). Add
  `html { scroll-behavior: smooth }` (`auto` under reduced motion).
- Mobile: the hero is a flex column in the page flow, `min-height: 100svh`, padding 110 20 20, items aligned left:
  headline (lines 48 / serif 58.5, line gap 13.5, line 2 indent 49), lead (full width, margin-top 28), the demo row
  (margin-top 24), the lens card (full width, margin-top 40), Discover more (margin-top 32). It grows taller than the
  screen when it needs to.

### 4. Lens card (in the hero)
- An `<aside>` at right 28, bottom 28.75, width 335 (top at about y 471 at 1440 × 900), `display: flex;
  flex-direction: column; gap: 28; padding: 24`, radius 28, background glass, `backdrop-filter: blur(20px)`,
  `data-reveal="card"`. It's anchored by its bottom.
- Header (column, gap 12): "What you can improve" (body style, white, trimmed at line-height 1.15); a 1 px rule
  (`border-top: 1px solid rule`); a row 28 high, `justify-content: space-between; align-items: flex-start`, holding
  on the left a group (`display: flex; gap: 8; align-items: flex-start`) of "01" (muted) and "Wind-down" (white,
  500), and on the right two 28 × 28 round buttons (gap 4, background glass-button, white left / right arrow icons,
  `aria-label` "Previous" / "Next", they do nothing yet; hover scale 1.08).
- Content (column, gap 20, centred): a 175.694 × 175.694 visual and the metrics.
  - The visual is one SVG (`viewBox="0 0 175.694 175.694"`): a disc (`circle` r 87.847, fill glass-button) and the
    ring: a `circle` at the same centre, r 85.29, no fill, `stroke-width: 5.12`, butt caps, rotated −90° about the
    centre so it starts at 12 o'clock and runs clockwise, stroked with a `linearGradient`
    (`gradientUnits="userSpaceOnUse"`, x1 87.8473 y1 0 → x2 19.1388 y2 27.334, blue → blue-deep). It's filled to 87%:
    `stroke-dasharray: (2π × 85.29 × 0.87) (2π × 85.29)`. Give the gradient
    `gradientTransform="rotate(90 87.847 87.847)"` to undo the circle's own −90° rotation: the ring is then lighter on
    the right and deeper down the left side and at its end near 11 o'clock. Over it, centred
    (`left/top: calc(50% + 0.4u)`, translated −50%), a column (gap 6.389): "87" and "Sleep Score" (white).
  - Metrics: a `<dl>`, column, gap 12.778, full width: Deep sleep +12%, REM +9%, Recovery +18%, each row `justify-content: space-between`, label
    white, value blue.
- Mobile: in the flow (`position: relative`), full width (`align-self: stretch`).

### 5. Section 2 — "From Restless to Rested" (`id="clarity"`)
- `position: relative; z-index: 1; height: max(100svh, 900u)`, color graphite. Its background is **transparent**: the
  white comes from the Scene's tiles, which have covered the picture by the time this section reaches the top (M5).
  Don't give it a background.
- Headline: an `<h2 aria-label="From Restless to Rested">` at left 28, top 172.55 (baselines at y 254.2 and
  368.2 from the section top), same structure and styles as the hero headline, `data-reveal="clarity-headline"`:
  line 1 "From " + "Restless" (serif), line 2 "to Rested" in sky, no indent.
- Paragraph: right 28, top 189, width 331, body style, graphite, trimmed, `data-reveal="clarity-text"`: "Hush turns heart rate, breathing, light and temperature into one understandable picture of your night. Instead of giving you more charts, it tells you the one thing to change this evening."
  (about five lines).
- Cards: a row at left 28, right 28, bottom 43, `display: flex; justify-content: space-between`, holding three cards,
  each in a wrapper `div` with `data-reveal="clarity-card"` and `flex: 0 1 calc(448 * var(--u)); min-width: 0` (see
  6). At 1440 the gaps are 20; on wider screens the cards keep their size and spread apart; on a page narrowed by a
  classic scrollbar they give up a few pixels instead of overflowing.
- Mobile: a flex column in the flow, `min-height: 100svh`, padding 110 20 20: headline (same sizes as the hero's,
  line gap 13.5, no indent), paragraph (full width, margin-top 28), cards stacked (column, gap 20, margin-top 40,
  `container-type: inline-size`), each card the full column width (wrappers `flex: none`).

### 6. Stat card
- `width: 100%` of its wrapper, height 403, `position: relative`. Everything inside is in card pixels `--cu`:
  `--cu: var(--u)` on desktop; on mobile `--cu: calc(100cqw / 448)` (the cards column is the size container), so the
  card fills the column and its contents scale with it.
- Background: an absolutely positioned SVG (`viewBox="0 0 448 403"`, `preserveAspectRatio="none"`, 100% × 100%) with
  this outline (28 corners, the top-right and bottom-left corners cut on a diagonal) and a gradient fill:
  ```
  M0 28C0 12.536 12.536 0 28 0H345.455C352.252 0 358.817 2.472 363.925 6.956L438.47 72.386
  C444.527 77.702 448 85.37 448 93.43V375C448 390.464 435.464 403 420 403H102.545
  C95.748 403 89.183 400.528 84.075 396.044L9.53 330.614C3.473 325.298 0 317.63 0 309.57V28Z
  ```
  Cards 1–2: `linearGradient` (userSpaceOnUse) x1 224 y1 0 → x2 224 y2 403, card-top → card-bottom, text graphite.
  Card 3: x1 224 y1 0 → x2 253.204 y2 400.872, blue → blue-pale, text white. Give each gradient a unique id (`useId`).
- Contents, all absolutely positioned and trimmed, all in the card's text color (graphite, or white on card 3): the
  value at left 28, top 34 (stat value style); the text at left 28, top 183, width 392 (stat text style, two lines);
  the index at right 28, bottom 28 (stat text size and tracking, line-height 1).
- Copy: "73%" / "of members fall asleep faster within two weeks of following their evening plan." / "01"; "3.4×" / "more deep sleep on nights that follow a wind-down than on nights that don’t." / "02"; "91%" / "wake up feeling rested after a month, and keep the habit without reminders." / "03" (the last is card 3).

### 7. Preloader (fixed, only during the intro)
- A `position: fixed; inset: 0; z-index: 4; pointer-events: none; aria-hidden` layer, unmounted when the intro has
  cleared the fog. Inside:
  - a scene wrapper (`opacity: 0` in CSS) holding the fog `<canvas>` (`inset: 0`, 100% × 100%) and the comp: a
    1920 × 1080 px `div` with `transform-origin: 0 0`, transformed to cover the viewport (M1), holding the hand;
  - the hand: an outer `div` (`position: absolute; left: 0; top: 0`, moved by a `transform` every frame) → an inner
    `div` 1084.6 × 886.2 comp px (`data-hand`, tweened by
    GSAP) → the hand image at 100% × 100%, plus the press shadow: a span at left 241.7, top 12.35, 98.4 × 173.7 comp
    px, `border-radius: 50%`, `rgba(0,0,0,0.88)`, `filter: blur(6.7px)`, `mix-blend-mode: soft-light`
    (`data-press`), after the image: it shades the finger pad where it presses the glass (it blends with the hand
    image only, since the hand is its own stacking context);
  - the counter, outside the scene wrapper so it shows from the first frame (at "00%" while the preloader's images
    load): a `<p data-counter>` centred (`left: 50%; translateX(-50%)`), its baseline 53 design px from the bottom
    (`bottom: calc(53 * var(--u))`, trimmed), white, counter style, `font-variant-numeric: tabular-nums`,
    `white-space: nowrap`: the character "[", a span (`inline-block`, width 3.35em, `text-align: center`) holding the
    percentage, and "]", with no spaces between them. The centred span keeps the brackets in place while the number
    changes: "19%" sits with wide gaps ("[ 19% ]"), "100%" with narrow ones. At least two digits: "00%", "04%", "19%".
  - a hidden `<svg><path d={PATH} /></svg>`, used for `getTotalLength()` and `getPointAtLength()`.
- Not rendered at all with reduced motion or when loading fails.

## Motion
All times in seconds.

### M0 · Loading
- The hand is fetched with byte progress (`loadImages`: a `ReadableStream` reader, bytes against `Content-Length`;
  without a `Content-Length`, count the finished file). The two pictures are drawn by `bakePair`, which reports its
  own progress 0 → 1 over both. Keep the total in a mutable object `{ loaded, ready, shown, expand }` (a ref in
  `Page`, passed to the preloader), with `loaded = (hand + 2 × pictures) / 3`, never going backwards.
- When the night picture and the hand are in: decode the night picture with `createImageBitmap` (for the fog), show
  both through object URLs, and start the preloader (M1).
- When both pictures and the hand are in, the day picture is decoded (`img.decode()`) and the three font faces have
  loaded, set `ready`. Wait for `document.fonts.load('400 1em "Geist"')`, `document.fonts.load('500 1em "Geist"')` and
  `document.fonts.load('italic 400 1em "Instrument Serif"')`, not `document.fonts.ready`, which can resolve before the
  fonts have started loading.
- No scrolling until the preloader has gone (`overflow: hidden` on `<html>`), and start at the top:
  `history.scrollRestoration = "manual"; scrollTo(0, 0)`.
- If anything fails (the hand, or no WebGL 2 or float textures for the pictures): log the error, skip the preloader,
  and reveal the page as with reduced motion.

### M1 · Preloader (the hard bit)
**Comp.** The preloader is laid out in a 1920 × 1080 comp fitted to the viewport like `object-fit: cover`:
`s = max(W / 1920, H / 1080)`, `ox = (W − 1920 s) / 2`, `oy = (H − 1080 s) / 2`; comp point (x, y) → screen
(`ox + s·x`, `oy + s·y`). The comp `div` gets `translate(ox, oy) scale(s)`. Recompute on resize.

**Fog.** The misted glass is a canvas at half the viewport's CSS size (it's all soft), over the Scene's sharp night
picture. Build its base once per size, in canvas px: the night picture cover-fitted to a box 3 × the blur radius
larger than the canvas on each side (so the blur has no soft edges at the screen's edges), blurred by 17.3 comp px
(× s × 0.5), then the fog tint, then a grain layer (half the pixels white at alpha 0.1) drawn through a 4.2 comp px
blur so it becomes a faint, even haze. Where the browser has no canvas `filter`
(`"filter" in CanvasRenderingContext2D.prototype` is false), blur by drawing the image at 1/12 size and scaling it
back up. Every frame: clear, draw the base, then cut the wiped spiral out of it with `destination-out`.

**Wipe.** The finger wipes along this spiral (comp px), with a round-capped stroke 300 wide:
```ts
const PATH =
  "M919.486 547.507C899.916 481.274 1030.31 451.248 1074.72 498.165C1090.28 514.612 1103.31 591.523 1019.5 625.5" +
  "C927 663 762.922 637.74 788.275 514.612C804.037 438.067 910.59 386.617 961.741 377.257" +
  "C1088.06 354.142 1125.09 413.127 1153 440.379C1230.39 515.943 1236.2 660.976 992.431 730.647" +
  "C831.999 776.5 631.999 620.5 754 448.5";
const CENTER = { x: 958, y: 555 };  // middle of the wiped patch: the origin of the expansion (M2)
const RES = 0.5;                    // fog canvas resolution
const length = svgPath.getTotalLength();

// every frame (w = the shared state; f = the comp fit; e = w.expand, 1 until M2)
const drawn = w.shown * length;
const p = svgPath.getPointAtLength(drawn);
hand.style.transform = `translate(${p.x - 276.9}px, ${p.y - 66.2}px)`; // keeps the finger pad on the stroke's head

ctx.setTransform(1, 0, 0, 1, 0, 0);
ctx.globalCompositeOperation = "source-over";
ctx.clearRect(0, 0, canvas.width, canvas.height);
ctx.drawImage(fogBase, 0, 0, canvas.width, canvas.height);
if (drawn > 0.5) {
  const k = f.s * e * RES;
  ctx.setTransform(k, 0, 0, k, (f.ox + f.s * CENTER.x * (1 - e)) * RES, (f.oy + f.s * CENTER.y * (1 - e)) * RES);
  ctx.globalCompositeOperation = "destination-out";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 300 * (0.35 + 0.65 * smoothstep(w.shown / 0.2)); // starts finger-sized, widens over the first 20%
  ctx.setLineDash([drawn, length + 1]);                            // only the part the finger has covered
  ctx.shadowColor = "#000";
  ctx.shadowBlur = 4.2 * 2 * k;                                    // a soft edge, like the glass's 4.2 px blur
  ctx.stroke(new Path2D(PATH));
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;
}
```
`smoothstep(t)` clamps t to 0–1 and returns `t² (3 − 2t)`. Reset the transform at the start of every frame, as above.
Skip drawing while the canvas has zero width or height. Start every frame by returning, without asking for the next
one, if the path element's ref is empty: React empties refs when the preloader unmounts, and a frame can land before
the effect's cleanup cancels the loop.

**Timing.**
- When the preloader starts: the scene wrapper fades from 0 to 1 over 0.6 s (`power1.out`), and the Scene's own fade
  (Layout → 1) runs at the same time. The hand (`data-hand`) rises from `y: 160` (comp px), opacity 0, to its place
  over 0.6 s, `power2.out`; the press shadow fades in over 0.3 s from 0.4 s.
- The wipe starts 0.2 s after the hand lands (0.8 s after the start). From there `shown` advances every frame by
  `speed × dt` (frame-time based, dt capped at 0.1 s), where speed ramps linearly from 0 to its full value
  `1 / 1.2` per second over 0.35 s. It never passes `loaded × 0.9` until everything is `ready`, then it may reach 1,
  and it never goes backwards. So a full wipe takes about 1.4 s when the pictures draw fast, and waits when they don't.
- The counter always shows `round(shown × 100)`, padded to two digits.
- When `ready` and `shown` reaches 1: call `onWiped` once. That's t = 0 for M2.

### M2 · Intro (from t = 0)
- 0.00: the hand drops out: `y` +900 comp px, 0.55 s, `power2.in`.
- 0.10: the counter fades to 0, 0.35 s, `power1.in`.
- 0.20: the nav blurs in: opacity 0 + `blur(8px)` → 1 + `blur(0)`, 0.5 s, `power2.out`.
- 0.30: the wiped patch expands: tween `expand` 1 → 7, 0.7 s, `power2.in` (it scales about CENTER and clears the
  whole screen). When it's done, unmount the preloader and allow scrolling.
- 0.75: the headline characters reveal left to right. Each goes from opacity 0, `blur(18px)`, `xPercent: -30` to
  normal, 0.8 s, `power2.out`, stagger 0.035 s. Both lines start together at 0.75, each with its own stagger. Set the
  `h1` itself to opacity 1 at 0.75.
- 1.30: the lead blurs in: opacity 0 + `blur(10px)` → 1 + `blur(0)`, 0.6 s, `power2.out`.
- 1.50: the demo link, same blur-in.
- 1.60: the glow fades in, 0.45 s, `power1.out`, then out again from 2.05, 0.9 s, `power1.inOut`.
- 1.75: the day picture: tween `--sun` on the Scene root 0 → 1, 1.1 s, `power2.inOut`.
- 1.90: the lens card: opacity 0, `blur(10px)`, `yPercent: 6` → normal, 0.7 s, `power2.out`.
- 1.95: Discover more, same blur-in as the lead.
- 2.10: the ring draws from 0 to 87%: tween a number 0 → 87 over 1.2 s, `power2.out`, setting the ring's
  `stroke-dasharray` to `(L × v / 100) L` (L = 2π × 85.29) on every update. Set it to 0 when the intro starts.
- Every blur-in ends with `clearProps: "filter"`, and the headline characters with `clearProps: "filter,transform"`.
  A leftover `filter: blur(0px)` makes the element a backdrop root, and the glass inside it (the nav pill, the lens
  card) stops blurring what's behind it.
- It plays once and isn't interrupted. Run it in its own effect, keyed only on "wiped", so state changes it causes
  (unmounting the preloader) don't revert it.

### M3 · Nav theme (scroll)
On every scroll (one `requestAnimationFrame` per burst of events) and resize: the nav is `light` once the tiles have
turned the screen white, i.e. when section 2's top is within 10% of the viewport height from the top
(`section.getBoundingClientRect().top <= innerHeight * 0.1`, the point where M5 finishes), `dark` otherwise. Switching
any earlier would put the white name and buttons on white.

### M4 · Section 2 reveal (scroll, once)
When section 2's top is within 10% of the viewport height from the top (`top <= innerHeight × 0.1`), play once:
- 0: set the `h2` to opacity 1; its characters reveal exactly like the hero headline (both lines together).
- 0.45: the paragraph, the same blur-in as the lead.
- Cards: those already on screen (`getBoundingClientRect().top < innerHeight`) rise in one after another at 0.6,
  0.8 and 1.0: opacity 0, `y: 40` (px) → 1, 0, 0.7 s, `power2.out`. A card still below the fold (on phones) gets an
  `IntersectionObserver` and rises the same way when it scrolls in. Disconnect the observers on cleanup.

### M5 · Picture-to-white tiles (scroll-linked)
As section 2 scrolls up, the tiles whiten in a fixed random order, so the picture dissolves into white:
```ts
// on scroll / resize (one rAF per burst)
const q = clamp(1 - section.getBoundingClientRect().top / innerHeight, 0, 1); // 0: section 2 enters, 1: at the top
tiles.forEach((el, i) => {
  const start = 0.2 + (0.55 * rank[i]) / (n - 1);   // rank = a seeded shuffle of 0 … n − 1
  el.style.opacity = String(clamp((q - start) / 0.15, 0, 1));
});
```
Use a deterministic shuffle, so the order is the same on every visit:
```ts
function order(n: number): number[] {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const ranks = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [ranks[i], ranks[j]] = [ranks[j], ranks[i]];
  }
  return ranks;
}
```
(and use `Math.max(1, n - 1)` as the divisor above). It's scrubbed: scrolling back up clears the tiles again. Rebuild
the grid on resize. This lives in `Scene.tsx`, which owns the tiles; give it a ref to section 2. Because the tiles sit
in the fixed Scene, below the content, the hero text scrolls away over them and section 2's content appears on white.

### Reduced motion (`prefers-reduced-motion: reduce`)
No preloader (don't render it), no night-to-day turn: wait for `ready`, then show the day picture directly
(`--sun: 1`), allow scrolling, and fade every `[data-reveal]` except the `clarity-…` ones in together over 0.4 s,
`power1.out`, without blur or stagger (the characters stay as they are). The ring shows 87%.
Section 2 fades in the same way when it reaches the top. The tiles stay, since they follow the user's own scrolling.

## Build order
1. Set up the project and install gsap.
2. Add the design tokens (`tokens.css`), the global styles and the fonts.
3. Add the given files (`scene.ts` and the content files) and check on a blank page that `bakePair` returns the two
   pictures.
4. Build the static layout of every section, desktop first: the Scene with the day picture showing (`--sun: 1`), the
   nav, the hero with the lens card, section 2 with the cards. Make everything visible while you do this.
5. Add the mobile layouts.
6. Add motion one behaviour at a time: M0 (loading), M1 (preloader), M2 (intro), M3 and M5 (scroll), M4 (section 2
   reveal). Then put the `data-reveal` hiding back.
7. Compare with this description section by section and fix the differences.
After each step: run the project and check it before going on.

## Done when
- [ ] At 1440 × 900 every element sits at the positions above: headline baselines at 252.2 and 366.2, the lead's cap
      top at 158 and x 1081, the demo button at 281, the lens card 28.75 from the bottom, Discover more 28 from the
      bottom; in section 2 the headline baselines at 254.2 and 368.2 and the cards 43 from the bottom.
- [ ] The two pictures show an alpine lake seen from the near shore, 2 m above the water, a massif of rock and snow rising behind wooded shores, a farther range to its left, low banks of mist over the water, all of it mirrored in the lake: by night under a dense field of stars, the Milky Way and green aurora curtains with violet tops, their light on the snow and in the water, by day at dawn, the first sun warm on the summits while the forest and the lake are still in blue shade and thin clouds catch pink, and line up exactly.
- [ ] At 1280 × 720, 1920 × 1080, 2560 × 1080, 768 × 1024 and 375 × 667 nothing is cut off or overlapping, and there's
      no horizontal scroll.
- [ ] Geist and Instrument Serif italic load (no fallback fonts visible).
- [ ] The preloader shows the night picture behind misted glass; the finger wipes a spiral clear as the counter runs
      to 100%; the hand drops away and the clear patch grows over the screen.
- [ ] The nav, the headline (letter by letter), the lead and the demo button blur in; a glow rises and the picture
      turns from night to day from the top down; the lens card rises in and its ring draws to 87%.
- [ ] Scrolling down whitens the picture tile by tile; section 2 reveals at the top on white, cards one after another;
      the nav turns to its light theme over section 2, and back when scrolling up.
- [ ] Reduced motion skips the preloader, the night-to-day turn and the blurs.
- [ ] No console errors.

## Make it yours
- **Copy and brand:** everything is in `src/content/hush.ts`: the name, the nav labels, both headlines and
  paragraphs, the lens card's title, score label and metrics, the three stat cards. Keep each headline to two short
  lines.
- **Colors:** `vars` in the content file sets the night background, the accent family (sky, blue, blue-deep,
  blue-pale) and the glow; the rest are in `tokens.css`.
- **The pictures:** the shaders in the content file render both moods; `uDay` is 0 for the night and 1 for the day,
  and the geometry is the same in both, so only light, sky and what glows may depend on it. Or use your own pair of
  images (one scene, two moods, the same size and framing): load them in place of `bakePair`.
- **Wipe feel:** the brush width (300), the sweep time (1.2 s) and the spiral `PATH` (any SVG path in the 1920 × 1080
  comp works; move `CENTER` to its middle).
