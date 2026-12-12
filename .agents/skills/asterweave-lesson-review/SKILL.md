---
name: asterweave-lesson-review
description: Check Asterweave problems, answers, hints, worked examples, pacing and feedback for accuracy, readability, fair grading and uncluttered presentation. Use when authoring, changing or auditing learning content or practice flows. Skip when changes affect only scenery, equipment art, storage or audio.
---

# Review a lesson as a learner

**Use when** an edit could change what a learner sees, submits, learns or earns in a trial, lesson, desk exercise, lab, dungeon, spoken set or shared game.

**Skip when** the change cannot affect teaching, grading or the way educational content is presented.

## Start with evidence

1. Run `npm run check:lessons` from the repository root. Check that the affected suites actually ran. For new generators, add them to the tests and sample every level, branch, smallest and largest valid input. Save a failing seed before fixing it.
2. For exported content, change the exporter or its reviewed corrections, regenerate and run `node scripts/export-atlas.mjs --check` with the matching source checkout available. Keep source IDs stable. Report when reproduction is unavailable.
3. For story changes, query the affected scope with `npm run --silent story -- --chapter stars --json` or `npm run --silent story -- --realm 'Matter & light' --json`. Check what is known at entry, what changes because the learner succeeds and how a replay or an out-of-order win reads. Refresh generated references with `npm run story:write` and check drift with `npm run story:check`.
4. Inspect every changed example. For bulk changes, also sample across subjects, question types, levels and edge cases. Record the item IDs and the coverage limit. A green check alone cannot establish that a question is true or fair.

## Solve it before looking at the key

- Read only the prompt, diagram, controls and information already taught. Write the expected answer, units, assumptions and an independent calculation. Then compare with the key, hint, explanation and actual grader. For choices, defend why each alternative fails.
- Ask one clear question at a time. Name the unknown, define new symbols and give every value needed. Distinguish the total from the amount still needed. For example, ask “How many spoons does the full jar hold?” when the answer is its capacity.
- Use short sentences and familiar verbs. Keep the character’s voice where it helps. Remove author notes, stray markup, broken escapes, accidental repetition and clues that simply state the answer. Read spoken prompts aloud without the diagram.
- Verify signs, fractions, exponents, subscripts, spacing, singulars, units and rounding. Say “Give your answer in seconds” if the box expects a number. Check that the notation shown can be typed or selected with the available controls. Keep program lines and leading binary zeros intact.
- Exercise correct alternatives and plausible wrong answers through the grader. Check unit conversions, precision boundaries, decimal commas, grouping, Unicode minus, scientific notation, zero, empty input and incomplete sequences when applicable. A format error should preserve the attempt.
- A correction should locate the first issue, explain why and show a way to check the result. Credit later steps that follow an earlier error. Accept equivalent methods. Keep open responses private and identify self-review honestly.
- Verify a small example, independent practice, a harder application and a return from memory. Try a hint, a miss, a fixed pace, another set and a reload. Check what changes in the saved schedule and what stays put. Never count a revealed answer as a fresh independent solve.
- For graded trials, inspect the response before submission. It must omit keys, future items, solution traces and other players’ answers. Use synthetic accounts and data.
- Story Studio books are take-home material. Preview and export intentionally include answers. Check independent copies, revocation, bookmarks and separation from campaign rewards. Solve generated questions yourself and verify that a learner can reach each answer from the scene. Exercise hosted drafts with a mocked provider, including stale sessions, duplicate requests, lost responses, credit limits and recovery on the right account.

## Explore and return

- Play a first visit, skip, voluntary explanation, independent practice and return. Check which story detail the learner changes by moving a control. Check boundary values and make sure the scene, units and explanation still agree. Keep old foundations reachable. Look for an unnecessary repeated introduction, an unrelated second problem or a story that ends the same way regardless of what the learner did.
- Run `npm run check:classroom -- http://127.0.0.1:PORT` on the same isolated setup as the scene review. Verify local PDF reading, missing pages, removed names staying out of prompts, skipped sections, independent playtest, closing and reopening the course. Check the teacher file against the source. Confirm that a class story never enters campaign or public editions.
- Exercise classroom MCP separately from garden access. Check that it offers only briefing and validation. Test unsupported material, disallowed models, private errors and a wrong answer that still passes schema validation. Require human review of facts, hints, character continuity and consequences before sharing.

## Read the screen

Apply the local visual skill for UI work. Check phone, tablet, split view and desktop with long text and enlarged type. Try keyboard and touch. Check a miss, a corrected step, a successful review and the next exercise. Keep the prompt, relevant units and next action easy to find. Offer working once on demand, avoid repeated banners, and keep feedback understandable without colour.

## Finish

Fix the source, add a regression test, rerun the affected flows and run `waypost verify`. Report what was checked automatically, what was independently solved, examples of fixes and any remaining uncertainties. Do not claim that passing tests demonstrate learning gains.

For character, lighting and story transitions, use [asterweave-scene-review](../asterweave-scene-review/SKILL.md).
