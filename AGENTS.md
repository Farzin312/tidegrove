# AGENTS.md

<!-- waypost:begin -->
## Waypost Contract

- Run `waypost context --changed` to orient and resume work.
- Use `waypost spec --component ID` and `waypost history` for contracts and their changes.
- Inspect architecture with `waypost graph` and reconcile policy with `waypost sync --apply`.
- Run `waypost skills` before creating or changing skills or repo agents.
- Run `waypost verify` before reporting completion. Policy lives in `.waypost.yaml` and `.waypost.lock`.
<!-- waypost:end -->

## Asterweave story and lesson work

Query a chapter with `npm run --silent story -- --chapter stars --json` or a realm with `npm run --silent story -- --realm 'Matter & light' --json`. Inspect the entry conditions, earlier skills, choices and consequences before extending a story. Edit the playable sources. Regenerate docs/08-starfall-story.md and docs/09-atlas-stories.md with `npm run story:write` and review the diff. Both references contain spoilers.

Use the asterweave-lesson-review skill for problems, examples, grading and feedback. Run `npm run check:lessons` for lesson coverage and story drift. Use synthetic accounts, isolated databases and a mocked draft provider for verification. Keep classroom stories separate from campaign credit and public story references.

## Asterweave scene and reading editions

Read [the illustrated story](docs/story.html) for the human edition. Use scoped JSON for editing and the Markdown for a chapter diff. Never edit generated editions directly. Run `npm run scenes:fix` to refresh all editions and the Adventure stylesheet imports, then review the diff. Run `npm run check:scenes` before handoff.

Use asterweave-scene-review for changes crossing island, live guide, illustration, encounter and return. Compare a scope with `npm run --silent scenes -- --scene pier --json`. Give sanitised before and after evidence to the independent scene-continuity and visual-critic roles when a transition needs review. The author fixes issues and adds regression coverage. Keep these roles portable across models.
