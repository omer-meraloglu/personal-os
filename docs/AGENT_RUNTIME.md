# Agent execution

## Run a delegated task

1. Open Agents → Studio. Create a manager or choose the starter team.
2. In Runs, select the manager and Ollama. Select an installed local model. For an external manager or worker, first enable Local + subscriptions in Models, install and sign into the relevant CLI, and return to Runs.
3. Enable **Manager creates specialists**. Select the allowed worker providers and set the maximum team size. Include a reviewer or allow a single requested revision if needed.
4. Provide the source text directly. Review each request. Stop run cancels active calls. Pause after current calls holds the next handoff so you can add direction. A paused run still has a deadline.
5. Review the final answer against the worker results. Use a report in a fresh assignment to correct or recover work. Check the editable prompt for truncation before submitting.

Offline tools continue to extract text deterministically. Static model-backed runs use your Studio team. Dynamic specialists last for one assignment. Orbit shows specialists for the latest run and Runs keeps the latest 20 records in the current workspace. Child messages, task details and results may contain sensitive text in plaintext browser storage. Delete individual runs or use Privacy → Agent and ledger data to export or clear the workspace history. Interrupted runs are marked stopped on restart. The app never submits them automatically.

## Structured control protocol

The runner calls the manager to produce a JSON object containing a specialists array. Each specialist must have a name, role, task and provider. An optional after field is zero for independent work or references one earlier 1-based specialist. The orchestration service validates the entire plan before starting children, allocates identities, rejects unknown fields and rejects cycles and disallowed providers. A model cannot choose executables, working directories or tools. Agent commands are data, never keystrokes or shell fragments.

The scheduler dispatches one to four children in dependency order. Two independent external requests can run concurrently if selected. Ollama teams run sequentially to conserve memory. A dependent child receives the immediately preceding requested report. An optional separate reviewer session uses the manager provider. A manager can request one revision by returning a validated report number and correction. Only the selected specialist's provider can receive this revision. The final synthesis receives reports capped at 7,000 characters each. Check source reports for omitted detail. Review does not guarantee correctness.

The main process checks each session, validates model or executable selection, and requires native consent. Local mode denies external CLI sessions. Every structured external CLI prompt gets an additional preview and approval. The maximum dynamic call count is nine including all optional steps. Each native session expires after 15 minutes with a 180 second call timeout. There are three native session slots across the application. A declined assignment or failed child aborts the team without automatic billing retries. Usage and charges remain provider-managed.

## Boundaries and verification

- [Codex non-interactive mode](https://developers.openai.com/codex/noninteractive/) is launched in an ephemeral, read-only configuration. [Claude Code print mode](https://code.claude.com/docs/en/cli-reference) uses restricted operation, one turn, no built-in tools, strict empty MCP configuration and no session persistence. Older CLIs may reject flags. Both receive input over stdin in disposable working directories. The executable and its account remain trusted external software. These flags do not provide an OS-wide network or filesystem sandbox.
- The only structured capability is text analysis. Interactive terminal processes have separate authority. No automated project edits, Git worktree integration, MCP endpoint, live PTY interception or individual child process suspension is exposed. Pause affects scheduling between requests. Shell programs launched manually can still use the network.
- Run `node --test tests/provider.cjs` and `npx vitest run tests/runner.test.ts` for deterministic fixtures. Cross-provider scheduling, CLI process arguments, approvals and cancellation use fixtures. Live Codex and Claude calls require separate authorization and remain unverified.
- Only with permission and an already running Ollama server, run `node tests/team-smoke.cjs MODEL` with the exact installed local model name. This opt-in test creates a temporary specialist and checks the combined answer for the synthetic owner, deadline and deliverable. A passing example is not a quality benchmark.

## Single-file change review

In Agents → Runs, open **Review a code change**. Choose a trusted project directory and one source file. Inspect the full file before choosing **Add source and request a patch**. The selected text becomes part of the editable task. The normal provider approvals still apply. Any secrets missed by the heuristic scan can be disclosed in a submitted task or retained in the plaintext run history. Remove the source from the task before switching files.

Use the selected answer or paste a proposed unified diff, then choose **Check patch**. The app validates the exact relative path, hunk order, counts, line positions and source context. Inspect the reconstructed file and export to a fresh .patch outside the project. A context match establishes textual applicability only. Review the code and test it independently before manually integrating it.

The desktop host retains one selection for up to 30 minutes. Revocation, reload or selecting another file invalidates it. A new review invalidates prior export tickets. Source identity and content are checked before review and on both sides of the save dialog. A changed source requires a fresh selection. The export uses exclusive creation. A user with concurrent control of the filesystem can still change data after verification. There is no Git lock, automated checkout, merge, execution or in-place overwrite.

The selection accepts small regular UTF-8 source files with simple visible names, LF endings, a trailing newline and at most 6,000 bytes. Hidden paths, symlinks, hard links, common credential names or markers and unsupported extensions are rejected. Diff input is limited to 32,000 characters. Renames, multiple files, binary changes and full-file deletion are unsupported. Run `node --test tests/project.cjs` for synthetic filesystem and dialog fixtures, including changes during save and revocation during selection.
