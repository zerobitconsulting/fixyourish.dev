// Smoke test of the production build, served locally by `vite preview`.
// Run after `pnpm run build`. Binds to 127.0.0.1 only and needs no credentials.
import { spawn } from 'node:child_process';

const port = Number(process.env.SMOKE_PORT ?? 4391);
const base = `http://127.0.0.1:${port}`;

const server = spawn(
	'pnpm',
	['exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
	{ stdio: ['ignore', 'inherit', 'inherit'] }
);

async function waitForServer() {
	for (let i = 0; i < 60; i++) {
		try {
			await fetch(base);
			return;
		} catch {
			await new Promise((r) => setTimeout(r, 500));
		}
	}
	throw new Error(`preview server did not start on ${base}`);
}

/** @param {boolean} ok @param {string} msg */
function expect(ok, msg) {
	if (!ok) throw new Error(msg);
	console.log(`ok - ${msg}`);
}

try {
	await waitForServer();
	const home = await fetch(`${base}/`);
	const html = await home.text();
	expect(home.status === 200, 'GET / returns 200');
	expect(/<title>[^<]*FixYour-ish/i.test(html), 'home page has the FixYour-ish title');
	expect(
		(home.headers.get('content-security-policy') ?? '').includes("frame-ancestors 'none'"),
		'Content-Security-Policy header is set'
	);
	expect(home.headers.get('x-frame-options') === 'DENY', 'X-Frame-Options is DENY');
	const missing = await fetch(`${base}/__smoke-missing__`);
	expect(missing.status === 404, 'unknown path returns 404');
} catch (err) {
	console.error(`smoke failed: ${err instanceof Error ? err.message : err}`);
	process.exitCode = 1;
} finally {
	server.kill();
}
