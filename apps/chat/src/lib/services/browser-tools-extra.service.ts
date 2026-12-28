/**
 * BrowserToolsExtraService - executors for the app-side half of the tool family
 *
 * The engine provides read/write/edit/grep/glob/shell/background/get_info over
 * /tools; these are the ones glory-server does not, run in the browser:
 *
 *   - web_fetch:   GET a URL, reduce HTML to readable text, cap the size
 *   - web_search:  DuckDuckGo HTML results, parsed into title/url/snippet
 *   - todo_write:  replaces the conversation's todo ledger (todo store below)
 *   - notebook_edit: forwards to the engine's own file tools (read/write_file)
 *                    since the notebook lives on the server's machine
 *
 * spawn_subagent is not here: it needs the agentic loop and lives on the
 * agentic store (it runs a nested harness run).
 */

import { WEB_FETCH_MAX_CHARS, WEB_SEARCH_MAX_RESULTS } from '#lib/constants/index.ts';
import type { ToolExecutionResult } from '#lib/types/index.ts';

/** A todo item as the model sends it and the UI shows it. */
export interface TodoItem {
	content: string;
	status: 'pending' | 'in_progress' | 'completed';
}

export class BrowserToolsExtraService {
	/**
	 * Fetch a URL and return its readable text.
	 * Sends a normal browser UA (some hosts 403 obvious bots), strips scripts,
	 * styles, tags and collapses whitespace; JSON and text pass through.
	 */
	static async webFetch(args: Record<string, unknown>, signal?: AbortSignal): Promise<ToolExecutionResult> {
		const url = String(args.url ?? '').trim();

		if (!/^https?:\/\//i.test(url)) {
			return { content: 'web_fetch: url must be an absolute http(s) URL', isError: true };
		}

		const timeout = AbortSignal.timeout(30_000);
		const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;

		try {
			const response = await fetch(url, {
				headers: {
					Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,text/plain;q=0.8,*/*;q=0.5',
					'User-Agent':
						'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
				},
				signal: combined
			});

			if (!response.ok) {
				return { content: `web_fetch: ${url} answered ${response.status} ${response.statusText}`, isError: true };
			}

			const contentType = response.headers.get('content-type') ?? '';
			const raw = await response.text();
			const text = contentType.includes('html') ? htmlToText(raw) : raw.trim();
			const capped =
				text.length > WEB_FETCH_MAX_CHARS
					? `${text.slice(0, WEB_FETCH_MAX_CHARS)}\n\n[truncated at ${WEB_FETCH_MAX_CHARS} characters]`
					: text;

			return { content: `Fetched ${url} (${contentType || 'unknown type'}, ${raw.length} bytes)\n\n${capped}`, isError: false };
		} catch (cause) {
			const message = cause instanceof Error ? cause.message : String(cause);

			return { content: `web_fetch: ${url} failed: ${message}`, isError: true };
		}
	}

	/** DuckDuckGo HTML search, parsed client-side into structured results. */
	static async webSearch(args: Record<string, unknown>, signal?: AbortSignal): Promise<ToolExecutionResult> {
		const query = String(args.query ?? '').trim();

		if (!query) return { content: 'web_search: an empty query', isError: true };

		const timeout = AbortSignal.timeout(30_000);
		const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;

		try {
			const response = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
				headers: {
					Accept: 'text/html',
					'User-Agent':
						'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
				},
				signal: combined
			});

			if (!response.ok) {
				return { content: `web_search: search answered ${response.status}`, isError: true };
			}

			const html = await response.text();
			const results = parseDuckDuckGoResults(html).slice(0, WEB_SEARCH_MAX_RESULTS);

			if (results.length === 0) {
				return { content: `web_search: no results for "${query}"`, isError: false };
			}

			const lines = results.map(
				(r, i) => `${i + 1}. ${r.title}\n   ${r.url}\n   ${r.snippet}`
			);

			return { content: `Results for "${query}":\n\n${lines.join('\n\n')}`, isError: false };
		} catch (cause) {
			const message = cause instanceof Error ? cause.message : String(cause);

			return { content: `web_search: "${query}" failed: ${message}`, isError: true };
		}
	}

	/** Replace the conversation's todo ledger and answer with what is now on it. */
	static async todoWrite(args: Record<string, unknown>, todos: TodoItem[]): Promise<ToolExecutionResult> {
		void args;

		const list = Array.isArray(todos) ? todos : [];
		const lines = list.map((t) => {
			const mark = t.status === 'completed' ? '[x]' : t.status === 'in_progress' ? '[~]' : '[ ]';
			return `${mark} ${t.content}`;
		});

		return {
			content: list.length === 0 ? 'Todo list cleared.' : `Todo list (${list.length}):\n${lines.join('\n')}`,
			isError: false
		};
	}
}

/** Reduce an HTML document to readable text: drop scripts/styles/tags, keep line breaks, collapse blanks. */
export function htmlToText(html: string): string {
	return html
		.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
		.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
		.replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
		.replace(/<!--[\s\S]*?-->/g, ' ')
		.replace(/<\/(p|div|section|article|li|tr|h[1-6]|pre|blockquote)>/gi, '\n')
		.replace(/<br\s*\/?>/gi, '\n')
		.replace(/<[^>]+>/g, ' ')
		.replace(/&nbsp;/g, ' ')
		.replace(/&amp;/g, '&')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/[ \t]+/g, ' ')
		.replace(/\n\s*\n+/g, '\n\n')
		.trim();
}

/** Parse DuckDuckGo's HTML results page into title/url/snippet triples. */
export function parseDuckDuckGoResults(html: string): { title: string; url: string; snippet: string }[] {
	const results: { title: string; url: string; snippet: string }[] = [];
	// each organic result carries class="result__a" for the link and class="result__snippet"
	const linkPattern = /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;

	let match: RegExpExecArray | null;

	while ((match = linkPattern.exec(html)) !== null) {
		const url = decodeDuckDuckGoRedirect(match[1]);
		const title = htmlToText(match[2]);

		// the snippet follows in a result__snippet block, within the same result div
		const tail = html.slice(match.index, match.index + 4000);
		const snippetMatch = /class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/(?:a|div|td)>/i.exec(tail);
		const snippet = snippetMatch ? htmlToText(snippetMatch[1]).slice(0, 400) : '';

		if (title && url) results.push({ snippet, title, url });
	}

	return results;
}

/** DuckDuckGo links arrive as //duckduckgo.com/l/?uddg=<encoded target>; unwrap to the target URL. */
function decodeDuckDuckGoRedirect(href: string): string {
	try {
		const normalized = href.startsWith('//') ? `https:${href}` : href;
		const parsed = new URL(normalized, 'https://duckduckgo.com');
		const target = parsed.searchParams.get('uddg');

		return target ? decodeURIComponent(target) : normalized;
	} catch {
		return href;
	}
}
