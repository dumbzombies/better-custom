// Host resolver. The extension runs under pi, pi-bolt and omp, each of which
// exposes its agent package under a different scope, and each host rewrites
// bare specifiers to its own copy (pi's loader aliases @earendil-works/* and
// @mariozechner/*; omp aliases @oh-my-pi/* and @earendil-works/*). Importing a
// scope the running host does not alias is a hard load failure, so every scope
// lives in its own module under ./host/ and is tried in order. Static imports
// are required: omp's Bun runtime cannot resolve the host package through a
// dynamic import() of a bare specifier.
//
// The first module that loads wins. getAgentDir() is the only host API this
// extension needs at runtime, and each host's copy reports that host's own
// agent directory, so the store follows the harness automatically.
export type HostPackage = { getAgentDir: () => string };

const CANDIDATES: Array<{ name: string; load: () => Promise<HostPackage> }> = [
	{ name: "@earendil-works/pi-coding-agent", load: () => import("./host/earendil.ts") },
	{ name: "@oh-my-pi/pi-coding-agent", load: () => import("./host/ohmy.ts") },
	{ name: "@mariozechner/pi-coding-agent", load: () => import("./host/mariozechner.ts") },
];

const failures: string[] = [];
let host: HostPackage | undefined;
for (const candidate of CANDIDATES) {
	try {
		host = await candidate.load();
		break;
	} catch (error) {
		const reason = error instanceof Error ? (error as NodeJS.ErrnoException).code ?? error.message.split("\n")[0] : String(error);
		failures.push(`${candidate.name}: ${reason}`);
	}
}
if (!host) {
	throw new Error(`better-custom-provider: no supported pi host package resolved (${failures.join("; ")})`);
}

export const CodingAgent: HostPackage = host;

// Harness identity. Every host resolves @earendil-works, so the resolver above
// can't tell them apart; only omp aliases @oh-my-pi. The registration layer
// needs this: pi and pi-bolt demand a full OAuthCredentials object from
// login() and reject the unknown thinkingLevelMap model field, while omp
// accepts the pasted-key string and ignores the field.
let _isOmp = false;
try {
	await import("./host/ohmy.ts");
	_isOmp = true;
} catch {
	// pi or pi-bolt: the @oh-my-pi scope is not aliased here.
}
export const HOST_IS_OMP: boolean = _isOmp;
