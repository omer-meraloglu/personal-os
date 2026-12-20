# Assistant inference

A fresh profile starts in Local mode with no selected model. Use Models → Find models to query a trusted, running loopback server, select a reported model ID, then apply the configuration. Ollama's model library is a separate, explicitly confirmed download operation. A model tag alone does not establish its capabilities or license. Inspect its details and test with non-sensitive text first.

## Adapter contracts

| Runtime | Implemented path | Evidence and limits |
| --- | --- | --- |
| [Ollama](https://docs.ollama.com/api/chat) | 127.0.0.1 port 11434, /api/chat streaming text, [local tags](https://docs.ollama.com/api/tags), [loaded memory](https://docs.ollama.com/api/ps), [embeddings](https://docs.ollama.com/api/embed), [pull](https://docs.ollama.com/api/pull), [remove](https://docs.ollama.com/api/delete), details and load/unload | Live local text generation, 4096-dimensional embeddings and model recommendation verified. Management operations checked with fixtures. Compare the runtime-reported digest with a trusted publisher. No independent inspection of model files. Downloads use the runtime registry and its verification. Cancel disconnects the request. Partial files and retry behavior belong to the runtime. |
| [LM Studio](https://lmstudio.ai/docs/developer/openai-compat), [llama.cpp](https://github.com/ggml-org/llama.cpp/tree/master/tools/server), [MLX](https://github.com/ml-explore/mlx-lm/blob/main/mlx_lm/server.py) | Loopback port 1234 for LM Studio or 8080 for llama.cpp and MLX, /v1/models and /v1/chat/completions | OpenAI-compatible text requests. No credentials or redirects to local servers. Server must report the chosen model ID. Some configurations may download weights or forward traffic. Use an already-loaded model on a trusted server. Native compatibility unverified. |
| Claude Code | Interactive signed-in CLI or approved text-only worker | Claude.ai authentication required. Check [usage](https://code.claude.com/docs/en/commands) with `/usage`. |
| Codex | Interactive signed-in CLI or approved text-only worker | ChatGPT authentication required. Check [rate limits](https://developers.openai.com/codex/cli/slash-commands) with `/status`. |

Only the Ollama path streams. Context size applies to Ollama chat and loading. Embeddings require separately selecting an installed Ollama model. The adapters do not assume support for vision, tools, reliable tokenization, pricing, or structured output. For GGUF import, choose a trusted local file and supply its independently obtained SHA-256 digest. The importer checks the header and calculates a digest before transferring to local Ollama. A publisher digest is optional. Without it, the importer cannot independently verify the file against the publisher’s copy. Import and registry downloads were tested with fixtures only.

## Local recommendations and measurements

Recommendation inspects up to 24 installed Ollama tags within 45 seconds. It skips unknown sizes, missing completion support and unreported or insufficient context. The planning estimate uses the larger of reported VRAM and 125% of file size plus 256 KiB per requested context token. Estimates above 65% of total system RAM are excluded. Responsive favors loaded and smaller models, balanced favors loaded models near 3 GiB, and complex favors larger models and reported thinking support. This heuristic neither measures quality nor guarantees that a model fits. Apply settings to commit a suggestion.

Measure sends one fixed short color prompt to the selected local model and requests at most 40 output tokens. Elapsed time includes loading. Decode speed uses valid runtime token counts and nanosecond durations when available. The measurement path has offline fixture coverage.

## Subscriptions

From Build, choose a project and launch Claude or Codex. The sidebar opens an existing terminal in that workspace or offers to start one. Choose Local + subscriptions when prompted. Local mode disables managed CLI launches and stops existing managed provider terminals. It does not restrict ordinary shells.

Install the official CLIs separately. Select a trusted executable under Settings if discovery fails. Sign in outside the managed session using `claude auth login` with Claude.ai or `codex login` with ChatGPT. Personal OS checks the CLI login status after launch approval, requests the account login method and omits API-key environment variables. An unknown login format blocks the launch. See [Claude authentication](https://code.claude.com/docs/en/authentication) and [Codex configuration](https://developers.openai.com/codex/config-reference). A login check cannot determine the exact plan, remaining entitlement or provider-side overage settings. Review those in your account.

The sidebar reads recognized English usage rows rendered in a managed terminal. It prefers five-hour remaining and falls back to weekly when only that value is shown. Click either row for both windows and the observation time. Readings are advisory, expire after 15 minutes and disappear on app restart. A dash means no recent reading. Run the status command in the terminal to refresh. No background polls, account file access or stored terminal transcripts. Formatting changes and narrow terminal widths can prevent detection. The Usage ledger remains separate.

## Trust and controls

Home generation has only fixed loopback destinations. Legacy cloud routes revert to Local and cannot use their saved keys. Privacy can remove disabled credentials. No new cloud key entry, custom proxy or automatic fallback exists. One assistant or model operation runs at a time. A third-party local server can forward data. Use only trusted runtimes.

Packaged PTY and sign-in tests use synthetic CLI executables. No live subscription, actual balance or plan billing was tested.
