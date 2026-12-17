# Native development baseline

macOS arm64 on the supplied 16 GB Mac. Packaged Electron 41, 1440 × 900 content capture, synthetic test profile on 17 December 2026. Run node tests/desktop.cjs --bundle after npm run package.

* The last pointer drag with four clean PTYs and a note produced 48 renderer animation-frame intervals averaging 6.95 ms, maximum 8.7 ms. This is a short renderer sample, not a GPU presentation or sustained 60 FPS guarantee.
* An in-memory synthetic replay page of 10,000 events and 100 members took 139 ms from file input injection until the count was present. The UI had 100 event rows mounted. The 100-member Orbit was opened. The separate Vitest normalization and snapshot check took 5.64 ms for 10,000 local transitions.
* The 32-member demo, inspector opening, theme change and two-workspace restart completed. Their individual latencies were not isolated. No sustained stream, memory, idle CPU or external monitor baseline yet.
* Vite production renderer JS 769.53 kB, 218.49 kB gzip. Bundle about 350 MiB. Build warns about chunk size and ignored annotation placement in Zod. Profile startup before choosing lazy module boundaries.
