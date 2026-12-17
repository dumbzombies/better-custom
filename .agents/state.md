# State — better-custom

## Goal
The extension loads and runs on pi, pi-bolt and omp from one build, resolving the
host's agent package dynamically and adjusting what it registers per harness.
Providers are maintained either by hand, by a models.dev catalog mirror, or by an
opt-in mirror of the provider's own `/v1/models`.

## Today's progress
- **Endpoint model sync (new).** Any provider can now mirror its own model list
  instead of a catalog: Settings → `Auto-sync from /v1/models`, off with
  `Stop auto-sync`. At each session start the background hook fetches the
  gateway's `/models` (model-probe adapts the mount path), adds ids the stored
  list lacks, and refreshes metadata for the ones it lists. It is additive only —
  a gateway list can be key-scoped or partial, so removal stays the reviewed
  Discover action and deletions are still remembered via `suppressModels`.
  Empty or failed fetches are no-ops; the probe is capped at 45 s.
- **State shape.** `custom-provider-sync.json` entries carry
  `source: "models.dev" | "endpoint"` (absent = models.dev, so old files need no
  migration); `modelsDevProviderId` is optional and catalog-only.
  `syncProvider` dispatches to `syncFromEndpoint` / `syncFromCatalog`, and
  `managedSourceLabel` is the single renderer of a mirror's origin. The catalog
  path also bails on an empty catalog before its removal pass.
- **Helper move.** `providerStyleOf` now lives in `src/model-entry.ts` (was
  `src/flows/shared.ts`) so `modelsdev-sync.ts` can read the `ollama` style
  without closing an import cycle; `edit.ts` imports it from the new home.
- **UI copy is source-aware.** `settingsSections()` in `src/flows/edit.ts` owns
  the "Model list" line for all three cases (catalog / endpoint / static), and
  the provider list tag is `sync` vs `static` with a `Model sync` detail section
  and a `Model sync — …` boot notification.
- **Docs.** README and README.zh-CN document the toggle, the additive-only
  semantics, and the updated `custom-provider-sync.json` row.
- **Navigation ergonomics.** The list wraps at both ends instead of falling into
  the action bar (that is now `Tab` / `Ctrl+K` only). The action cursor is
  remembered by action id (`WorkbenchState.actionId`), so re-entering a page
  cannot land on a different, possibly destructive, action. Hints are ranked and
  width-aware via `hintText()`: a narrow terminal drops whole segments after
  `Esc` / the primary `Enter` verb / `Tab actions` / `/ filter` instead of
  truncating mid-word. `Options.enterHint` was removed as dead.
- Verified: `npm run check` passes; throwaway traces rendered the real workbench
  at 40/58/70/100 columns (hint truncation, one-line action bar, Down wrapping
  to the top); a two-list cursor probe and the real Settings page (enable →
  re-enter → Enter runs `sync`, not `delete`) proved the cursor fix; a picker
  probe kept Space/Enter intact; a live `omp` one-shot answered `OK`.
- **Endpoint sync checks.** A throwaway script against a local fake gateway
  proved add / refresh / suppression / empty-list / unreachable /
  `syncAllManaged` / legacy-routing behavior; a scripted fake `CommandContext`
  drove the real workbench and confirm panel through enable→disable; a scratch
  `PI_CODING_AGENT_DIR` boot of real `omp` synced on session start and a second
  boot was a no-op; `omp models` lists the real providers unchanged.

## Blockers
None.

## Next actions
- Pin omp's `ThinkingConfig` shape from live docs, then map `thinkingLevelMap` to it
  under the `HOST_IS_OMP` branch in `src/registration.ts` so omp gets effort ceilings too.
- Tree is uncommitted on top of the 3.0.1 work (`index.ts`, `src/modelsdev-sync.ts`,
  `src/model-entry.ts`, `src/flows/shared.ts`, `src/flows/edit.ts`,
  `src/ui/workbench.ts`, both READMEs, both `.agents` files). Consider a version
  bump before committing — this is a feature plus a navigation fix, so 3.1.0.
- Not measured: whether `Tab`-only users reach the action bar as easily as
  `Ctrl+K` users on a phone keyboard. Worth watching, not blocking.
