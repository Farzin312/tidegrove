# Tidegrove Responsive Layout & Shell Specification

## Required Verification Viewports

| Breakpoint | Width × Height | Target Context | Shell & Layout Law |
| :--- | :--- | :--- | :--- |
| Phone | `390 × 844` | iOS / Android mobile | Top bar: Brand + Wallet + Gate/Account (<= 4 controls). Bottom fixed 5-item primary dock (`44px+` targets). `/world` HUD shows compact top bar + 4 spell medallions; touch pad appears ONLY on active touch. |
| Tablet / Narrow Split | `768 × 1024` | iPad / narrow IDE preview | Header stays single-row with zero clipping; secondary rooms tuck into a clean Rooms switcher or compact labels; no desktop thumbstick ever appears when pointer is fine. |
| Split Desktop | `1024 × 768` | Half-screen desktop / T3 right preview | Primary nav (5 clean destinations) + compact tools fit with >= 16px breathing room on both edges; zero clipped icons. |
| Full Desktop | `1440 × 900` | Standard desktop | Full spacious editorial layout (`max-width: 1180px` on 2D rooms); `/world` gives >= 88% canvas area to the 3D island. |

## Header Navigation Budget

- Keep top-level primary rooms focused and scannable (**5 core rooms**: `Sanctuary` (`/world`), `Meadow` (`/`), `Canopy` (`/branches`), `Dew` (`/resurface`), `Studio` (`/studio`)) plus a clean **More / Atlas** popover or compact links for `Sky Lab` (`/forecast`), `Stall` (`/market`), and `Gate` (`/gate`) — OR keep all links compact with zero right-edge overflow at `1024px`. Never clip or crowd the right edge.
- Hide the floating `.gardener-fab` on `/world` (where `Ask MCP` and companions live directly inside the 3D world and HUD) so nothing clashes with the bottom-right corner.

## Drawer Ergonomics

- Drawers (`JournalDrawer`) slide smoothly from the right on desktop (`width: min(480px, 100vw - 32px)`) and rise as clean bottom sheets on phone (`max-height: 90dvh`), with flat warm linen background (`--color-surface`), `1px` architectural border, zero gradients, and clean internal padding (`20px`–`24px`).
