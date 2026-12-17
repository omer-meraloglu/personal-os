# Continuation guide

Build an independent macOS personal workspace. The strategic reset supersedes the earlier navigation proposal. Never transplant the Aivora dashboard. Work only in this repo. Read CURRENT_STATE.md, NEXT_STEPS.md, docs/checkpoints/001.md and docs/testing/ACCEPTANCE.md before changes. PRODUCT_VISION.md and ROADMAP.md define intent. Trust source, tests and newer dated observations over reports.

Use npm ci, npm start, npm run lint, npm test, npm run test:runtime and npm run package. Then run node tests/desktop.cjs --bundle on a Mac with a GUI. It opens and closes an isolated app twice, spawns four clean PTYs and replaces the app-only screenshots in docs/testing/screens. Inspect screenshots and compare docs/REFERENCE_ANALYSIS.md and docs/VISUAL_SPECIFICATION.md at desktop and compact widths. Check reduced motion, text contrast, keyboard access and PTY focus. Preserve translucent double navigation, continuous classical wallpaper and subtle orbital paths.

src/main.tsx owns routing and workspace actions. src/model.ts validates stored state. src/Canvas.tsx handles spatial interactions. src/Terminal.tsx bridges xterm. desktop/ owns privileged operations. src/agents and src/apps own normalized activity and ledgers. scripts/ builds the local bundle. See ARCHITECTURE.md and DECISIONS.md.

Phase 1 desktop with initial Phase 2 and 3 functionality. Keep secrets and PTY contents out of persistence. Do not start providers, contact services, publish, or access private project records as a test. Keep native IPC narrow. Preserve simulation labels and enforce authorization in the originating runtime. Update the acceptance matrix, CURRENT_STATE.md, NEXT_STEPS.md, CHANGELOG.md and a checkpoint after meaningful work.
