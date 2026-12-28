import { sveltekit } from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, loadEnv } from 'vite';

const __dirname = dirname(fileURLToPath(import.meta.url));
const GLORY_UI_ROOT = resolve(__dirname, '../../lib/glory-ui');

// Glory UI has no build step in the repo: the app compiles its sources, through
// the same entry points the published package exposes (see lib/glory-ui/vite.config.ts).
const gloryUiAliases = [
	{ find: /^@origin-corps-team\/glory-ui\/ui\/(.+)$/, replacement: resolve(GLORY_UI_ROOT, 'src/lib/components/ui/$1') },
	{ find: /^@origin-corps-team\/glory-ui\/app\/(.+)$/, replacement: resolve(GLORY_UI_ROOT, 'src/lib/components/app/$1') },
	{ find: /^@origin-corps-team\/glory-ui\/models$/, replacement: resolve(GLORY_UI_ROOT, 'src/lib/components/models/index.ts') },
	{ find: /^@origin-corps-team\/glory-ui\/voice$/, replacement: resolve(GLORY_UI_ROOT, 'src/lib/components/voice/index.ts') },
	{ find: /^@origin-corps-team\/glory-ui\/constants$/, replacement: resolve(GLORY_UI_ROOT, 'src/lib/constants/index.ts') },
	{ find: /^@origin-corps-team\/glory-ui\/enums$/, replacement: resolve(GLORY_UI_ROOT, 'src/lib/enums/index.ts') },
	{ find: /^@origin-corps-team\/glory-ui\/code$/, replacement: resolve(GLORY_UI_ROOT, 'src/lib/utils/index.ts') },
	{ find: /^@origin-corps-team\/glory-ui\/utils$/, replacement: resolve(GLORY_UI_ROOT, 'src/lib/components/ui/utils.ts') },
	{ find: /^@origin-corps-team\/glory-ui\/styles\/(.+)$/, replacement: resolve(GLORY_UI_ROOT, 'src/lib/styles/$1') },
	{ find: /^@origin-corps-team\/glory-ui$/, replacement: resolve(GLORY_UI_ROOT, 'src/lib/index.ts') }
];

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), 'VITE_PUBLIC_');
	// The glory-server this app talks to. The dev server proxies it as its own
	// page (no Origin header), so a server with origin restrictions still answers.
	const SERVER_ORIGIN = env.VITE_PUBLIC_SERVER_ORIGIN || 'http://localhost:9931';

	return {
		plugins: [
			tailwindcss(),
			sveltekit({
				adapter: adapter({ fallback: 'index.html' }),
				alias: { '#lib': 'src/lib' },
				preprocess: [vitePreprocess()],
				router: { type: 'hash' },
				paths: { relative: true }
			})
		],
		server: {
			host: '127.0.0.1',
			port: 5181,
			fs: { allow: [resolve(__dirname), GLORY_UI_ROOT] },
			proxy: {
				'/api': {
					target: SERVER_ORIGIN,
					changeOrigin: true,
					rewrite: (path) => path.replace(/^\/api/, ''),
					configure: (proxy) => {
						proxy.on('proxyReq', (req) => req.removeHeader('origin'));
						proxy.on('proxyReqWs', (req) => req.removeHeader('origin'));
					}
				}
			}
		},
		resolve: { alias: gloryUiAliases }
	};
});
