---
name: tidegrove-visual-craft
description: Enforce Tidegrove flat editorial-storybook UI with zero CSS gradients or comic borders. Use when editing Tidegrove stylesheets, shells, drawers, or responsive layouts. Skip when editing backend domain, storage, or MCP logic.
---

**Use when:** authoring or editing any Tidegrove stylesheet, layout, shell navigation, drawer, card, HUD overlay, or responsive breakpoint across any page (`/world`, `/`, `/branches`, `/forecast`, `/resurface`, `/studio`, `/market`, `/gate`, `/login`, `/register`).

**Skip when:** editing pure backend logic (`src/domain/`, `src/storage/`, `src/mcp/`), tests, or non-visual data contracts.

## Non-Negotiable Visual Laws

1. **Heirloom Archival Parchment & Zero Gradients:** Never use `linear-gradient`, `radial-gradient`, `repeating-linear-gradient`, or `conic-gradient` in UI chrome, cards, drawers, auth stages, or buttons. All paper surfaces use Tidegrove's handmade seamless cotton-rag parchment textures (`--paper-texture` / `--paper-texture-deep` over `--color-bg` / `--color-surface`), antique letterpress double rules (`--border-double`), engraved inner bookplate frames (`--shadow-plate` / `--shadow-folio`), and iron-gall/sepia/brass ink tokens.
2. **No Generic SaaS or Cartoon Chrome:** Never use Shadcn segmented gray pill-bar tabs, rounded white Notion callout boxes with thick colored left stripes, flat developer progress bars, thick `2px solid` black comic outlines (`--border-ink`), offset comic drop-shadows (`0 4px 0 0`), or tilted stickers. Prefer classic editorial underlined chapter tabs, engraved Roman-numeral indices, and ruled ledger entries on open parchment.
3. **Typography Discipline:** Use `--font-display` (Fraunces optical display serif) for headings, wordmarks, Roman numerals, plate captions, and engraved labels; `--font-body` (Newsreader optical literary book serif with italic support) for all prose, journals, and reading; and `--font-mono` (JetBrains Mono) strictly for MCP traces and numeric readouts (`tabular-nums`).
4. **One Clean Layer Over 3D:** Over `/world`, use flat matte smoked-walnut surfaces (`--color-hud-surface` + `1px` warm hairline) with WCAG AAA contrast. Never stack more than one compact bottom bar + one transient inspection plate; keep >= 85% of the 3D canvas unobstructed.
5. **Bespoke Art Over Generic Wireframes:** Primary HUD and world emblems use native transparent RGBA WebP assets (`public/art/*.webp`, verified `alpha=0` background corners). Structural utility glyphs stay minimal `1.5px` stroke.
6. **Responsive Across All Real Screens:** Verify zero horizontal overflow, zero right-edge icon clipping, zero FAB overlap, and `>= 44px` touch targets at `390x844` (phone), `768x1024` (tablet), `1024x768` (split pane), and `1440x900` (desktop).

## References & Automated Gate

- Detailed anti-slop rubric and proven token recipes: [anti-slop-rubric.md](references/anti-slop-rubric.md)
- Breakpoint matrix, shell budgets, and drawer rules: [responsive-standards.md](references/responsive-standards.md)
- Always run `npm run check:ui` (deterministic visual-standards gate) and inspect live desktop + mobile screenshots before reporting visual work complete.

For character, lighting and story transitions, use [asterweave-scene-review](../asterweave-scene-review/SKILL.md).
