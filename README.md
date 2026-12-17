# Personal OS · 0.2.0 beta

A local macOS desktop for parallel terminal work, notes, project organization and inspecting observable activity. The name is provisional. This is a development build.

## Install and launch on Apple Silicon

[Download the unsigned Mac beta](https://github.com/omer-meraloglu/personal-os/releases/tag/v0.2.0) for macOS 12 or later. macOS may block installation. Check the release checksum first. Double-click the package and follow the installer. It installs only for the current user in `~/Applications`. Quit Personal OS before reinstalling. The installer contains the runtime, so no development tools are needed to use the app.

Open **Personal OS** from your Desktop shortcut or your user Applications folder. You can drag the app to the Dock for one-click access. The installer leaves your Desktop alone. To create the shortcut on another Mac after installation, use this command once.

    ln -s "$HOME/Applications/Personal OS.app" "$HOME/Desktop/Personal OS.app"

This local development installer is unsigned and the app is ad hoc signed. Neither is notarized. Use a trusted local build. To remove the app, move the shortcut and the app from your user Applications folder to Trash. Workspace data stays in `~/Library/Application Support/Personal OS`.

## Developer launch

    cd ~/Desktop/PersonalOS
    open "build/Personal OS.app"

For a fresh checkout, install Apple Command Line Tools with `xcode-select --install` if absent and use Node 20.17 or compatible Node 22 with npm. The local app bundle already includes its runtime.

    npm ci
    npm start

Use `npm run installer` to rebuild the bundle and create `build/Install Personal OS.pkg`. The build expands the package and verifies the app signature before saving it. After installing, run `node tests/desktop.cjs --installed` for an isolated smoke test.

Use `npm run package` to rebuild the ad hoc signed macOS bundle. Building requires a macOS SDK with Swift and an internet connection for initial dependency installation. The app itself needs no server or API key. Build artifacts are ignored by Git. Rebuilds retain previous copies inside build/stage-*.

## First use

Click **Tutorial** above Settings on the left to start the eight-step tour. In compact mode, look for the graduation cap. Use Next and Back or the arrow keys. Escape and Skip tour dismiss it. It only opens on request and always restarts at step one.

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

Agents → Studio lets you create, inspect, edit and delete agents. In an empty directory choose Create starter team. Otherwise create a manager and assign workers using Reports to. In Runs choose the manager, paste meeting notes and run offline to see the brief, action items and blockers. Select Ollama or Codex for generative tasks. Each approved manager run plans work, delegates to up to eight workers and combines their outputs. If the plan format is invalid, workers use their roles. Cancel in Runs. Tasks stop when the app closes.

Explore demo opens a separate 32-agent playback. Import Aivora history accepts only a sanitized JSON replay page. Usage opens your workspace ledger. Simulation is separate. Apps → Brand Deals is a local pipeline. The command field runs registered actions only.

Read [security](SECURITY.md) before launching a provider CLI. See [verification](docs/testing/ACCEPTANCE.md), [current state](CURRENT_STATE.md) and [development instructions](AGENTS.md).

![Workspace](docs/testing/screens/workspace.png)
![Simulation](docs/testing/screens/orbit.png)
# personal-os
