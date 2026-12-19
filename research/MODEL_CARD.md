# Action-1 · pre-training specification

| Field | Current status |
| --- | --- |
| Artifact | Evaluation harness and synthetic data generator. No Action-1 checkpoint, weights, model download or deployment. |
| Intended task | Map a Turkish or English instruction and explicit context to a scoped JSON plan, refusal or clarification. |
| Safety boundary | Plans are untrusted proposals. An independent, authenticated runtime must enforce permissions and confirm side effects. |
| Research data | 18 synthetic scenario families with paired translations. Twelve training examples, eight validation examples and sixteen held-out examples at one variation. Small, templated and unrepresentative of natural usage. |
| Languages | Turkish and English. No coverage of code-switching, dialect, speech or translation ambiguity. |
| Base model and license | Undecided. Record upstream revision, commercial use, derivative distribution and data rights before training. No teacher outputs are included in training. |
| Measured comparison | [Local Llama 3 six-case preview](README.md#first-local-validation). No Action-1 scores exist. |
| Excluded uses | Autonomous messaging, payments, real file changes, high-stakes decisions or using planner output as authorization. |
| Release requirements | Blind bilingual evaluation, security review, resource measurements, artifact hashes, reproducible tokenizer and runtime settings, signed distribution and documented rollback. |
