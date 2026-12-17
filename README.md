# Personal OS · 0.1.0

A local macOS desktop for parallel terminal work, notes, project organization and inspecting observable activity. The name is provisional. This is a development build.

## Launch on this Mac

    cd ~/Desktop/PersonalOS
    open "build/Personal OS.app"

For a fresh checkout, install Apple Command Line Tools with `xcode-select --install` if absent and use Node 20.17 or compatible Node 22 with npm. The local app bundle already includes its runtime.

    npm ci
    npm start

Use `npm run package` to rebuild the ad hoc signed macOS bundle. Building requires a macOS SDK with Swift and an internet connection for initial dependency installation. The app itself needs no server or API key. Build artifacts are ignored by Git. Rebuilds retain previous copies inside build/stage-*.

## First use

Open a project to authorize its starting directory or start with Home. Start session launches your login shell. Existing cards start disconnected after relaunch. Click Shell to create another. Terminal focuses a single session. Build returns to the spatial layout. Drag empty canvas to pan, use the zoom slider or pinch, and right-click a workspace for organization options. Saved layouts are available from the command palette. Restore hides newer panels without killing them.

| Shortcut | Action |
| --- | --- |
| ⌘1 through ⌘5 | Build, Terminal, Apps, Agents, Computers |
| ⌘K / ⌘, | Commands / Settings |
| ⌘N / ⌘T / ⌘D | New workspace / terminal / tiled split |
| ⌘B / ⌘0 | Sidebar / fit |
| ⌘] / ⌘. | Cycle windows / maximize |
| ⌘⌥ arrows | Move active window, add Shift to resize |
| ⌘F | Search focused terminal |

Agents → Studio registers local definitions. Explore demo opens a separate 32-agent playback. Import Aivora history accepts only a sanitized JSON replay page. Usage opens your workspace ledger. Simulation is separate. Apps → Brand Deals is a local pipeline. The command field runs registered actions only.

Read [security](SECURITY.md) before launching a provider CLI. See [verification](docs/testing/ACCEPTANCE.md), [current state](CURRENT_STATE.md) and [development instructions](AGENTS.md).

![Workspace](docs/testing/screens/workspace.png)
![Simulation](docs/testing/screens/orbit.png)
# personal-os
