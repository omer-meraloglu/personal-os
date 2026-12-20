# 0.3.1 changes

The local plus subscription model supersedes criteria 7, 8 and 10 below. Cloud model adapters were retired. Synthetic signed-in CLI terminals verified both remaining-usage displays, session reuse and switching back to Local. Live provider login and actual limits remain unverified. See [checkpoint 006](../checkpoints/006.md).

# Personal intelligence preview · 0.3.0

Verified means observed on the reference Mac within the stated scope. Partial means a working path has missing live integration or environmental coverage. The earlier 0.1 criteria follow for historical context.

| # | Goal | Status | Evidence and boundary |
| --- | --- | --- | --- |
| 1 | Install and launch | Verified | User-domain installer, ad hoc signature, shortcut target and isolated desktop launch. Clean machine and notarization pending. |
| 2 | Account-free use | Verified | Fresh Home, tasks and terminals without login. |
| 3 | Connect a local model | Verified | Three local Ollama candidates inspected. Registry downloads and GGUF import used fixtures only. |
| 4 | Local assistant | Verified | Live loopback chat and private conversation with llama3:8b-instruct-q4_0. No air-gap audit. |
| 5 | Editable memory | Partial | Create, correct, relaunch, delete and undo passed with real Keychain in development. Packaged Keychain access was cancelled and protected writes failed closed. |
| 6 | Document intelligence | Verified | Live 4,096-dimensional embeddings, hybrid retrieval and cited answer over Markdown. PDF text and image OCR tested in the bundle. DOCX tested separately. |
| 7 | External AI | Partial | Adapter, credential and approval contracts with fixtures. No live paid calls. |
| 8 | Control transfers | Partial | Local denial, private mode, paged approval and history. Shell and third-party network use outside the boundary. |
| 9 | Interactive terminals | Verified | Four native PTYs, input, resize, output and exit. |
| 10 | Coding CLIs | Partial | Detection and local-mode denial, command and permission fixtures. Authenticated calls unverified. |
| 11 | Manager creates agents | Verified | Live manager created a scoped specialist and synthesized the owner, proof and deadline. |
| 12 | Multiple providers | Partial | Dependency and routing tests with fixtures. Live team used Ollama only. |
| 13 | Monitor and redirect | Partial | Live activity and results, automated pause, direction and cancellation checks. No external provider interruption test. |
| 14 | Productivity workflows | Verified | Turkish event draft, task lifecycle, reviewed workflow, receipt and undo. Recurring review logic tested without waiting a week. |
| 15 | Review agent actions | Verified | Permission checks, activity and synthetic diff export. Original file unchanged. No automatic merge. |
| 16 | Restore previous work | Verified | Workspace geometry, notes, theme and agent records across relaunch. Personal records verified in development. Shell processes stay disconnected. |
| 17 | Export and deletion | Verified | Library export, clear, confirm restore and separate run export and clear in development. Other stores have separate controls. |
| 18 | M1 Pro usability | Partial | [Measurements](../performance/BENCHMARKS.md) on 16 GiB. Long-run energy and pressure pending. |
| 19 | Glass interface | Partial | Home at five widths, dark and light captures, visual review and preserved canvas. Full assistive technology and usability studies pending. |
| 20 | Independently evaluated own model | Blocked | Synthetic harness, replay and preflight implemented. No approved licensed base, trained weights, independent review or distribution artifact. |

## Reproduction

Follow [build and test instructions](../../README.md#development). Use `node tests/intelligence.cjs --installed --readers-only` for the native import check without saving records. Full library tests require an unlocked Keychain. Dialog choices and project paths are synthetic. The separate live test requires explicit permission and a running local Ollama with the named model. Run `node tests/intelligence.cjs --local=llama3:8b-instruct-q4_0` after building. Only add `--capture` to refresh the synthetic [screenshots](intelligence/). Do not publish test profiles.

The original video was unavailable at its earlier Downloads location during continuation. The visual comparison uses [the prior study](../REFERENCE_ANALYSIS.md), [baseline](intelligence/before.png), [new Home](intelligence/home.png) and [preserved canvas](intelligence/workspace.png).

---

# First delivery acceptance · 2026-12-17

Verified means observed on this Mac or inspected in the specified artifact. A scope note limits each claim. The final criteria are from the earlier complete brief, interpreted with the superseding navigation and design reset.

| # | Criterion | Status | Evidence or remaining work |
|---|---|---|---|
|1|Coherent repository architecture|Verified|Independent host, bridge, UI, model, applications and tests. See ARCHITECTURE.md.|
|2|Documented launch|Verified|npm start build path and packaged executable launched through Playwright. Finder launch not tested.|
|3|Reference atmosphere|Partially implemented|Review confirms dual navigation, art, glass, prompt, Orbit and analytics. Camera crop prevents precise comparison. Motion and density differ.|
|4|Reusable glass materials|Verified|Shared tokens and scoped variants inspected. CSS over internal artwork.|
|5|Attractive licensed wallpaper|Verified|Two public-domain assets. Harbor visible in app captures. See docs/design/ASSETS.md.|
|6|Navigation|Verified|Build, Terminal, Apps, Agents, Usage and Settings exercised. Computers limited to local info.|
|7|Create and switch workspaces|Verified|Palette creation, switching back after restart.|
|8|Move and resize panels|Verified|Native test drags note and grip, checks geometry.|
|9|Restore layouts after restart|Verified|Second launch confirms left 120px, width 660px and note contents.|
|10|Command palette actions|Verified|⌘K created a workspace. No shell evaluation.|
|11|Themes and personalization|Partially implemented|Light Glass restored after restart. Native photo picker and all transparency combinations not tested. One global custom image slot.|
|12|Interactive PTY|Verified|Native typed input, output, stty and exit status.|
|13|Concurrent terminals|Verified|Four active clean shells in bundled app.|
|14|Interactive organization graph|Verified|Agent Map and department expansion in component smoke, packaged map captured.|
|15|Polished radial view|Verified|32-node demo and 100-member imported view rendered. Large layouts need further spacing work.|
|16|Inspector|Verified|CTO selection and QA failure detail captured.|
|17|Structured events drive visualization|Verified|PTY lifecycle, sanitized fixture import and scripted simulation. No remote events.|
|18|Historical replay|Verified|Snapshot tests plus native failure jump. No remote resume.|
|19|Simulation labeled|Verified|Agent and Usage screenshots. Local mode default.|
|20|Usage filters|Verified|Provider selection in native test and data aggregation tests.|
|21|Empty and disconnected states|Verified|Initial disconnected shell, empty registry and ledger.|
|22|No AI credentials required|Verified|Local app and test suite require no provider calls.|
|23|Secrets excluded from logs|Partially implemented|No application transcript logging or credential collection. No comprehensive audit of third-party diagnostics, shell history or crash logs.|
|24|Automated tests executed|Verified|13 Vitest, two Node runtime tests, desktop integration scenario.|
|25|Actual rendered screenshots reviewed|Verified|Two rounds and bundle checks. Files in screens/.|
|26|Architecture decisions documented|Verified|DECISIONS.md and ADR-001.|
|27|Aivora boundary documented|Verified|docs/integrations/AIVORA.md and import tests.|
|28|Existing Aivora preserved|Verified|Read-only inspections. Main HEAD 4b0aef5 before and after.|
|29|Project state and continuation current|Verified|CURRENT_STATE.md, AGENTS.md and checkpoint 001.|
|30|Outstanding native verification recorded|Verified|KNOWN_ISSUES.md and docs/performance/BASELINE.md.|

## Reset additions
Workspace menu, archiving, duplication, reordering, group drag, one layout snapshot, custom icon cycling and path configuration are implemented but unverified end to end. Terminal mode focuses one shell. Splitting currently retiles all cards. Clipboard, third-party CLI auth, Finder launch, file dialogs, cross-monitor operation and full accessibility are unverified. Real provider quotas, AI chat, remote devices, autonomous delegation, voice, subscriptions and remote approvals are not implemented. Orbit, Departments, Agent Map, Studio, Activity, Board, Memory and Relay are local views. Memory contains user notes. Relay only shows recorded handoffs. No autonomous behavior is implied.

## Local installer verification
Verified on the development Mac using npm run installer, the macOS installer command with CurrentUserHomeDirectory, codesign verification and node tests/desktop.cjs --installed. The Desktop symlink resolved to the installed app and macOS open accepted it. Distribution signing, notarization and testing in another account remain outstanding.

## 0.1.1 tutorial
Verified in the installed app with an isolated profile. No auto-start, eight anchored steps in the viewport, Enter, Back, arrow navigation, Escape, Skip, Finish, restart from the compact sidebar, preservation of Settings and no PTY launch. See [first step](screens/tutorial.png).

## Beta 0.2.0 verification

| Area | Result | Evidence |
| --- | --- | --- |
| Studio and Runs | Passed | Packaged profile creates and edits a manager, assigns a worker, runs offline, relaunches, reads output and deletes the manager without removing the worker. |
| Provider boundary | Passed locally | Fixture refusal, process cleanup, concurrency and quota tests. Approved loopback test produced two worker outputs and one manager response. Live Codex remains untested. |
| Website | Passed locally | Chrome at 320, 390, 820 and 1440 px. Scene selection, agent screenshot, chapter seeking, full playback start and dismissal. |
| Distribution | Partial | Ad hoc app signature and current-user installation verified. Unsigned package. Clean Mac Gatekeeper acceptance remains unverified. |
