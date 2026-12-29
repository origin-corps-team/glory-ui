/**
 * ApiModelService - user-named external models
 *
 * A user may name a model on an OpenAI-compatible gateway (a URL, an API key,
 * a model ID and an optional display name) in Settings. The model then joins
 * the model picker beside the glory-server ones, and the app treats it as a
 * chat model: the Code app additionally hands it the code tools, because there
 * the code tools are part of the workspace.
 *
 * The ID and the name are separate: the ID goes on the wire, the name is only
 * what the picker shows. The gateway URL and key live in this browser only.
 */

export interface ApiModelConfig {
	id: string;
	key: string;
	name: string;
	url: string;
}

export interface ApiModelProbeResult {
	ok: boolean;
	message: string;
	/** Round-trip time of the probe, in milliseconds. */
	ms: number;
}

/** The user's external model, when all four settings are filled. */
export function readApiModelConfig(settings: (key: string) => unknown): ApiModelConfig | null {
	const id = String(settings('apiModelId') ?? '').trim();
	const key = String(settings('apiModelKey') ?? '').trim();
	const name = String(settings('apiModelName') ?? '').trim();
	const url = String(settings('apiModelUrl') ?? '').trim();

	if (!id || !url) return null;

	return { id, key, name: name || id, url };
}

/** `https://host/v1` or `https://host` both reach `.../chat/completions`. */
export function completionsUrl(base: string): string {
	const trimmed = base.replace(/\/+$/, '');

	return trimmed.endsWith('/chat/completions') ? trimmed : `${trimmed}/chat/completions`;
}

/**
 * Probe the model: one minimal chat completion. A 200 with a choices array
 * means the model answered with the given URL, key and ID together; anything
 * else comes back as the gateway's own error text, unchanged, so the user can
 * fix the field it names.
 */
export async function probeApiModel(config: ApiModelConfig, signal?: AbortSignal): Promise<ApiModelProbeResult> {
	const startedAt = performance.now();

	if (!/^https?:\/\//i.test(config.url)) {
		return { message: 'The gateway URL must start with http:// or https://', ok: false, ms: 0 };
	}

	try {
		const response = await fetch(completionsUrl(config.url), {
			body: JSON.stringify({
				max_tokens: 1,
				messages: [{ content: 'ping', role: 'user' }],
				model: config.id,
				stream: false
			}),
			headers: {
				'Content-Type': 'application/json',
				...(config.key ? { Authorization: `Bearer ${config.key}` } : {})
			},
			method: 'POST',
			signal: signal ?? AbortSignal.timeout(20_000)
		});

		const text = await response.text();

		const ms = Math.round(performance.now() - startedAt);

		if (!response.ok) {
			return {
				message: `The gateway answered ${response.status}: ${text.slice(0, 300)}`,
				ok: false,
				ms
			};
		}

		try {
			const json = JSON.parse(text) as { choices?: unknown[] };

			return Array.isArray(json.choices) && json.choices.length > 0
				? { message: `The model answered (${config.id} at ${config.url}).`, ok: true, ms }
				: { message: `The gateway answered, but not with a completion: ${text.slice(0, 300)}`, ok: false, ms };
		} catch {
			return { message: `The gateway answered with something that is not JSON: ${text.slice(0, 300)}`, ok: false, ms };
		}
	} catch (cause) {
		const message = cause instanceof Error ? cause.message : String(cause);

		return { message: `Could not reach the gateway: ${message}`, ok: false, ms: Math.round(performance.now() - startedAt) };
	}
}

/**
 * Where a request for `model` goes, and with what headers.
 *
 * The configured API model answers on its own gateway, keyed with its own
 * API key; every other model goes to glory-server on the app's origin, where
 * the page's own auth headers apply. Callers spread `headers` over their usual
 * ones only when `external` is set (the gateway does not know glory-server's
 * headers).
 */
export interface RequestTarget {
	url: string;
	headers: Record<string, string>;
	external: boolean;
}

export function resolveRequestTarget(
	model: string | undefined,
	settings: (key: string) => unknown
): RequestTarget | null {
	const config = readApiModelConfig(settings);

	if (!config) return null;

	// the external model is matched by its id; a display-name match counts too,
	// so a picker that sends the shown name still reaches the gateway
	if (model !== config.id && model !== config.name) return null;

	return {
		external: true,
		headers: {
			'Content-Type': 'application/json',
			...(config.key ? { Authorization: `Bearer ${config.key}` } : {})
		},
		url: completionsUrl(config.url)
	};
}
