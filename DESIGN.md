# Tunny Club — Design Language & Responsive UI Guide

This is the reference for UI/UX work in `frontend/` and the `/instructions` page.
Keep gameplay rules, socket events, and card-face rendering (`.pc` / `.mini-card`) untouched unless the task explicitly asks for them.

## Design language

- **Themes**
  - `classic` (default): green felt + gold accents, applied through `:root[data-theme="classic"]`.
  - `club`: Tunny Club dark blue/slate theme.
  - Stored in `localStorage` key `tunny_theme`; theme pills appear on the Join panel and Settings modal.
- **Typography**
  - UI: `Plus Jakarta Sans`.
  - Numerals/scores/card ranks: `JetBrains Mono`.
  - Icons: `Material Symbols Outlined`.
  - Keep card faces rendered by `.pc` / `.mini-card`; do not redesign the card face styles.
- **Surfaces**
  - Glass/dark panels, subtle 1px outlines, rounded corners (`8–16px`; scaled in desktop-mode), primary action color `var(--primary)`.
  - Keep text contrast strong in both themes; classic gold buttons need explicit dark text contrast.
- **Motion**
  - Only short background/border transitions (~120ms). Avoid animations or layout changes that resize/reposition the board, footer, or status bar between states.
- **Copy**
  - Keep UI copy short and direct.
  - Status bar messages: `Reconnecting…`, `{name} timed out`, `{name} needs you`, `{name} has no cards left`, `All trumps in one team — redeal`.
  - Home screen HCP explanation uses the title **High-Card Points (HCP)** and lists point values in the body.

## Screen-size matrix

Use these viewports for responsive checks (Orca browser or equivalent):

| Viewport | Device / mode | DPR |
|---|---|---|
| 393×644 | Pixel 4a, tight Chrome UI | 2.75 |
| 393×755 | Pixel 4a, larger Chrome viewport | 2.75 |
| 393×851 | Pixel 4a full screen | 2.75 |
| 412×916 | Pixel 9a | 2.625 |
| 600×960 | Small tablet portrait | 1.5 |
| 768×1024 | Tablet portrait | 1.5 |
| 800×1280 | Galaxy Tab A9 portrait | 1.5 |
| 844×390 | Small phone landscape | 2 |
| 1280×800 | Galaxy Tab A9 landscape | 1.5 |
| 980×1544 | Phone desktop-site / tight tall viewport | 1 |
| 980×2182 | Desktop-mode phone, tall | 1 |
| 1440×900 | Desktop landscape | 1 |

## Responsive architecture

### Game shell

- `.game-shell` uses `height: 100vh; height: 100dvh; min-height: 0; overflow: hidden;` so the game fits one visible viewport.
- Structure: top bar → game board (`.table-felt`) → action dock (`.action-dock`) → site footer.
- Header (`renderTopBar`):
  - Brand + Hand number (Hand number hidden below `640px`).
  - Admin-only **Host controls** button with `tune` icon and yellow/primary coloring.
  - Help (`/instructions`) and Settings icon buttons.
  - No `Bid` chip and no `Trump` chip in the top bar; these were intentionally removed as redundant.
- Host controls has one entry point in the header for game and review screens. Do not add dock/review duplicates.

### Fixed-height action dock (no flicker)

- `.status-bar` is always rendered with a **fixed one-line height** for the active layout and a hidden placeholder when there is no message. Messages are single-line and ellipsized.
- `.my-area` reserves the full hand/trump-reserved height at all times so dealing cards or showing the reserved trump card does not resize the board.
- The dock no longer contains flow buttons; the layout must remain stable when:
  - seats are assigned,
  - dealer is determined,
  - the hand moves between cut → bidding → trump selection → playing,
  - status messages appear/change.
- When changing dock styles, verify `.table-felt` and `.action-dock` bounding heights stay identical across those states (measured via `getBoundingClientRect()`).

### Centered / seat actions

- **Start-flow actions** (Assign Seats, Determine Dealer, Start Game, Redeal) render centered in `.center-flow-action` inside `.table-slots`.
  - Determine Dealer stays at the same board center as Assign Seats / Start Game.
  - Do not shift it to the player-name line.
- **Ask Trump / Play Trump / Take Over** render in `.t-slot-action` centered under the You/south seat card area.

### Corner panels (no top HUD)

The game board has no separate top HUD row and no floating info chips. Four panels overlay the empty corners of `.table-slots`:

| Position | Panel | Content |
|---|---|---|
| Top-left | Points | N+S / E+W match points |
| Top-right | HCP | N+S / E+W hand HCP + `Pot` during play |
| Bottom-left | Round | `Hand {n} · T{trick}/6` (or `State` when not playing), Dealer, Declarer, Bid |
| Bottom-right | Contract | Need, Made |

- Do **not** include a Trump row in Contract; trump is shown by the center table marker when revealed.
- Panels are `.slot-stats` elements positioned absolutely inside `.table-slots` (`top`/`bottom` corners).
- On narrow phones, bottom panels use `max-width: calc(50% - 44px)` and ellipsized values so they clear the South seat/label.
- On wide layouts (`min-width: 600px` and `min-height: 561px`), bottom info panels are wider (`min-width: clamp(128px, 16vh, 200px)`); top panels use `clamp(84px, 11vh, 140px)`.
- `.slot-info-*` must override the shared `.table-slots > .slot-stats { top: 0 }` with `top: auto; bottom: 0;` (this was a previous bug where panels stretched full height).

### Portrait slot-card scaling

Seat/slot cards (`.t-slot-card`, `.t-slot-bid`) must scale to fit available `.table-slots` space around the center action area and corner panels.

- `.table-slots` is a size container in portrait:
  ```css
  @media (orientation: portrait) {
    .game-shell .table-slots {
      max-width: 100%;
      container-type: size;
      --bid-w: 140px;
      --bid-h: 125px;
      --slot-label-h: calc(clamp(10px, 1.35dvh, 17px) * 1.3 + clamp(1px, 0.35dvh, 5px) * 2 + 2px);
    }
    .game-shell .t-slot {
      --slot-card-font: clamp(15px, min(
        calc((100cqw - var(--bid-w) - 12px) * 0.166667),
        calc((50cqh - var(--bid-h) * 0.5 - var(--slot-label-h) - 6px) * 0.236407)
      ), 58px);
    }
  }
  ```
- At `min-width: 769px`, `--bid-w` becomes `160px`.
- Compact portrait (`max-height: 760px`) uses `--bid-h: 102px; --slot-label-h: 16px;` and smaller labels/markers/bid board.
- The base formula is calibrated so cards fill the table without overlapping the bidding board, labels, or corner panels.
- Keep `--slot-card-font` on `.t-slot` in these rules; do not reintroduce the old fixed compact clamp.

### Tall / desktop-mode scaling

For large-height portrait screens and phone desktop-site mode, use the 7/10 boundary:

```css
@media (min-width: 900px) and (max-aspect-ratio: 7/10) {
  :root {
    --u: min(1vw, 0.449vh);
    --u: min(1vw, 0.449dvh);
  }
}
```

- Use `calc(N * var(--u))` for scaled dimensions/fonts/padding in that block.
- `dvh` is required so real mobile Chrome toolbars (dynamic viewport) limit the scale; `vh` is the fallback.
- Do **not** narrow this back to `3/5`: phones in desktop-site mode or tight browser chrome can sit around aspect ratio ~0.61–0.64; the 7/10 threshold catches them and prevents breakpoint flips.
- The same 7/10 rule is used in `backend/src/instructions.js`.
- In tall mode, `.t-slot` must explicitly set `--slot-card-font: calc(7.3 * var(--u))`; do not leave a `var(--u)` rule inside the compact media block (a previous bug from misplaced CSS).
- Tabs/surfaces verified in tall mode: game screen, hand review, host controls modal, login/home, `/instructions`.

### Other layout rules

- **Hand cards** stay in a single row (`.hand-row` flex nowrap / horizontal overflow if ever needed).
- **Bidding board** overlaps safely inside `.table-slots`; in compact portrait it is centered and uses smaller controls.
- **Review screen** content is top-aligned under the header in tall layouts; review table columns: `Trick | Team Totals | N | S | E | W`.
- **Settings modal** is centered on all sizes.
- **Login/home** stacks panels on mobile and uses two columns at `min-width: 1024px`; desktop-mode tall viewport is scaled and top-aligned under the header.
- **Short landscape** (`max-height: 560px`) uses compact topbar/dock/trick info and height-based card sizing; do not apply portrait container sizing there.

## CSS / implementation checklist

Before finishing UI work, verify:

1. `cd frontend && npm test` → 16/16 screens mount clean.
2. `cd frontend && CI=true npm run build` → no errors.
3. `cd backend && npm test` → all backend tests pass (currently 144).
4. Responsive DOM audit across the screen matrix:
   - no `.table-slots > .slot-stats` overlap with `.t-slot` bounds,
   - no `.bidding-board` overlap with `.t-slot-card`,
   - `documentElement.scrollWidth <= innerWidth` and `scrollHeight <= innerHeight` on game/review screens,
   - footer/dock heights identical across waiting → seated → cut → bidding → trump selection → playing.
5. Preserve the fixed status bar height and the no-top-HUD corner-panel layout.
6. Never use hand-computed absolute dates for versions; use `node bump-version.mjs` only.

## Files that own this behavior

- `frontend/src/App.js` — top bar, game board, corner panels, slot actions, start-flow actions, status bar, review/login/home markup.
- `frontend/src/index.css` — all layout, theme, responsive, container-query, and tall-mode rules.
- `backend/src/instructions.js` — static `/instructions` styling, including the 7/10 tall-mode media rule.
- `frontend/scripts/smoke-render.js` — render smoke coverage for all UI states.
