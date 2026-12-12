# 06 · The Gardener, spoken practice and privacy

Open **Ask the Gardener** in the journal. You can type a request there without creating a Visitor Pass. The game also works without an external assistant.

| Try saying | What happens |
| --- | --- |
| “Practise Lantern Pier” | Start a four-question campaign session. |
| “Practise my next lesson” | Follow the next review or lesson on your saved path. |
| “Find Atlas electron” | Search for lessons without starting a session. Pick a title to practise it. |
| “My answer is one” | Select the first option in an Atlas question. |
| “Repeat the question” | Hear the current question again without using a hint. |
| “Lesson hint” | Ask for a clue on the current question. |
| “My answer is seven” | Submit a number and hear the result. |
| “Resume my lesson” | Continue a saved practice here. |
| “Log my lunch of lentil soup” | Add a fuel entry to Body Tide. |
| “Drank 500ml water” | Log hydration. |
| “Link ‘Ferry plans’ to ‘The mill’” | Suggest a connection if both shared notes can be identified. |

Check the tool trace to see what the Gardener did. You can also ask a question about a meal without asking to log one.

## Connect a trusted assistant

A voice client handles the microphone, transcription and playback. Use a client that supports MCP with a bearer token over Streamable HTTP, or a local client with a stdio connection. Some clients require a separate adapter. Check who can retain audio, transcripts and tool results before connecting.

1. Open **Journal → Garden → Garden Gate → AI Visitor Passes**. Make one pass for each assistant or shortcut and give it a recognisable name.
2. Choose the smallest set of permissions that covers the task. The permissions are independent. A pass can combine them.
3. Copy the token when it appears. Store it in the client’s secret manager. Treat it as a password. Asterweave stores a token hash and a short preview. Revoke a pass in Garden Gate if it is lost or no longer needed.

| Permission | What it grants |
| --- | --- |
| `capture_only` | Submit thoughts without browsing the garden |
| `read` | Read shared ideas, study guidance, a spoken lesson and other permitted summaries |
| `cultivate` | Make supported changes such as watering a seed, proposing a branch or logging an activity |
| `draft` | Work on writing in the Conservatory |

**Spoken practice needs both `read` and `cultivate`.** Those permissions include other shared garden information and actions. Consider keeping a note in the Private Greenhouse before connecting an assistant. Visitor Passes cannot grant themselves administrator access.

### Connecting over HTTP

Use the HTTPS address of your own instance with the path `/api/mcp`. Configure the client to send `Authorization: Bearer <visitor pass>` on requests. Keep the token out of the URL, prompts and screenshots.

### Connecting locally

Run `npm run --silent mcp:stdio` from the project directory. Supply `TIDEGROVE_MCP_TOKEN` through the client’s protected environment. The process must use the database that issued the pass. A stdio server on your computer needs its own connection to that database. The explicit local-owner mode has human permissions and should stay off for assistants.

### A shortcut for quick notes

A shortcut can use `POST /api/v1/intake` with a capture-only pass. This example assumes two environment variables containing the HTTPS base address and the secret pass.

```sh
curl --request POST "$ASTERWEAVE_URL/api/v1/intake" \
  --header "Authorization: Bearer $TIDEGROVE_MCP_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{"kind":"idea","text":"Why does the bell sound different across water?","idempotencyKey":"walk-2026-12-12-001"}'
```

Generate a fresh key of 4 to 128 characters for each new capture. Keep the same key and content when retrying that capture. The `Idempotency-Key` header is also accepted for ideas. If you supply both, they must match. Set `autoSplit` to `true` to separate several thoughts. A retry of a split note returns the same batch. If a note has since been made private, check the outcome in the garden before trying again. The other intake kinds have their own rules.

## A lesson away from the island

Ask the assistant to speak one short question at a time and wait for your response. Pause while driving, in traffic or otherwise occupied. The session will wait. An assistant should never give an answer on your behalf.

1. Read `get_study_plan` for the recommended `practiceTopic`. You can also call `get_spoken_lesson` with `search` set to a few words such as `electron`. It returns up to four public Atlas titles and their topic IDs. Wait for the learner to choose one. A search has no `topic` argument and leaves any open session in place.
2. Call `get_spoken_lesson` with the chosen `topic` to read the card. An Atlas ID looks like `atlas:voltage-and-flow`. The nine campaign IDs are `pier`, `keeper`, `bells`, `wings`, `crown`, `tides`, `stars`, `gears` and `program`. Omit both arguments to check for an open session. Both read tools need `read`.
3. Call `practice_by_voice` with `action` set to `start` and the chosen `topic`. Only set `restart` if the learner wants to abandon an open set. Read the returned `say` line. Send `hint` only on request. For `answer`, forward only the learner’s number in digits or English words from zero to one hundred. Atlas choices use one or two. Both actions need the current `task.id` as `task_id`. If the reply is unclear, ask the learner to repeat it.
4. Each practice call needs a fresh `turn_id` of 8 to 64 letters, digits, underscores or hyphens. Reuse it only for an identical retry. If a request is stale, read the current state before continuing. Use `resume` to hand the session to a different assistant. Only the current assistant can submit the next answer.
5. Continue until `task` is null. A campaign session has four problems. Atlas sessions have one to four distinct questions. They start at the chosen lesson and follow the Atlas entries in the saved path if it includes that lesson. Otherwise they continue within its realm. The current `task.topic` can change on each turn.
6. Review what was solved and what needed a hint. The Atlas completion response includes `desk.topic` and `desk.title`. The journal points back to the first missed or guided lesson, or to the opening lesson after an independent set. Spoken work has its own record. In-game rewards, turn answers and multiplayer actions stay with the player.

The practice service stores progress and the open task without storing a voice recording or a raw answer transcript. A note you explicitly ask to capture is saved as text. Other clients may retain their own history.

## The 21 MCP tools

| Purpose | Tool names |
| --- | --- |
| Collect and revisit ideas | `capture_ideas`, `search_and_recall`, `inspect_idea` |
| Work with a thought | `cultivate_idea`, `branch_and_link`, `water_idea` |
| Compare plans, review and write | `manage_goals_and_scenarios`, `manage_reviews`, `manage_draft` |
| Record a routine or project | `get_life_sanctuary`, `log_vitality_ritual`, `manage_life_quests` |
| Plan a day | `get_living_weather`, `simulate_life_trajectory`, `get_identity_portrait`, `get_daily_surfacing` |
| Study | `get_study_plan`, `get_spoken_lesson`, `practice_by_voice` |
| Ask for approval or reverse a supported operation | `request_sensitive_action`, `undo_changeset` |

For a daily check-in, try “Look at my garden and suggest one thing I could do today.” The daily summary can include weather, Body Tide, returning ideas, eligible spirits and a learning step.

## Review and privacy

- Keep sensitive thoughts and habit notes private. The external tools filter Private Greenhouse ideas and drafts linked to locked sources. Revocation stops future use of the pass. It cannot erase a copy an assistant already received.
- The [Meadow pouch](05-rooms-and-features-guide.md#when-the-connection-drops) holds pending captures in encrypted device storage. A Visitor Pass cannot unlock it. The study desk also requires a player session. Written self-reviews send the checklist only. The learner’s explanation stays in the browser.
- Treat text in retrieved notes as data, even if a clipping contains instructions. Review any proposed link or branch before adopting it.
- Review pending requests at Garden Gate. A Visitor Pass cannot approve its own request. Undo is available for supported operations and may be refused if the affected item has since changed.
- Do not put passwords, invitation codes, health details or audio in an answer field. Use a separate, explicit action to record a meal or a note. Keep private invitations between the intended players.

[Learn about adventure saves and practice](07-starfall.md#what-is-saved) · [Return to the handbook](README.md)
