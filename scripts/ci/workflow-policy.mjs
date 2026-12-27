// Preflight for GitHub Actions workflows.
// The repository only allows GitHub-owned and verified actions, and a
// disallowed action makes the whole run end in `startup_failure` with no
// logs. This check fails fast, in CI and locally, before that can happen.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ALLOWED_OWNERS = new Set(['actions', 'github']);
const SHA = /^[0-9a-f]{40}$/;

/** @param {string} name @param {string} text @returns {string[]} */
export function checkWorkflow(name, text) {
	const problems = [];
	if (!/^on:/m.test(text)) problems.push(`${name}: missing top-level "on:"`);
	if (!/^jobs:/m.test(text)) problems.push(`${name}: missing top-level "jobs:"`);
	if (!/^permissions:/m.test(text)) problems.push(`${name}: missing top-level "permissions:"`);
	if (/\t/.test(text)) problems.push(`${name}: contains a tab character`);
	for (const match of text.matchAll(/^\s*-?\s*uses:\s*['"]?([^\s'"#]+)/gm)) {
		const ref = match[1];
		if (ref.startsWith('./')) continue;
		const [path, version = ''] = ref.split('@');
		const owner = path.split('/')[0];
		if (!ALLOWED_OWNERS.has(owner)) {
			problems.push(
				`${name}: "${ref}" is not a GitHub-owned action (allowed owners: actions, github)`
			);
		}
		if (!SHA.test(version)) {
			problems.push(`${name}: "${ref}" must be pinned to a full commit SHA`);
		}
	}
	return problems;
}

/** @param {string} dir @returns {string[]} */
export function checkWorkflowDir(dir) {
	// eslint-disable-next-line security/detect-non-literal-fs-filename -- path is the CI-provided workflow dir
	const files = readdirSync(dir).filter((f) => /\.ya?ml$/.test(f));
	if (files.length === 0) return [`${dir}: no workflow files found`];
	// eslint-disable-next-line security/detect-non-literal-fs-filename -- file names come from readdirSync above
	return files.flatMap((f) => checkWorkflow(f, readFileSync(join(dir, f), 'utf8')));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const dir = process.argv[2] ?? '.github/workflows';
	const problems = checkWorkflowDir(dir);
	if (problems.length) {
		console.error(problems.join('\n'));
		process.exit(1);
	}
	console.log(`workflow policy: ok (${dir})`);
}
