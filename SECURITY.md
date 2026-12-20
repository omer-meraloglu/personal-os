# Trust boundaries and privacy

## What stays local

A fresh profile uses Local mode. The restricted renderer cannot open arbitrary network connections. Only a verified Electron main frame may invoke the narrow preload methods. The assistant contacts configured runtimes on loopback. No account is required. Runtime discovery, installation and indexing are user actions. Loopback servers are third-party software and can themselves forward requests. Only trust servers under your control.

The personal library uses SQLite with an AES-256-GCM encrypted payload for each row. A fresh nonce is generated for each write and the workspace and record IDs are authenticated. The profile stores the data key wrapped by [Electron safeStorage](https://www.electronjs.org/docs/latest/api/safe-storage). On macOS this depends on the login keychain. If it is unavailable the library refuses protected writes. Lost keys cannot recover ciphertext. Identifiers, database sizes and access timing are visible. Plaintext exists in the running application, export files and temporary private copies during native file extraction. Treat the signed-in user as the security principal.

Legacy layout files, canvas notes, CLI grants, agent runs, usage and deals are separate plaintext stores. Shell histories are controlled by the shell. Do not store secrets in those fields. Library cleanup affects only that workspace's library. Saved replies can quote deleted evidence. Remove those conversations separately. Chat expiry is enforced while the personal surface is open. Private conversations use a local destination and skip saved history. Local inference software and the OS can still retain their own logs.

## What can leave

Home accepts only fixed local inference destinations. Existing encrypted cloud keys remain disabled until the user removes them in Privacy. Local + subscriptions allows Claude Code and Codex to use existing accounts. The native host verifies the CLI login type before dispatch. It never reads account tokens or passes API key variables. Only trust the selected executable and its configuration. A CLI can send project data off-device and use additional credits enabled by the account owner. Interactive prompts are controlled by the terminal user. Structured tasks retain per-call approval. See [provider controls](docs/PROVIDERS.md).

The Privacy page lists the count of disabled keys, folder grants, detected coding tools, active workspace information, library storage and assistant approvals. The assistant transfer log tracks approved sends and downloads. It cannot audit network traffic from other programs. Grant revocation clears folder and tool selections and terminates managed providers. A user shell still has ordinary account privileges. See [terminal boundaries](docs/security/TERMINALS.md).

## Untrusted input

Document and model output is treated as data. A saved workflow requires a user preview. No background schedule performs unreviewed changes. A specialist plan must fit the provider allowlist, team size and dependency rules. A proposed code change is checked against the source and can only be exported as a separate patch. Never apply generated code without independent review. The structured runtime is text-only. CLI flags are defense in depth and cannot guarantee process isolation. No tenant isolation, cryptographic erasure, enterprise policy control or independent audit is claimed.

Report issues with a minimal synthetic reproduction. Exclude personal files, terminal contents, credentials, conversation text and real provider logs.
