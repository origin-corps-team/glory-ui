/**
 * The glory-server this app talks to.
 *
 * In development the Vite dev server proxies /api to the server named by
 * VITE_PUBLIC_SERVER_ORIGIN (default http://localhost:9931). A static build has
 * no proxy, so it reads `config.json` next to index.html, then falls back to
 * the origin that served the page (the server serves the app itself under
 * --path) and finally to the dev default.
 */

export interface ServerConfig {
	/** Origin only, e.g. http://localhost:9931 */
	server: string;
}

let configPromise: Promise<ServerConfig> | null = null;

async function readConfig(): Promise<ServerConfig> {
	if (import.meta.env.DEV) {
		// The dev proxy makes same-origin /api requests; no base URL needed.
		return { server: '' };
	}

	try {
		const response = await fetch('./config.json', { cache: 'no-store' });

		if (response.ok) {
			const json = (await response.json()) as Partial<ServerConfig>;

			if (typeof json.server === 'string' && json.server.length > 0) {
				return { server: json.server.replace(/\/+$/, '') };
			}
		}
	} catch {
		// no config.json: fall through to the page's own origin
	}

	return { server: window.location.origin.replace(/\/+$/, '') };
}

export function serverConfig(): Promise<ServerConfig> {
	configPromise ??= readConfig();
	return configPromise;
}

/** The base every API path hangs off: '' in dev (proxied), the server origin in a build. */
export async function apiBase(): Promise<string> {
	if (import.meta.env.DEV) return '/api';

	const { server } = await serverConfig();

	return server;
}

export class ApiError extends Error {
	constructor(
		message: string,
		readonly status: number
	) {
		super(message);
		this.name = 'ApiError';
	}
}

export async function apiGet<T>(path: string): Promise<T> {
	const response = await fetch(`${await apiBase()}${path}`, { headers: { Accept: 'application/json' } });

	if (!response.ok) {
		throw new ApiError(await response.text().catch(() => response.statusText), response.status);
	}

	return (await response.json()) as T;
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
	const response = await fetch(`${await apiBase()}${path}`, {
		method: 'POST',
		headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
		body: JSON.stringify(body)
	});

	if (!response.ok) {
		throw new ApiError(await response.text().catch(() => response.statusText), response.status);
	}

	return (await response.json()) as T;
}
