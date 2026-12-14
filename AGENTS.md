# better-custom

TypeScript pi extension (`better-custom-provider`). Adds/edits/deletes custom LLM providers in [pi](https://pi.dev) via the `/custom-provider` command — provider browser, model workspace, metadata (context window, output cap, image, reasoning, prices). See README.md (中文: README.zh-CN.md).

## Layout
- `index.ts` — extension entry, registers command + provider.
- `src/` — config, model-entry, modelsdev-sync, presets, registration, api-key, format, types, url.
- `src/ui/` — workbench, panel, prompts, review, select, metadata.
- `src/flows/` — add, edit, migrate, shared.

## Key facts
- Since 2.0, custom providers live in the extension's own storage, not pi's `models.json`; injected via `pi.registerProvider()` at load. Old entries migrate via the `/custom-provider` menu.
- Provider id prefix: `custom.`
- Deps: `model-probe`, plus an optional peer in each host scope (`@earendil-works`, `@oh-my-pi`, `@mariozechner` `pi-coding-agent`). `src/host.ts` loads the first scope that resolves, so the same package runs under pi, pi-bolt and omp; its `getAgentDir()` picks that host's agent directory. UI primitives (`Input`, `Key`, `matchesKey`, width helpers) are vendored under `vendor/pi-tui/` because omp 19 removed them from pi-tui's root export.

## Conventions
- Before work: read `.agents/state.md`, then `.agents/memory.md`. After a large successful task, run the sync skill and update `state.md`.
