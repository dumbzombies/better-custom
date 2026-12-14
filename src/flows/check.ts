import { checkModels, type CheckTarget, type ModelCheck } from "../model-check.ts";
import type { CommandContext } from "../types.ts";
import type { ReviewItem, ReviewState } from "../ui/review.ts";

// Live check for a model list: one tiny real chat per model. A model that
// answers is worth keeping; 401/402/403 or a dead endpoint is not, and the
// reason stays on the row so nothing is deselected silently.
//
// `checks` is the caller's cache so a rebuilt item list keeps its results on
// the next pass through the review loop.
export async function checkReviewItems(
	ctx: CommandContext,
	target: CheckTarget,
	items: ReviewItem[],
	state: ReviewState,
	checks: Map<string, ModelCheck>,
	options?: { label?: string },
): Promise<void> {
	const ids = items.map((item) => item.value);
	if (ids.length === 0) {
		ctx.ui.notify("Nothing to check — the list is empty.", "info");
		return;
	}

	const what = options?.label ?? (ids.length === 1 ? "model" : "models");
	ctx.ui.notify(`Checking ${ids.length} ${what} with a real chat request …`, "info");
	const results = await checkModels(target, ids);

	let passed = 0;
	let failed = 0;
	for (const item of items) {
		const result = results.get(item.value);
		if (!result) continue;
		checks.set(item.value, result);
		item.check = result;
		// Only rows the review can add or update join the selection; a
		// "missing" or "same" row keeps the decision it already had.
		if (item.kind !== "new" && item.kind !== "changed") continue;
		if (result.ok) {
			passed++;
			state.selected.add(item.value);
		} else {
			failed++;
			state.selected.delete(item.value);
		}
	}

	const counts = new Map<string, number>();
	for (const item of items) {
		const result = checks.get(item.value);
		if (!result || result.ok) continue;
		counts.set(result.message, (counts.get(result.message) ?? 0) + 1);
	}
	const reasons = [...counts.entries()]
		.sort((a, b) => b[1] - a[1])
		.slice(0, 3)
		.map(([message, count]) => `${count} ${message}`)
		.join(" · ");
	ctx.ui.notify(
		`Checked ${ids.length} ${what}: ${passed} usable, ${failed} unusable${reasons ? ` — ${reasons}` : ""}.`,
		failed ? "warning" : "info",
	);
}
