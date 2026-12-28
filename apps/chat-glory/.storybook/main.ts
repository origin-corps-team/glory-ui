import type { StorybookConfig } from '@storybook/sveltekit';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Glory UI's stories live with the library (ui/lib/glory-ui/tests/stories), which runs and tests them in its own
// Storybook; this one shows them too, under Glory UI, next to Glory UI's own. The library's front page stays its own.
// Glory UI's stories take the helpers they share with the library's (the Editorial, the state gallery) from there
// too, as $chat-glory-stories/..., which tsconfig.json maps for TypeScript
const CHAT_GLORY_STORIES = resolve(__dirname, '../../../lib/glory-ui/tests/stories');

const config: StorybookConfig = {
	stories: [
		'../tests/stories/**/*.mdx',
		'../tests/stories/**/*.stories.@(js|ts|svelte)',
		{
			directory: '../../../lib/glory-ui/tests/stories',
			files: '{foundations,components,app,models,mockups,voice}/**/*.stories.svelte'
		}
	],
	addons: [
		'@storybook/addon-svelte-csf',
		'@chromatic-com/storybook',
		'@storybook/addon-vitest',
		'@storybook/addon-a11y',
		'@storybook/addon-docs',
		'@storybook/addon-mcp'
	],
	framework: '@storybook/sveltekit',
	viteFinal: async (config) => {
		config.server = config.server || {};
		config.server.fs = config.server.fs || {};
		config.server.fs.allow = [
			...(config.server.fs.allow || []),
			resolve(__dirname, '../tests'),
			CHAT_GLORY_STORIES
		];
		// the library's stories import Storybook from where they live, where only this app's packages are installed
		config.resolve = config.resolve || {};
		config.resolve.alias = [
			...(Array.isArray(config.resolve.alias)
				? config.resolve.alias
				: Object.entries(config.resolve.alias || {}).map(([find, replacement]) => ({
						find,
						replacement
					}))),
			{ find: '$chat-glory-stories', replacement: CHAT_GLORY_STORIES }
		];
		config.resolve.dedupe = [
			...(config.resolve.dedupe || []),
			'@storybook/addon-svelte-csf',
			'storybook'
		];
		return config;
	}
};
export default config;
