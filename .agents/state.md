# State — better-custom

## Goal
The extension loads and runs on pi, pi-bolt and omp from one build, resolving the
host's agent package dynamically and adjusting what it registers per harness.
No open feature goal.

## Today's progress
- **Harness identity.** `src/host.ts` exports `HOST_IS_OMP` alongside `CodingAgent`:
  the resolver loop keeps the first host shim that loads, then a second top-level
  `await import("./host/ohmy.ts")` answers whether `@oh-my-pi/*` is aliased (omp) or
  not (pi / pi-bolt). Verified true under Bun and false with only the pi scopes present.
- **Registration is harness-aware.** `oauth` is attached to a provider config only on
  omp (pi/pi-bolt demand a full `OAuthCredentials` from `login()`); `thinkingLevelMap`
  is attached only off omp (omp's model type has no such field). Registration failures
  no longer vanish: they queue behind `drainRegistrationErrors()` and `index.ts`
  notifies at `session_start` and at the top of every provider-list pass.
- **Review routing.** `reviewChanges` takes `exitActions`; the add wizard's
  `Back` / `Discover` / `Add by ID` now close the list and are handled (they were
  previously swallowed into `onAction`). Select-all on the toolbar toggles like Space
  and `Ctrl+A`. The toggle-mode hint now shows `/ filter`.
- **Startup/write robustness.** `normalizeStoreIds()` is wrapped (read-only dir no
  longer kills module load), `providerSettings` guards its store reads, `saveSyncState`
  creates the agent directory, and `syncProvider` re-reads its mirror after the catalog
  fetch and writes config before state, so a mid-fetch suppression is not overwritten.
- **Checks and keys.** Model checks send `redirect: "manual"` and report a 3xx as a
  redirect failure instead of leaking the key to the redirect target; `!cmd` API keys
  run with a 5 s timeout so a hanging command cannot freeze the TUI.
- **Docs.** README, README.zh-CN and the empty-state string document the real
  bare-letter shortcuts; `Ctrl+A`, `Ctrl+K` and `Ctrl+S` keep their Ctrl names.
- Verified: `npm run check` passes; each change exercised by a throwaway script under
  Bun and, for the pi branch, under Node with only the pi scopes resolvable; live
  `omp -p --model freepi/deepseek-v4.1-flash "reply OK"` answers `OK`, and `omp models`
  lists all 6 custom providers.

## Blockers
None.

## Next actions
- Pin omp's `ThinkingConfig` shape from live docs, then map `thinkingLevelMap` to it
  under the `HOST_IS_OMP` branch in `src/registration.ts` so omp gets effort ceilings too.
- Tree is uncommitted on top of the 3.0.1 work.
