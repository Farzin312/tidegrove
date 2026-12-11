---
name: tidegrove-visual-craft
description: Enforce Tidegrove flat editorial-storybook UI with zero CSS gradients or comic borders. Use when editing Tidegrove stylesheets, shells, drawers, or responsive layouts. Skip when editing backend domain, storage, or MCP logic.
---

**Use when:** authoring or editing any Tidegrove stylesheet, layout, shell navigation, drawer, card, HUD overlay, or responsive breakpoint across any page (`/world`, `/`, `/branches`, `/forecast`, `/resurface`, `/studio`, `/market`, `/gate`, `/login`, `/register`).

**Skip when:** editing pure backend logic (`src/domain/`, `src/storage/`, `src/mcp/`), tests, or non-visual data contracts.

## Non-Negotiable Visual Laws

1. **Flat Architectural Surfaces Only (Zero Gradients):** Never use `linear-gradient`, `radial-gradient`, `repeating-linear-gradient`, or `conic-gradient` in UI chrome, cards, drawers, auth stages, or buttons. Depth comes from solid paper-step luminance (`--color-bg` -> `--color-surface` -> `--color-surface-sunk`), crisp `1px` hairlines (`--border-soft`), and whisper-soft diffused shadows (`--shadow-card`, `--shadow-hud`).
2. **No Cartoon / AI-Slop Chrome:** Never use thick `2px solid` black comic outlines (`--border-ink`), offset comic drop-shadows (`0 4px 0 0`), tilted `rotate(-1.2deg)` stickers, bubbly display fonts on small UI controls, or nested pills-inside-pills.
3. **Typography Discipline:** Use `--font-display` (Fraunces, optical serif) strictly for headings and poetic moments, `--font-body` (Nunito) for all controls/tabs/body, and `--font-mono` (JetBrains Mono) for MCP traces and numeric readouts (`tabular-nums`).
4. **One Clean Layer Over 3D:** Over `/world`, use flat matte smoked-walnut surfaces (`--color-hud-surface` + `1px` warm hairline) with WCAG AAA contrast. Never stack more than one compact bottom bar + one transient inspection plate; keep >= 85% of the 3D canvas unobstructed.
5. **Bespoke Art Over Generic Wireframes:** Primary HUD and world emblems use native transparent RGBA WebP assets (`public/art/*.webp`, verified `alpha=0` background corners). Structural utility glyphs stay minimal `1.5px` stroke.
6. **Responsive Across All Real Screens:** Verify zero horizontal overflow, zero right-edge icon clipping, zero FAB overlap, and `>= 44px` touch targets at `390x844` (phone), `768x1024` (tablet), `1024x768` (split pane), and `1440x900` (desktop).

## References & Automated Gate

- Detailed anti-slop rubric and proven token recipes: [anti-slop-rubric.md](references/anti-slop-rubric.md)
- Breakpoint matrix, shell budgets, and drawer rules: [responsive-standards.md](references/responsive-standards.md)
- Always run `npm run check:ui` (deterministic visual-standards gate) and inspect live desktop + mobile screenshots before reporting visual work complete.
