---
name: asterweave-scene-review
description: Review how Asterweave characters, paintings, light, acting and player knowledge carry across the island, conversation, quest, battle and return. Use when changing scene transitions, character acting or environmental effects. Skip when editing standalone mechanics, static forms and grading.
---

# Direct and verify a connected scene

**Use when** illustrating, animating or staging a location, character or encounter, or changing the transition between playable scenes.

**Skip when** editing an isolated form, grading rule, controller mapping or storage. Use tidegrove-visual-craft for layout, tidegrove-world-controls for input and asterweave-lesson-review for learning.

## Before building

1. Identify what changed in the world, which character knows it, what the player already understands and what they can do next. Trace the preceding and following beat. Use `npm run --silent story -- --chapter keeper --json` or a scoped realm query. Compare the corresponding passage in `docs/story.html`.
2. Inspect the actual painting, the portrait, the rig from front and profile, and the last shot. Use `npm run --silent scenes -- --scene pier --json` for the art, cast, palette and water measurements. Keep a recognisable silhouette, age, body proportions, clothing, prop hand and expression. Change light, weather or costume for a reason the story establishes.
3. Pick one point of attention. Name the prop or action the player should remember. Example at Lantern Pier: an empty dock and bell, a reply across the water, then the siblings meeting. Keep the reunion hidden at entry. A replay or a classroom jump must make sense without revealing an unearned ending.

## Give each surface its own job

- **Exploration.** Use articulated, grounded 3D figures. Check breathing, eyes, head lead, hands, tool grip and tip, planted feet, turns, reverse walking, sprint, hop and recovery. Vary resting work by species. A companion follows, negotiates solids, settles and attends to an approach. Check changing equipment and appearance across island, mirror and battle.
- **Conversation.** Frame one live speaker. Let the visitor approach, notice, listen while the player types, think, reply, react gently to trouble and settle. Check a delayed reply after a guide switch, attribution, repeated lines, close/reopen and a failed request. Keep eyes, hands and prop in frame. A local illustrated fallback must work without WebGL.
- **Illustrations.** Compose the action in the painting. Keep a signed portrait beside dialogue on paper. Never put a live model, sticker, idle loop or podium over a painted quest. Draw an indispensable figure in the scene with matching perspective, contact shadow, ink, light and brush grain. Check the crop keeps the story clue. Reserve the largest changes for earned reveals.
- **Depth.** Foreground, middle distance and horizon should separate by light, scale and occlusion. Give movement a physical source. Trace visible water on the original image and test its projection after cover cropping. Keep reflections clear of land, furniture, faces and text. Wind carries foliage from branches to the ground. Fire, rain, clouds, insects and snow belong to specific places. Avoid moving the entire painting.
- **Learning.** Settle motion around questions and explanations. A reader can pause, see an earlier skill, practise without a clock and return. A social consequence may change the story. Never grade an opinion. Avoid simultaneous competing speakers or rewards.
- **Encounters.** Keep both actors, cast source and target visible through anticipation, release, contact and recovery. Check all spell families, shield, counter, defeat, victory, skip, sound off and reduced motion. Match the server snapshot, displayed result and health change. Test private companions and rivals separately. No solo gear advantage in shared play.
- **Return.** Check the changed scene, an early replay, a due review, a changed choice and reload. Test gallery and classroom routes independently. Verify quiet, reduced motion, low power, hidden tabs, context loss and teardown. Keep private plots indistinguishable.

## Direct an encounter

- Choose the shot from the learning action. A confrontation needs a clear eye line between two grounded figures. A machine needs a readable view along the shafts or signal path. Use the submitted tooth counts or instructions, including valid alternatives and failed tests. Trace input, transfer, output and consequence. Check that belt runs touch matching pulleys, a failed signal stays local and a working output visibly reaches its target. Reject a stock spell standing in for the learner’s work.
- Record both renderers independently. Wait for the requested renderer before acting. Capture the hand, the prompt, wind-up, release, first hit, recoil, any counter, recovery and the next choice. Compare poses and HP at contact against the settled result. A surviving opponent strikes a successful solo Ward, which blocks the hit. Check a miss, a final hit with no counter, consecutive turns, and a stalled frame. A completed review proves none of the earlier motion.
- Inspect 320×568, 521×640, 820×380 and wide desktop. Check both silhouettes, foot contact and reflections, the tip and target, tool clearance, damage attribution, legible labels and controls with a long wrong answer. Reject idle framing that hides action, unmotivated camera motion, a sudden crop under the folio and a reaction conveyed only by numbers. Verify a still pose in quiet mode and context loss during an exchange.
- Run `npm run check:encounter -- http://127.0.0.1:PORT` against an isolated, sign-in-required local test server with open synthetic registration and Playwright Chromium installed. Set `PLAYWRIGHT_MODULE` to its entry point if installed separately. This creates disposable accounts. Keep the captured sequence outside the repository. Inspect it alongside the measurements.

## Evidence and repair

1. Run `npm run check:scenes`. For derived file drift run `npm run scenes:fix`, inspect the diff and rerun. This rebuilds the style manifest and story references only. Resolve mismatched art, animation, prose and grading in source.
2. Exercise both a cold deep link and a lazy open, then reopen after a hot edit. Check 320, 390, 539×688, 768, 1024 and 1440 CSS pixels and enlarged text. Run the read-only expression in `scripts/inspect-scene.js` on the settled page. Require active CSS tokens, unclipped 44 px targets, a full Adventure dialog, clean frame edges and no colliding UI. Use only synthetic test data.
3. Compare stills with a sequence through a real interaction. Watch two idle cycles and transitions. A screenshot alone cannot establish timing, gaze or grounding. Report viewport, state, action, evidence and any coverage gaps. Recheck adjacent scenes after the fix.
4. For independent review assign the read-only scene-continuity role the before, during and after evidence. The visual-critic role checks layout. Keep the roles provider independent. Reviewers report findings. The implementer owns the fix and reproducer.
5. When a defect escapes, add its smallest failing fixture or measurement, repair the cause, run the checks again and review the visible result. Revise a rubric only for a repeatable judgment the checks cannot encode. Retire superseded instructions and keep one source of truth.
