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
