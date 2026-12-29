import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('#lib/services/tools.service.ts', () => ({
	ToolsService: { executeToolRaw: vi.fn() }
}));

import { SEARCH } from '#lib/constants/index.ts';
import { ToolsService } from '#lib/services/tools.service.ts';
import { runFolderSearch } from '#lib/utils/index.ts';

const mockExecute = vi.mocked(ToolsService.executeToolRaw);

interface Folders {
	[depth: number]: string[];
}

/** Serve `folders[max_depth]` for the globs that carry `needle`, and nothing for the rest. */
function serve(home: string, needle: string, folders: Folders) {
	mockExecute.mockImplementation(async (_tool, params) => {
		const { include, max_depth: depth, path } = params as Record<string, string | number>;
		const paths = path === home && String(include).includes(needle) ? (folders[+depth] ?? []) : [];

		return { base: String(path), entries: paths.map((p) => ({ path: p, type: 'dir' })) };
	});
}

const signal = () => new AbortController().signal;

// Distinct homes per test so the module-level search cache never serves a
// prior test's result under the same (type, path, glob, depth) key.
beforeEach(() => {
	mockExecute.mockReset();
});

describe('runFolderSearch', () => {
	it('finds a plain name below home, nearest folders first', async () => {
		const home = '/Users/deep';

		serve(home, '[tT][rR][aA][nN][sS][fF][oO][rR][mM][eE][rR][sS]', {
			[SEARCH.MAX_DEPTH]: ['git/transformers', 'git/work/tools/transformers-bench'],
			[SEARCH.SHALLOW_DEPTH]: ['git/transformers']
		});

		const partial = vi.fn();
		const res = await runFolderSearch('transformers', home, signal(), partial);

		// the shallow walk sets the near list before the deep walk answers
		expect(partial.mock.calls[0][0].entries.map((e: { path: string }) => e.path)).toEqual([
			`${home}/git/transformers`
		]);
		expect(res.entries.map((e) => e.path)).toEqual([
			`${home}/git/transformers`,
			`${home}/git/work/tools/transformers-bench`
		]);
	});

	it('navigates a query with a path in it', async () => {
		const home = '/Users/nav';

		mockExecute.mockImplementation(async (_tool, params) => {
			const { path } = params as Record<string, string>;
			const inGit = path === `${home}/git`;
			const wantsChildren = String((params as Record<string, unknown>).include) === '*';

			if (inGit && !wantsChildren) return { base: path, entries: [{ path: 'glory-ui', type: 'dir' }] };
			if (inGit && wantsChildren) return { base: path, entries: [] };

			return { base: path, entries: [] };
		});

		const res = await runFolderSearch('git/transformers', home, signal());

		// the query's parent narrows the scope to `<home>/git`
		expect(mockExecute.mock.calls[0][1]).toMatchObject({
			max_depth: SEARCH.PATH_NAV_MAX_DEPTH,
			path: `${home}/git`
		});
		expect(res.entries.map((e) => e.path)).toEqual([`${home}/git/glory-ui`]);
	});

	it('allows for a typo when nothing matches exactly', async () => {
		const home = '/Users/typo';

		// the exact walk finds nothing; only a looser glob carries a hit
		mockExecute.mockImplementation(async (_tool, params) => {
			const { include, max_depth: depth, path } = params as Record<string, string | number>;

			if (String(path) !== home) return { base: String(path), entries: [] };

			if (!String(include).includes('[gG]*')) return { base: home, entries: [] };

			return { base: home, entries: [{ path: 'git/glory-ui', type: 'dir' }] };
		});

		const res = await runFolderSearch('glory', home, signal());

		expect(res.entries.map((e) => e.path)).toEqual([`${home}/git/glory-ui`]);
	});

	it('finds nothing for a name that is more than a typo away', async () => {
		const home = '/Users/none';

		serve(home, 'never', {});

		const res = await runFolderSearch('zzzzz', home, signal());

		expect(res.entries).toEqual([]);
		expect(res.error).toBeUndefined();
	});
});

describe('runFolderSearch across platforms', () => {
	it('navigates a backslash path under a Windows home', async () => {
		const home = 'C:/Users/win';

		mockExecute.mockImplementation(async (_tool, params) => {
			const { path } = params as Record<string, string>;
			const wantsChildren = String((params as Record<string, unknown>).include) === '*';

			if (path === `${home}/git` && !wantsChildren)
				return { base: path, entries: [{ path: 'transformers', type: 'dir' }] };

			return { base: path, entries: [] };
		});

		const res = await runFolderSearch('git\\transformers', home, signal());

		expect(mockExecute.mock.calls[0][1]).toMatchObject({ path: `${home}/git` });
		expect(res.entries.map((e) => e.path)).toEqual([`${home}/git/transformers`]);
	});

	it('keeps the near results when the deeper search fails', async () => {
		const home = '/Users/flaky';

		mockExecute.mockImplementation(async (_tool, params) => {
			const { max_depth: depth, path } = params as Record<string, string | number>;
			const wantsChildren = String((params as Record<string, unknown>).include) === '*';

			if (depth === SEARCH.MAX_DEPTH) throw new Error('network');

			return wantsChildren || path !== String(path)
				? { base: String(path), entries: [] }
				: { base: String(path), entries: [{ path: 'git/transformers', type: 'dir' }] };
		});

		const res = await runFolderSearch('transformers', home, signal());

		expect(res.entries.map((e) => e.path)).toEqual([`${home}/git/transformers`]);
	});

	it('stops the typo search at the nearest depth that finds something', async () => {
		const home = '/Users/near';

		mockExecute.mockImplementation(async (_tool, params) => {
			const { max_depth: depth, path } = params as Record<string, string | number>;

			if (String(path) !== home) return { base: String(path), entries: [] };

			return depth === SEARCH.SHALLOW_DEPTH
				? { base: home, entries: [{ path: 'git/transformers', type: 'dir' }] }
				: { base: home, entries: [] };
		});

		await runFolderSearch('llana', home, signal());

		const depths = mockExecute.mock.calls.map(
			([, params]) => (params as { max_depth: number }).max_depth
		);

		// the exact search runs first (shallow + deep), then the typo pass stops
		// at the shallow depth that already found something
		expect(depths).not.toContain(SEARCH.FUZZY_MAX_DEPTH);
	});
});
