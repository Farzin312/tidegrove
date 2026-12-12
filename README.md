# Asterweave

Barnaby has been saving a seat on the ferry for eleven winters. Tonight, someone across the lake has answered his bell.

Asterweave is a learning RPG set on Tidegrove. Walk to Lantern Pier, solve a problem for the ferryman and watch the island change. A private garden on the same island keeps your ideas, routines and projects.

## Play locally

Use Node.js 24 and npm. From a fresh checkout, run

```sh
npm ci
npm run dev -- --hostname 127.0.0.1
```

Open [Adventure](http://localhost:3000/world#starfall) to start the story or [the island](http://localhost:3000/world) to explore. Stay on the same hostname through registration and sign-in. A browser keeps separate sessions for `localhost` and `127.0.0.1`.

With no environment configuration, visitors share one local garden that starts empty. Keep this mode on a trusted computer. For a personal save, [create an account](http://localhost:3000/register) and choose a portrait, companion and reason for travelling. **Skip to account** keeps the starting choices. You can change them in **Journal → Play → Wayfarer**.

The [player handbook](docs/README.md) includes a [first visit](docs/02-how-to-play-tutorial.md) and a [full guide to Starfall](docs/07-starfall.md).

## Your first evening

1. Start **One bell too many**. Use **Learn first** for an example. Choose a turn-based battle or **Practice without combat**. Either route can finish the whole solo story.
2. Help the Bellkeeper reserve a seat. The two pier victories open **Dungeons → Ferry Works**. Choose a route, rebuild the skiff and use what you built to open its chest.
3. Open the **Remembering Tree**. A first win grows a leaf. Return to a skill from memory to grow a flower. Gather a ripe pear, bring it to **Root Cottage** and choose a guest for tea.

On the island, press **J** for the journal, **M** for the map or **?** for controls. Walk with the arrow keys or WASD, tap the ground or use the touch pad. Press **E** or tap the prompt to interact. Drag to orbit, pinch or scroll to zoom, and press **R** to recenter. **Journal → Island → Field guide** opens the illustrated tour.

## Choose a path

| Where to go | What you can do |
| --- | --- |
| [Adventure](http://localhost:3000/world#starfall) | Cross nine chapters from lantern arithmetic to a programmable signal tower. Equip relics, earn designs and build a bond with your familiar. |
| [Learning Atlas](http://localhost:3000/world#starfall/atlas) | Follow 31 illustrated stories covering 339 lessons and 4,823 trial questions. Choose an order, practise a topic or return for a scheduled review. |
| [Story studio](http://localhost:3000/world#starfall/books) | [Write a side story](docs/10-story-studio.md) or keep a class copy. Import a textbook, [connect your AI via MCP](docs/12-classroom-mcp.md) or use [optional hosted drafts](docs/11-hosted-drafting.md). Sign in for a private shelf. |
| [Study desk](http://localhost:3000/world#starfall/desk/why-electrons-dont-collapse/experiment) | Try 339 experiments and 2,651 exercises. Use a graph, test a formula, solve a linked problem or compare your explanation with a model. |
| [Dungeons](http://localhost:3000/world#starfall/dungeons) | Try both ferry routes, three story passages and 31 realm vaults. Carry the result of one lock into the next. |
| [Remembering Tree](http://localhost:3000/world#starfall/tree) | Revisit 348 skills, save a connection to a garden idea and trace each of 36 pears back to its source. |
| [Together](http://localhost:3000/world#starfall/together) | Invite one other signed-in player. Compare findings and solve a shared problem against three foes or repair three stations peacefully. |
| [Duels](http://localhost:3000/world#starfall/duels) | Set a difficulty, round count and clock for a private match with a friend. Answers are sealed while the round is open. |
| [Meadow](http://localhost:3000/) | Capture a thought, tend an idea or open the [garden rooms](docs/05-rooms-and-features-guide.md) for projects, reflection and everyday goals. |

The 3D island, voyages and arenas share a world. The Atlas tells its realm stories through paintings, characters and playable problems. Multiplayer is by private invitation. There is no public matchmaking or shared online overworld.

## Assistant access

Open **Ask the Gardener** to start a practice session, record a thought or log a meal. A connected voice client can read a question aloud and submit your spoken answer. Try “Practise my next lesson” or “Find Atlas electron”. All nine campaign skills and 339 Atlas lessons have resumable practice. After an Atlas set, the journal offers the study desk for the first lesson you missed or solved with help. Spoken practice has its own record. Progression rewards come from playing the game yourself.

For external clients, create a scoped Visitor Pass at [Garden Gate](http://localhost:3000/gate). Use Streamable HTTP at `/api/mcp` or run `npm run --silent mcp:stdio` with `TIDEGROVE_MCP_TOKEN` in the client’s protected environment. The local process must point to the database that issued the pass. See [MCP, shortcuts and privacy](docs/06-ai-agents-mcp-and-privacy.md) for scopes, assistant handoff and retry examples.

## Saves and the free invited beta

- Confirmed game actions are saved on the server. Check the result before leaving a turn. A live clock continues while you are away.
- If you lose connectivity while planting a thought in Meadow, check the [offline pouch](docs/05-rooms-and-features-guide.md#when-the-connection-drops). A pending thought is stored on that device until the server confirms it.
- Local SQLite uses `data/tidegrove.db` by default. Point `TIDEGROVE_DB_PATH` at a separate file for testing. The older `IDEA_BRANCH_DB_PATH` takes precedence. Back up the database before upgrading. The original single-player SQLite format is assigned to the local owner. Test an older file on a copy first.
- A garden JSON export covers garden material. Back up the database for account, adventure, multiplayer and practice records. Keep database files, credentials and invitation codes private.
- For a hosted pilot, use HTTPS, a dedicated persistent PostgreSQL database, `DATABASE_URL` and `TIDEGROVE_AUTH_MODE=required`. The application creates a `tidegrove` schema. Review [the environment example](.env.example) and [release checks](design/starfall-roadmap.md#before-widening-access) before inviting players.
- Registration is open unless `TIDEGROVE_BETA_KEY` is set. Use a private random key of at least 32 characters on the server and in the trusted operator shell. Setting the key also requires sign-in, including on SQLite. Run `npm run --silent invite -- player@example.org` and share the result privately with that player. Codes are email-bound and expire in seven days. Rotating the key invalidates outstanding invitations. Existing accounts can still sign in.
- The pilot has no payment flow. See [the release plan](design/starfall-roadmap.md) for playtesting, hosting and future membership options.

## Development

The Next.js App Router lives in `src/app`. The game and garden views are under `src/components`. Shared types and pure rules live in `src/contracts`. Web routes and MCP tools call `src/domain` for grading, permissions and changes to saved state. `src/storage` provides SQLite and PostgreSQL, and `src/mcp` contains the assistant tools.

The game ships a reviewed Atlas snapshot with 4,823 trial questions and 2,650 desk exercises. Asterweave adds a linked heat pump problem. The 7,474 items include 6,796 automatically checked problems and 678 written self-reviews. Another 1,036 experiment stages use readings and checks derived from the original models. Playing needs no connection to the source project. To compare the snapshot with a local Learning Atlas checkout, run `node scripts/export-atlas.mjs --check --source /path/to/learning-atlas`. See [extending the curriculum](design/starfall-roadmap.md#extending-the-curriculum) for assessment and story coverage.

Read the generated [campaign](docs/08-starfall-story.md) and [Atlas](docs/09-atlas-stories.md) references, or query just one part with `npm run --silent story -- --chapter stars --json`. For a realm, use `npm run --silent story -- --realm 'Matter & light' --json`. Update the playable sources first. Regenerate the references with `npm run story:write`.

Run the project checks in a development environment with isolated test data.

```sh
npm run check:lessons
npm run typecheck
npm run lint
npm test
npm run check:ui
npm run build
```

With Waypost and Waypost UI installed, run `waypost graph --check-boundaries`, `npm run ui:static` and `waypost verify --all`. Use `npm run ui:probe` against a local server on port 3000 for layout and accessibility snapshots.

### Release workflow

Open [the VS Code workspace](Asterweave.code-workspace). Work in `dev` or merge focused feature branches into it. Promote a verified revision to `staging`, check the release build, then promote the same revision to `main`. Keep production saves separate from previews. [Read the illustrated story](docs/story.html) offline or use `/story` on the server.

For a live encounter check, run the production build with a new local database, no `DATABASE_URL` or invitation key, and `TIDEGROVE_AUTH_MODE=required`. Set `IDEA_BRANCH_DB_PATH` to a disposable absolute filename. Run `npm run check:encounter -- http://127.0.0.1:3000` with Playwright Chromium available. Set `PLAYWRIGHT_MODULE` to the Playwright entry file if installed separately. The check creates two synthetic accounts, plays a real Ward in each renderer, checks recovery after a miss, tests the gearbox and signal tower, and writes the frames to a temporary directory. Follow the [scene review](.agents/skills/asterweave-scene-review/SKILL.md) for the visual checks.
