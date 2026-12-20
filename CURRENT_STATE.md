# Personal OS 0.3.1 · project workspace

Build opens first for new profiles. Click Claude or Codex in the sidebar to open a subscription terminal and inspect recent usage. Existing profiles retain their saved workspace and route. Press ⌘J for Home. See [launch instructions](README.md) and [the latest checkpoint](docs/checkpoints/006.md).

[Previous workspace](docs/testing/intelligence/before.png) · [Home](docs/testing/intelligence/home.png) · [Light](docs/testing/intelligence/light.png) · [Grounded answer](docs/testing/intelligence/assistant.png) · [Memory](docs/testing/intelligence/memory.png) · [Agent review](docs/testing/intelligence/change-review.png) · [Four terminals](docs/testing/intelligence/four.png)

## What works locally

- The personal library stores encrypted workspace records in SQLite. It supports editable memories, notes, calendar entries, tasks, conversations, document snapshots, workflows and receipts. Users can inspect evidence, delete, export and preview restores. Restore skips conflicts and discards derived indexes and imported undo authority.
- Local inference settings and subscription checks run in Electron's main process. Local mode is the default. Ollama supports local chat, streaming, optional passage embeddings and installed-model recommendations. Other adapters have offline contract tests. No weights ship with the app.
- Workflow reviews can recur daily or weekly. Proposed operations require confirmation and receipts support guarded undo. The assistant cannot dispatch arbitrary tools.
- Shells, canvas layouts, the optional tour, ledgers and the agent directory remain available. Managers can request constrained temporary specialists, review work and synthesize results. Users can interrupt work and export checked single-file patches. No patch is automatically applied.
- Research runs separately on synthetic data. An early six-case bilingual test found significant failures. There is no proprietary model release.

## Engineering map

| Topic | Source |
| --- | --- |
| Product and visual intent | [Vision](PRODUCT_VISION.md), [design](DESIGN_SYSTEM.md), [migration](DEVELOPMENT_ROADMAP.md) |
| Runtime and boundaries | [Architecture](ARCHITECTURE.md), [decisions](DECISIONS.md), [privacy](SECURITY.md) |
| Compatibility | [Inference](docs/PROVIDERS.md), [agent execution](docs/AGENT_RUNTIME.md) |
| Test status | [Acceptance](docs/testing/ACCEPTANCE.md), [performance](docs/performance/BENCHMARKS.md), [limitations](KNOWN_ISSUES.md) |
| Research | [Evaluation and next experiments](research/README.md), [pre-training specification](research/MODEL_CARD.md) |
| Continuation | [Guide](AGENTS.md), [next steps](NEXT_STEPS.md), [changes](CHANGELOG.md) |

The public 0.2.0 website, movie and release are unchanged. This preview is local. The original 0.2.0 source is preserved on checkpoint/pre-intelligence-53e537f.
