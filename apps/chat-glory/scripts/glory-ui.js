import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Glory UI (@origin-corps-team/glory-ui, in ui/lib/glory-ui) has no build step in the repo: this app compiles it
 * from source. vite.config.ts (through vite-plugin-glory-ui.ts) and tsconfig.json share what that
 * takes; tests/unit/chat-glory-tsconfig-paths.test.ts checks that tsconfig.json's paths match:
 *
 * - GLORY_UI_EXPORTS maps the entry points of the package to their sources, as the exports of
 *   its package.json map them to its build, so an import reads the same either way.
 * - GLORY_UI_DEPENDENCIES lists what those sources import. They sit outside this folder, so
 *   walking up from them would not find this app's node_modules, and would find a second copy
 *   of Svelte if ui/lib/glory-ui has its own install. Both configs resolve these names from this
 *   app's node_modules instead.
 */
// with forward slashes on every platform, as Vite writes the paths of the modules it handles
const root = fileURLToPath(new URL('../../../lib/glory-ui/', import.meta.url)).replace(/\\/g, '/');
const packageJson = JSON.parse(readFileSync(`${root}package.json`, 'utf8'));
const source = `${root}src/lib`;
/** [import specifier, source path]; `*` stands for one path segment or more. */
const GLORY_UI_EXPORTS = [
	['@origin-corps-team/glory-ui/ui/*', `${source}/components/ui/*/index.ts`],
	['@origin-corps-team/glory-ui/app/*', `${source}/components/app/*/index.ts`],
	['@origin-corps-team/glory-ui/models', `${source}/components/models/index.ts`],
	['@origin-corps-team/glory-ui/constants', `${source}/constants/index.ts`],
	['@origin-corps-team/glory-ui/enums', `${source}/enums/index.ts`],
	['@origin-corps-team/glory-ui/code', `${source}/utils/index.ts`],
	['@origin-corps-team/glory-ui/utils', `${source}/components/ui/utils.ts`],
	['@origin-corps-team/glory-ui/voice', `${source}/components/voice/index.ts`],
	['@origin-corps-team/glory-ui/styles/*', `${source}/styles/*`],
	['@origin-corps-team/glory-ui/theme.css', `${source}/styles/theme.css`],
	['@origin-corps-team/glory-ui/tokens.css', `${source}/styles/tokens.css`],
	['@origin-corps-team/glory-ui/fonts.css', `${source}/styles/fonts.css`],
	['@origin-corps-team/glory-ui/surfaces.css', `${source}/styles/surfaces.css`],
	['@origin-corps-team/glory-ui', `${source}/index.ts`]
];

/** The folder of the library, ending in a slash. */
export const GLORY_UI_ROOT = root;

/** The packages the library's sources import: its dependencies and peer dependencies. */
export const GLORY_UI_DEPENDENCIES = Object.keys({
	...packageJson.dependencies,
	...packageJson.peerDependencies
}).sort();

/** The entry points as Vite aliases. */
export const GLORY_UI_ALIASES = GLORY_UI_EXPORTS.map(([specifier, path]) => ({
	find: new RegExp(`^${specifier.replace(/[.]/g, '\\.').replace('*', '(.+)')}$`),
	replacement: path.replace('*', '$1')
}));

/**
 * The entry points and the dependencies as TypeScript paths.
 * @param {string} nodeModules this app's node_modules, as the tsconfig that takes the paths sees it
 */
export function transformersUiPaths(nodeModules) {
	/** @type {Record<string, string[]>} */
	const paths = {};

	for (const [specifier, path] of GLORY_UI_EXPORTS) paths[specifier] = [path];

	for (const name of GLORY_UI_DEPENDENCIES) {
		paths[name] = [`${nodeModules}/${name}`];
		paths[`${name}/*`] = [`${nodeModules}/${name}/*`];
	}

	// Svelte declares the subpaths with no file of their own (svelte/reactivity, svelte/attachments) in
	// types/index.d.ts, which only its package exports point at; without this fallback, a library source
	// that imports one would get its types from a second copy of Svelte in ui/lib/glory-ui/node_modules
	paths['svelte/*'] = [`${nodeModules}/svelte/*`, `${nodeModules}/svelte/types/index.d.ts`];

	// the icons sit behind lucide's package exports, which a path mapping does not read
	paths['@lucide/svelte/icons/*'] = [`${nodeModules}/@lucide/svelte/dist/icons/*`];

	return paths;
}
