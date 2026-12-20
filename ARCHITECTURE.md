# Local topology

The Electron main process owns one hidden-inset macOS window, restricted preload IPC, native dialogs, atomic file replacement, the executable allowlist and PTY lifecycle. The sandboxed renderer hosts React, Lucide, SVG and xterm. There is no listening socket. See src/bridge.d.ts and desktop/preload.cjs for the protocol. The OS shell is a trusted user capability. Provider programs require an additional native prompt.

The typed module list drives routes, icon selection, keyboard shortcuts and commands. Canvas instances remain mounted while hidden to retain processes. A panel ID is durable. Each PTY launch gets a fresh ephemeral handle. Terminal output goes directly to xterm with acknowledgements. Only lifecycle metadata feeds the agent model. No PTY transcript or command is saved by Personal OS.

Workspace JSON v1 ties preferences to UUID workspaces with independent window order, transforms, geometry, notes, a saved layout and up to 10,000 lifecycle records each. Atomic replacement follows a 60 ms debounce. Unknown versions fail closed with a reset option. Optional fields permit additive v1 changes. Access selections are stored separately. Agent definitions and usage/deals use validated per-workspace Chromium local storage. No cross-store transaction is guaranteed.

src/agents/model.ts normalizes session transitions into ordered records, reconstructs state at a replay cursor and isolates demo events. The import adapter reads a selected page in memory. The graph uses the same state as the timeline. src/apps/data.ts handles manual and simulated ledgers, including explicit missing costs. Provider billing and authentication remain external. Directory selection grants a launch location, never an agent permission.

Future adapters should report capabilities and provenance explicitly. See docs/integrations/AIVORA.md. Introduce indexed SQLite storage before long-lived subscriptions and cursor recovery. Consider native AppKit panels only after profiling. No remote extension loader.

## 0.3.0 intelligence modules

The v1 workspace remains authoritative for routing, geometry and PTY metadata. A new profile opens Home. Existing profiles retain their route. Home, Models, Agents, ledgers and xterm load separately. Defer terminal creation until a canvas is shown, then keep mounted PTYs alive across navigation. Restrict new native requests to the same trusted main frame and preload allowlist.

| Boundary | Implementation | Contract |
| --- | --- | --- |
| Personal records | desktop/library.cjs | SQLite v1, encrypted JSON per record with workspace and ID authenticated. One transaction per batch. 12 MiB and 5,000 records per workspace. |
| File extraction | desktop/documents.cjs and scripts/extract.swift | User-picked copies. UTF-8 or bounded native extraction. No recursive folder grant. |
| Retrieval | src/intelligence/data.ts and retrieval.ts | Normalized keywords and recency ordering. Optional local model-specific vectors on overlapping passages. Explicit evidence selection. |
| Assistant | desktop/inference.cjs, desktop/routing.cjs, src/inference.d.ts | Fixed local generation endpoints. Subscription checks in desktop/subscriptions.cjs guard both managed terminal and worker launches. src/limits.ts reads only rendered CLI usage rows and keeps numeric snapshots in memory. |
| Agent control | src/agents/runner.ts, delegate.ts, desktop/provider.cjs | Bounded child scheduling and persisted events. Native process limits, per-call authorization and shutdown. See docs/AGENT_RUNTIME.md. |
| Code review | desktop/project.cjs | Short-lived file selection and review tickets. Check one patch against its source and export separately. No direct writes to the checkout. |
| Personal actions | src/intelligence/data.ts and Library.tsx | Explicit drafts, review schedules, previews and transactional task or note changes. Undo checks output changes first. |
| Research | research/ | Separate synthetic bilingual evaluation with no user profile access. |

Schema versions are checked before writes. Declarative backup parsing strips unrecognized fields and derived embeddings. Restored receipts have no undo authority and conversations are regrouped under fresh identifiers. No forced conversion of legacy stores. The SQLite API is synchronous and bounded. Transformation to an incremental background service is justified if the measured interactive budget is exceeded.
