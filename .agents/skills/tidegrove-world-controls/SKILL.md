---
name: tidegrove-world-controls
description: Govern Tidegrove 3D Sanctuary camera ergonomics, touch/PC controls, Wayfarer character studio, and real-life progression unlocks. Use when editing Three.js world scenes, avatar contracts, or archipelago travel. Skip when editing 2D rooms, auth routes, or SQLite migrations.
---

**Use when:** editing the 3D Three.js Sanctuary canvas, camera/input controls, Wayfarer character model or studio, multi-island archipelago switching, or world HUD interactions.

**Skip when:** editing non-3D pages, auth routes, or pure storage migrations.

## Non-Negotiable 3D World & Controls Laws

1. **Zero Permanent Cartoon Thumbstick on Desktop:** Never render a permanent white/gradient thumbstick widget on fine-pointer desktops — EVEN in narrow split panes (`< 820px` wide). Gate touch steering strictly on genuine touch pointers (`pointerType === "touch"` or `@media (hover: none) and (pointer: coarse)`), using a whisper-translucent dynamic touch ring that appears only while touching the movement zone.
2. **Instantaneous Keyboard & Mouse Fluidity:**
   - Clicking any HUD button must blur focus (or never swallow `WASD` / `Arrow` / `Space` / `E` / `R` / `1–4`) so keyboard controls stay alive immediately without clicking back into the canvas.
   - Normalize Mac trackpad smooth scroll, trackpad pinch (`wheel` with `ctrlKey`), and notched mouse wheels cleanly so zoom is silky and never jumps.
   - Never let camera auto-follow fight manual user orbit (`draggedAt` cooldown >= 4.0s; `R` key or camera-reset control cleanly restores home framing).
   - Provide a dedicated **Portrait Camera Mode** when the user opens the Wayfarer Character Studio so the camera smoothly glides close to face the Wayfarer in real time as they customize appearance, gear, and emotes.
3. **Real-Life Progression Integrity (Zero Fake Unlocks):**
   - Every Wayfarer prestige item, island biome unlock, growth stage, and Body Tide aura MUST derive deterministically from verified real-life actions (multi-day idea watering, 7-day Tidemark Body Tide, evidenced Learning Atlas mastery, honest habit tending / thorn composting, or completed Life Aims).
   - Never reward rapid button-mashing, fake clicks, or empty agent calls.
4. **Handcrafted Organic 3D Craft:** Never re-introduce `flatShading`, `IcosahedronGeometry`, or `ConeGeometry` low-poly primitives; preserve painterly textures, curved silhouettes, and 60fps cleanup hygiene (`disposeTree`, `pause-when-hidden`).

## References

- Input ergonomics, camera modes, and Wayfarer rig details: [controls-and-camera.md](references/controls-and-camera.md)
- Real-life unlock matrix & Multi-Island Archipelago connection to Idea Branch: [real-life-progression.md](references/real-life-progression.md)

For character, lighting and story transitions, use [asterweave-scene-review](../asterweave-scene-review/SKILL.md).
