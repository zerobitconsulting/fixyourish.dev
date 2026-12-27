import { describe, expect, it } from 'vitest';
import { checkWorkflow, checkWorkflowDir } from '../scripts/ci/workflow-policy.mjs';

const pinned = 'actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683';
const wf = (uses: string) =>
	`on: push\npermissions:\n  contents: read\njobs:\n  a:\n    steps:\n      - uses: ${uses}\n`;

describe('workflow policy', () => {
	it('accepts SHA-pinned GitHub-owned actions', () => {
		expect(checkWorkflow('ok.yml', wf(pinned))).toEqual([]);
	});

	it('rejects third-party actions that the repo policy blocks', () => {
		const problems = checkWorkflow('bad.yml', wf('pnpm/action-setup@v4'));
		expect(problems.join('\n')).toMatch(/not a GitHub-owned action/);
	});

	it('rejects tag and branch refs', () => {
		expect(checkWorkflow('tag.yml', wf('actions/checkout@v4')).join()).toMatch(/full commit SHA/);
		expect(checkWorkflow('main.yml', wf('github/codeql-action/init@main')).join()).toMatch(
			/full commit SHA/
		);
	});

	it('requires top-level permissions', () => {
		const text = `on: push\njobs:\n  a:\n    steps:\n      - uses: ${pinned}\n`;
		expect(checkWorkflow('perm.yml', text).join()).toMatch(/permissions/);
	});

	it('passes for the repository workflows', () => {
		expect(checkWorkflowDir('.github/workflows')).toEqual([]);
	});
});
