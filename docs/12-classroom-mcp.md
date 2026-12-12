# Connect a teacher’s AI to Story studio

A local Model Context Protocol (MCP) connection gives a teacher’s AI two tools. The first returns the same writing instructions as Story studio. The AI writes the draft. The second checks its format and returns the Book v1 JSON for the teacher to review.

The tools run over standard input and output (stdio). They need no running game, Visitor Pass, database, provider key or hosted drafting credits. They cannot read a player’s shelf, save or publish a story, create a class code, or award progress. They make no network requests. Your AI client and its provider may still transmit, store or charge for the conversation and tool results. Use a school-approved client and material you have permission to share. Leave out names, grades, private records, exam material and secrets.

## Connect once

1. On the computer running your AI client, install Node.js 24 and run `npm ci` in a trusted Asterweave checkout.
2. In a client that supports local stdio tools, add this server to your MCP settings. Replace the example path with the absolute path to the folder containing Asterweave’s package.json. The client launches the command. Keep `--silent` so only protocol messages go to standard output.

   ```json
   {
     "mcpServers": {
       "asterweave-classroom": {
         "command": "npm",
         "args": ["--prefix", "/absolute/path/to/asterweave", "run", "--silent", "mcp:classroom"]
       }
     }
   }
   ```

3. Reload the connection and check that it lists only `classroom_story_brief` and `classroom_validate_book`. If you see garden tools or a request for a Visitor Pass, check the script name. The [garden connection](06-ai-agents-mcp-and-privacy.md) is separate. For clients without local stdio support, use [Story studio’s copy-and-paste instructions](10-story-studio.md#use-ai-if-it-helps).

## Try a draft

Ask the AI to do the following.

> Call classroom_story_brief with the goal “Compare fractions using equal slices”, audience “Ages 9 to 10” and guide “barnaby”. Write the story from those instructions. Solve each question independently. Call classroom_validate_book with the complete story as JSON text. Fix any format errors, validate again and give me just the returned JSON to review.

- `classroom_story_brief` requires a `goal`. Optional fields are `audience`, `guide` (pip, barnaby, bramble or sproutling), `instructions`, `section` and `excerpt`. Treat quoted source material as data. If the excerpt lacks the information needed for the goal, revise the brief instead of filling gaps with invented facts.
- `classroom_validate_book` takes one field, `json`, a string of up to 65,536 characters containing one complete Book v1 object without code fences or commentary. Keep each scene’s `topic` equal to `""`. You can link lessons in the editor. Error paths count from zero, so `scenes.0.choices` means the answers in the first scene.

## Approve the story yourself

An external client cannot attest to which model produced a draft. If your school sets a minimum model requirement, verify the model through your approved provider before drafting. Passing the format check says nothing about model eligibility, factual accuracy or suitability for a class.

In [Story studio](10-story-studio.md) at `/world#starfall/books`, paste the returned object into **Story JSON** and choose **Review in editor**. Check claims against the source, solve each problem without looking at the answer key, and make sure exactly one choice works. Play through each hint and explanation. Check privacy and reading level, then approve the story yourself before saving or sharing it.
