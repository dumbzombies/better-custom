import type { ProviderApi } from "./types.ts";

export type ModelCheck = { ok: boolean; status: number; message: string };
export type CheckTarget = { baseUrl: string; api: ProviderApi; apiKey?: string };

// A dead model id behind a hung gateway should not stall a whole list, and six
// parallel chats are enough to tell a working key from a rate-limited one.
const TIMEOUT_MS = 20_000;
const CONCURRENCY = 6;

// Gateway failures that mean more to a user than the raw status line.
const STATUS_MESSAGES: Record<number, string> = {
	401: "no access",
	403: "no access",
	402: "insufficient credits",
	404: "not found",
	429: "rate limited",
};

type ApiRequest = {
	url: string;
	headers: Record<string, string>;
	body: Record<string, unknown>;
};

export async function checkModels(target: CheckTarget, ids: string[]): Promise<Map<string, ModelCheck>> {
	const models = [...new Set(ids)];
	const results = await mapPool(models, CONCURRENCY, (model) => checkModel(target, model));
	return new Map(models.map((model, index) => [model, results[index]]));
}

// One request per id; a broken socket or timeout is an answer too, never a throw.
async function checkModel(target: CheckTarget, model: string): Promise<ModelCheck> {
	try {
		return await send(target, model, false);
	} catch (error) {
		return networkFailure(error);
	}
}

// A check request carries the API key, so a redirect to another host would hand
// that key over. Follow no redirect (model-probe's own HTTP layer does the same)
// and report the 3xx as the answer.
async function send(target: CheckTarget, model: string, completionTokens: boolean): Promise<ModelCheck> {
	const request = buildRequest(target, model, completionTokens);
	const response = await fetch(request.url, {
		method: "POST",
		headers: request.headers,
		body: JSON.stringify(request.body),
		signal: AbortSignal.timeout(TIMEOUT_MS),
		redirect: "manual",
	});
	// redirect: "manual" turns a 3xx into an opaque response with status 0 in a
	// fetch that models a browser; a server-side fetch keeps the raw status.
	if (response.type === "opaqueredirect" || (response.status >= 300 && response.status < 400)) {
		return { ok: false, status: response.status || 302, message: "redirected (check the base URL)" };
	}
	const text = await response.text();
	// Reasoning models reject max_tokens; the retry shape is the only difference.
	if (!completionTokens && target.api === "openai-completions" && response.status === 400 && text.includes("max_tokens")) {
		return send(target, model, true);
	}
	return classify(response.status, text);
}

function buildRequest(target: CheckTarget, model: string, completionTokens: boolean): ApiRequest {
	const base = target.baseUrl.replace(/\/+$/, "");
	const headers: Record<string, string> = { "content-type": "application/json" };
	switch (target.api) {
		case "openai-completions": {
			if (target.apiKey) headers.authorization = `Bearer ${target.apiKey}`;
			const body: Record<string, unknown> = {
				model,
				messages: [{ role: "user", content: "hi" }],
				stream: false,
			};
			body[completionTokens ? "max_completion_tokens" : "max_tokens"] = completionTokens ? 16 : 1;
			return { url: `${base}/chat/completions`, headers, body };
		}
		case "openai-responses":
			if (target.apiKey) headers.authorization = `Bearer ${target.apiKey}`;
			return { url: `${base}/responses`, headers, body: { model, input: "hi", max_output_tokens: 16 } };
		case "anthropic-messages":
			if (target.apiKey) headers["x-api-key"] = target.apiKey;
			headers["anthropic-version"] = "2023-06-01";
			return {
				url: `${base}/messages`,
				headers,
				body: { model, max_tokens: 1, messages: [{ role: "user", content: "hi" }] },
			};
		case "google-generative-ai": {
			// Gemini reads the key from the query string; a keyless proxy just gets none.
			const query = target.apiKey ? `?key=${encodeURIComponent(target.apiKey)}` : "";
			return {
				url: `${base}/models/${encodeURIComponent(model)}:generateContent${query}`,
				headers,
				body: { contents: [{ parts: [{ text: "hi" }] }], generationConfig: { maxOutputTokens: 1 } },
			};
		}
	}
}

// A 2xx can still be an error: some gateways wrap failures in a 200, and a
// non-JSON body usually means the base URL points somewhere else entirely.
function classify(status: number, text: string): ModelCheck {
	if (status >= 200 && status < 300 && validBody(text)) {
		return { ok: true, status, message: "ok" };
	}
	const fixed = STATUS_MESSAGES[status];
	if (fixed) return { ok: false, status, message: fixed };
	const detail = snippet(text);
	return { ok: false, status, message: detail ? `${status} ${detail}` : `${status}` };
}

function validBody(text: string): boolean {
	const parsed = parseJson(text);
	if (parsed === undefined) return false;
	if (!parsed || typeof parsed !== "object") return true;
	if (Array.isArray(parsed)) return true;
	if ("error" in parsed) return false;
	return !("success" in parsed) || parsed.success !== false;
}

function parseJson(text: string): unknown | undefined {
	try {
		return JSON.parse(text);
	} catch {
		return undefined;
	}
}

function snippet(text: string): string {
	const clean = text
		.replace(/[\u0000-\u001f\u007f]+/g, " ")
		.replace(/\s+/g, " ")
		.trim();
	return clean.length > 80 ? `${clean.slice(0, 80)}…` : clean;
}

function networkFailure(error: unknown): ModelCheck {
	if (!error || typeof error !== "object" || !("name" in error)) return { ok: false, status: 0, message: "unreachable" };
	const name = String(error.name);
	if (name === "TimeoutError" || name === "AbortError") return { ok: false, status: 0, message: "timeout" };
	return { ok: false, status: 0, message: "unreachable" };
}

async function mapPool<T, R>(items: T[], limit: number, run: (item: T) => Promise<R>): Promise<R[]> {
	const results = new Array<R>(items.length);
	let next = 0;
	const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
		while (next < items.length) {
			const index = next++;
			results[index] = await run(items[index]);
		}
	});
	await Promise.all(workers);
	return results;
}
