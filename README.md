# Personal OS · 0.3.0 local preview

A Mac workspace for asking questions about your own documents, remembering decisions, reviewing tasks and working with agents. No account is required. The public 0.2.0 beta predates these features.

![Assistant home](docs/testing/intelligence/home.png)

## Launch or install on Apple Silicon

With the local build already on this Mac, open **Personal OS** on the Desktop or run the following from Terminal.

    cd ~/Desktop/PersonalOS
    open "build/Personal OS.app"

Quit the app before installing a new build. Open the package and follow the prompts to install in `~/Applications` for the current user.

    open "build/Install Personal OS.pkg"

The app is ad hoc signed and the installer is unsigned. Neither is notarized. macOS may reject transferred copies. Only use trusted builds. The installer leaves Desktop shortcuts and user data alone. On a new Mac, drag an alias of the installed app to the Desktop. Removing the app leaves the profile in Application Support. Back up important records before switching versions.

## First five minutes

1. Press **⌘J** for Home. Existing workspaces reopen the last saved view. Add a note or task without a model.
2. For local chat, run a trusted local server. If Ollama and a model are already installed and the server is stopped, run `OLLAMA_NO_CLOUD=1 OLLAMA_HOST=127.0.0.1:11434 ollama serve` in Terminal. Stop this foreground server with Control-C when finished.
3. Open **Models → Find models**, choose a local chat model and apply the settings. Model downloads require a separate confirmation and internet access. The app includes no weights. See [provider support](docs/PROVIDERS.md).
4. Open **Library** and import a document. Enable library context on Home, inspect the selected evidence and ask a question. Check citations against the original. Hybrid search needs an embedding model and an index. Use Private for an unsaved local conversation.
5. Use **Privacy** to see destinations, review grants and export or restore records. Library exports and agent history are plaintext. Protect those files. See [privacy and security](SECURITY.md).

## Development

Use macOS on Apple Silicon, Apple Command Line Tools with Swift, Node 24 and npm. Install dependencies once from a trusted network.

    npm ci
    npm start

Build the standalone app with `npm run package` or both artifacts with `npm run installer`. Build products and previous staged bundles are ignored by Git. For local verification after building, run the following from the repository root in a graphical session.

    npm run lint
    npm test
    npm run test:runtime
    node tests/desktop.cjs --bundle
    node tests/intelligence.cjs --bundle

The desktop tests use separate temporary profiles. For an installed copy, use `node tests/desktop.cjs --installed`. See [test scope](docs/testing/ACCEPTANCE.md) for what each check covers.

## Workspace controls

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

Use [Agents → Studio](docs/AGENT_RUNTIME.md) to create a team, edit reporting relationships and run a manager. Enable **Manager creates specialists** to allow bounded delegation. Check proposed changes in Runs before exporting a patch. The separate Explore demo uses simulated activity.

See [the implementation status](CURRENT_STATE.md), [performance observations](docs/performance/BENCHMARKS.md), [model research](research/README.md) and [continuation guide](AGENTS.md).
