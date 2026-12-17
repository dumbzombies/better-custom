# State — better-custom

## Goal
The extension loads and runs on pi, pi-bolt and omp from one build, resolving the
host's agent package dynamically and adjusting what it registers per harness.
Providers are maintained either by hand, by a models.dev catalog mirror, or by an
opt-in mirror of the provider's own `/v1/models`.

## Progress
Shipped as **3.1.0**, committed at `56d578c`, installed with
`omp plugin install ~/projects/better-custom` (registry lock now reads 3.1.0).
Tree is clean.

- **Endpoint model sync.** Settings → `Auto-sync from /v1/models`, off with
  `Stop auto-sync`. Each session start fetches the gateway's `/models`
  (model-probe adapts the mount path), adds ids the store lacks, and refreshes
  metadata for the ones it lists. Additive only: a gateway list can be key-scoped
  or partial, so removal stays the reviewed Discover action and deletions are
  remembered via `suppressModels`. Empty or failed fetches are no-ops; the probe
  is capped at 45 s.
- **Sync state shape.** `custom-provider-sync.json` entries carry
  `source: "models.dev" | "endpoint"` (absent = models.dev, so old files need no
  migration); `modelsDevProviderId` is optional and catalog-only. `syncProvider`
  dispatches to `syncFromEndpoint` / `syncFromCatalog`, `managedSourceLabel` is
  the only renderer of a mirror's origin, and the catalog path bails on an empty
  catalog before its removal pass.
- **`providerStyleOf` lives in `src/model-entry.ts`** (was `flows/shared.ts`), so
  `modelsdev-sync.ts` can read the `ollama` style without closing the import
  cycle through `shared.ts`.
- **UI copy is source-aware.** `settingsSections()` in `src/flows/edit.ts` owns
  the "Model list" line for catalog / endpoint / static; the provider list tag is
  `sync` vs `static`, with a `Model sync` detail section and `Model sync — …`
  boot notification.
- **Workbench navigation.** Lists wrap at both ends; the action bar is reached
  with `Tab` or `Ctrl+K` only. The action cursor follows `WorkbenchState.actionId`
  instead of an index, so re-entering a page cannot land on a different,
  destructive action. Hints are ranked, width-aware segments (`hintText()`), and
  each context owns its own hint down to a ~10-column drawer.
- **Docs.** README / README.zh-CN cover the auto-sync toggle and additive
  semantics, the `custom-provider-sync.json` `source` field, and the corrected
  keyboard table (wrap, `Tab`/`Ctrl+K`, width-aware hints).

Verified: `npm run check` passes. Throwaway probes (since removed) drove the real
workbench at 40/58/70/100/24/14/10 columns, the real Settings page through
enable → re-enter → disable, a two-action-list cursor case, picker Space/Enter,
and the sync engine against a local fake gateway (add / refresh / suppression /
empty list / unreachable / legacy routing). A scratch `PI_CODING_AGENT_DIR` boot
synced on session start and was a no-op on the second boot. Live one-shots
answered `OK` for both `vibe/deepseek-v4.1-flash-1017` and the custom
`kilo/kilo-auto/free`; `omp models` lists all six providers.

## Blockers
None.

## Next actions
- Pin omp's `ThinkingConfig` shape from live docs, then map `thinkingLevelMap` to it
  under the `HOST_IS_OMP` branch in `src/registration.ts` so omp gets effort ceilings too.
- Not measured: whether `Tab`-only users reach the action bar as easily as
  `Ctrl+K` users on a phone keyboard. Needs a human on a real device; not blocking.
- Reminder for any future bump: re-run `omp plugin install <path>` after editing
  `package.json`, or `omp-plugins.lock.json` keeps reporting the previous version.
