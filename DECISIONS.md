# Decision index
[001](docs/architecture/ADR-001.md) selects Electron and local stores. [Integration](docs/integrations/AIVORA.md) limits Aivora to user-selected historical pages. [Visual specification](docs/VISUAL_SPECIFICATION.md) follows the recording's dual sidebar. Require genuine user starts on restored terminals, isolated simulation and local command dispatch. The recording provides visual evidence only.

## 0.3.0 · runtime and ownership

Keep Electron, React, TypeScript and native node-pty. Moving to Tauri 2 and Rust would require replacing tested process, terminal, bridge, packaging and rendering paths. Reassess after measuring idle working set and startup against documented budgets. Swift provides PDFKit and Vision extraction out of process. Python is confined to optional offline research. There is no Python daemon. Use SQLite for personal records and exact cosine scoring for a bounded collection before adding an approximate vector index.

Treat Aivora's assignment records, recovery checks and explicit handoffs as design input. The desktop uses independent contracts and no Aivora services. Parallel structured work cannot write project files. A reviewed patch is a separate artifact, so no concurrent agent checkout can overwrite user work. Defer autonomous integration until sandboxing, conflict policy and human review can be tested together.
