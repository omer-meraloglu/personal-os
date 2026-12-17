# Engineering boundary · discovery 2026-12-17

Read-only inspection found main 4b0aef5 (0.3.0rc1) and release/aivora-v0.4.0rc3 at 3e0b18e (the aivora-rc2 worktree). Neither identifies as rc5. The latter README and docs/RELEASE.md describe a private release candidate with integrated acceptance still pending and mixed-provider trials deferred. No provider trials or tests were run against this sibling.

## Proposed read-only adapter

In 3e0b18e, cli/aicompany/api/server.py mounts authenticated project routes under the runtime API prefix. GET /projects/{slug}/events accepts after and limit. GET /projects/{slug}/events/stream returns server-sent events. tests/test_dashboard_api.py exercises unauthenticated rejection, origin validation and Last-Event-ID. This dashboard session boundary needs supported desktop authorization before any connection. Do not reuse cookies, invent a token flow or expose the server externally.

Implement a separate connector to validate cli/aicompany/api/schemas.py EngineeringEvent and EventPage. Bind one authorized workspace to a runtime and project. Dedupe on runtime, project and positive integer id. Preserve timestamp, kind, member, task, reference and replay/live delivery. Allowlist safe outcome codes and discard free text. Reject project mismatches. Persist next_after after each atomic append, page while has_more and resume from committed cursor on reconnect. Verify cursor continuity against history before marking live. Costs, permissions, provider, assignment reasons and token counts cannot be inferred here.

## Reuse assessment

Keep orchestration, supervision, provider routing, session management, authorization, checkpoint recovery and execution inside Aivora. The desktop may eventually request scoped actions, but all decisions and denials remain authoritative there. Reuse the event schema as a protocol reference only. Maintain independent presentation, cost ledger and tests. Test a sanitized fixture before enabling a connection. No private project records were accessed and no dashboard code, credentials or execution endpoints were integrated.

## Implemented offline subset
Agents → Import Aivora history accepts one user-selected sanitized EventPage JSON file up to 5 MB and 10,000 entries. src/agents/aivora.ts validates project consistency, identifiers, timestamps, positive unique IDs, cursor upper bound and replay delivery. It sorts by ID, drops outcome and reference, maps task.completed and approval.requested, and leaves other kinds as status records. Missing member is a project record. It displays a selected page, never claims continuity or completeness, never issues approvals, and closes without saving the file. Only synthetic schema fixtures were used. An authenticated stream and historical pagination are future work.
