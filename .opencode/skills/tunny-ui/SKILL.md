---
name: tunny-ui
description: Use when changing Tunny Club's UI, layout, themes, responsive breakpoints, card sizing, corner panels, game/review/login screens, host controls, or /instructions on phone, tablet, desktop, or desktop-mode viewports.
---

# Tunny Club UI & Responsive Design

Read `DESIGN.md` at the repo root for the full design language, screen-size matrix, breakpoints, and verification checklist. Also respect the gameplay/versioning rules in `AGENTS.md`.

## Non-negotiable UI invariants

- **Keep the game on one viewport** (`100dvh`) with a stable action dock:
  - `.status-bar` has a fixed one-line height and a hidden placeholder when empty.
  - `.my-area` reserves hand + reserved-trump height.
  - Never let seating, cut, bidding, trump selection, card dealing, or status messages resize the board/footer.
- **Top bar**: brand + Hand number, admin-only Host controls (`tune` icon, primary yellow color), help, settings. No Bid chip, no Trump chip. Host controls only lives in the header; do not duplicate it in the dock or review scoreboard.
- **No top HUD**: `.table-slots` carries four corner panels:
  - top-left Points; top-right HCP (+ Pot);
  - bottom-left Round (Hand/Trick or State, Dealer, Declarer, Bid);
  - bottom-right Contract (Need, Made) — do not add a Trump row; trump is the center marker.
  - Bottom panels must keep `top: auto; bottom: 0` and ellipsize long values on narrow phones.
- **Flow actions**: Start phases (Assign Seats, Determine Dealer, Start Game, Redeal) in centered `.center-flow-action`; Ask/Play Trump and Take Over in `.t-slot-action` under the You/South seat.
- **Portrait card scaling**: use the container-query formula on `.table-slots` from `DESIGN.md`; keep compact portrait (`max-height: 760px`) overrides (`--bid-h: 102px; --slot-label-h: 16px`) and the tall-mode `--slot-card-font: calc(7.3 * var(--u))` override on `.t-slot`.
- **Tall / desktop-site scaling**: `@media (min-width: 900px) and (max-aspect-ratio: 7/10)` with `--u: min(1vw, 0.449dvh)` (vh fallback), in both `frontend/src/index.css` and `backend/src/instructions.js`. Do not revert to `3/5`.
- **Preserve card faces** (`.pc` / `.mini-card`), gameplay state machine, socket events, scoring, and bots unless explicitly asked.
- **Do not commit, push, or merge** unless asked; bump versions only via `node bump-version.mjs` (never state or hand-write a version number).

## Verification

- Run `cd frontend && npm test` (16/16 screens) and `CI=true npm run build`.
- Run `cd backend && npm test` when backend files change.
- Check the viewport matrix in `DESIGN.md` with DOM rect overlap checks (`slot-stats` vs `t-slot`, `bidding-board` vs `t-slot-card`) and ensure no horizontal/vertical page overflow.
- Also verify dock/felt heights stay constant across waiting → seated → cut → bidding → trump → playing.
