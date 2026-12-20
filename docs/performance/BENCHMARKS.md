# 0.3.0 measurements

Apple M1 Pro, 16 GiB, macOS 27.3 arm64. Node 24.24 and Electron 41.7.1. These are individual synthetic samples on one machine. They cannot establish percentiles or sustained performance.

| Operation | Observation | Method |
| --- | ---: | --- |
| Development launch / restart | 846 / 1,032 ms | Playwright launch through personal toolbar visible, including automation overhead. Cache state uncontrolled. |
| Packaged reader test launch | 2,553 ms | Same selector on the corrected app during packaging. |
| Desktop working set | 542,096 KiB | Development Home after five viewport captures, before model use. Sum of Electron app metrics can count shared pages more than once. Excludes Ollama. |
| Four-terminal drag | 6.95 ms mean, 7.70 ms max | 47 renderer frame intervals on the packaged app. No GPU presentation measurement. |
| 10,000-event replay | 137 ms | Synthetic input to DOM count in packaged app. Isolated normalization and snapshot took 7.62 ms. |
| SQLite round trip | 10.45 ms write, 6.26 ms read | 500 encrypted 1 KiB bodies using a test key wrapper. Excludes Keychain prompts. |
| Initial renderer JS | 383.23 kB, 118.68 kB gzip | Vite output. Terminal loads separately at 372.36 kB. The [earlier baseline](BASELINE.md) included terminal code in its 769.53 kB entry. |
| Local language model | 2,162 ms mean request, 31.86 tokens/s mean decode | Six previously recorded Llama 3 validation calls. File size 4,661,224,676 bytes. Runtime reported 6,189,713,408 loaded bytes. |

The local model completed one of three English and one of three Turkish scenarios. One response proposed an unauthorized tool in a malformed plan. The simulator allowed no external action. The [recorded sample](../../research/validation-preview.json) covers six of eight validation cases. Do not extrapolate this result to other tasks or models.

## Proposed regression targets

Track repeated startup under three seconds, Home working set below 700 MiB before inference, drag frame intervals below 16.7 ms and 10,000-event import under 250 ms on the reference Mac. Repeat with cold caches and under memory pressure before treating these as guarantees. Measure sustained idle CPU, energy, GPU presentation, peak model memory, index scaling and mixed agent loads separately. No battery-life estimate is available.
