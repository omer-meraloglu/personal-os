# Local topology

The Electron main process owns one hidden-inset macOS window, restricted preload IPC, native dialogs, atomic file replacement, the executable allowlist and PTY lifecycle. The sandboxed renderer hosts React, Lucide, SVG and xterm. There is no listening socket. See src/bridge.d.ts and desktop/preload.cjs for the protocol. The OS shell is a trusted user capability. Provider programs require an additional native prompt.

The typed module list drives routes, icon selection, keyboard shortcuts and commands. Canvas instances remain mounted while hidden to retain processes. A panel ID is durable. Each PTY launch gets a fresh ephemeral handle. Terminal output goes directly to xterm with acknowledgements. Only lifecycle metadata feeds the agent model. No PTY transcript or command is saved by Personal OS.

Workspace JSON v1 ties preferences to UUID workspaces with independent window order, transforms, geometry, notes, a saved layout and up to 10,000 lifecycle records each. Atomic replacement follows a 60 ms debounce. Unknown versions fail closed with a reset option. Optional fields permit additive v1 changes. Access selections are stored separately. Agent definitions and usage/deals use validated per-workspace Chromium local storage. No cross-store transaction is guaranteed.

src/agents/model.ts normalizes session transitions into ordered records, reconstructs state at a replay cursor and isolates demo events. The import adapter reads a selected page in memory. The graph uses the same state as the timeline. src/apps/data.ts handles manual and simulated ledgers, including explicit missing costs. Provider billing and authentication remain external. Directory selection grants a launch location, never an agent permission.

Future adapters should report capabilities and provenance explicitly. See docs/integrations/AIVORA.md. Introduce indexed SQLite storage before long-lived subscriptions and cursor recovery. Consider native AppKit panels only after profiling. No remote extension loader.
