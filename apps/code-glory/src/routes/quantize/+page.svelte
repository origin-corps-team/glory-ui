<script lang="ts">
	import { onMount } from 'svelte';
	import { fetchFormats, quantize } from '#lib/engine';
	import type { FormatEntry, QuantizeResponse } from '#lib/api';

	let formats: FormatEntry[] = $state([]);
	let model = $state('');
	let format = $state('');
	let output = $state('');
	let busy = $state(false);
	let error = $state('');
	let result: QuantizeResponse | null = $state(null);

	onMount(async () => {
		try {
			formats = (await fetchFormats()).formats ?? [];
			format = formats[0]?.name ?? '';
		} catch (cause) {
			error = cause instanceof Error ? cause.message : String(cause);
		}
	});

	async function run(event: SubmitEvent) {
		event.preventDefault();
		busy = true;
		error = '';
		result = null;

		try {
			result = await quantize(model, format, output);
		} catch (cause) {
			error = cause instanceof Error ? cause.message : String(cause);
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head><title>Code Glory — Quantize</title></svelte:head>

<h1>Re-quantize</h1>
<p class="lead">
	Re-encode a <code>.quant</code> file that lives on the engine's machine into any format on the
	ladder. The server runs the conversion synchronously and answers with the written file.
</p>

<form onsubmit={run}>
	<label>
		<span>Input <code>.quant</code> path (on the server)</span>
		<input bind:value={model} required placeholder="C:/models/run.quant" />
	</label>

	<label>
		<span>Target format</span>
		<select bind:value={format} required>
			{#each formats as entry (entry.id)}
				<option value={entry.name}>{entry.name} — {entry.bpw.toFixed(2)} BPW</option>
			{/each}
		</select>
	</label>

	<label>
		<span>Output path (optional)</span>
		<input bind:value={output} placeholder="defaults beside the input" />
	</label>

	<button type="submit" disabled={busy || !model || !format}>
		{busy ? 'Quantizing…' : 'Quantize'}
	</button>
</form>

{#if error}
	<div class="notice bad">{error}</div>
{/if}

{#if result}
	<div class="notice good">
		<strong>Written.</strong>
		<dl>
			<dt>File</dt>
			<dd><code>{result.output}</code></dd>
			<dt>Format</dt>
			<dd><code>{result.format}</code></dd>
			{#if result.bytes !== undefined}
				<dt>Size</dt>
				<dd>{result.bytes.toLocaleString()} bytes</dd>
			{/if}
			{#if result.blocks !== undefined}
				<dt>Blocks</dt>
				<dd>{result.blocks.toLocaleString()}</dd>
			{/if}
		</dl>
	</div>
{/if}

<style>
	h1 {
		font-size: 26px;
		letter-spacing: -0.02em;
		margin: 0 0 6px;
	}

	.lead {
		opacity: 0.75;
		max-width: 62ch;
		line-height: 1.55;
		margin: 0 0 22px;
	}

	form {
		display: flex;
		flex-direction: column;
		gap: 14px;
		max-width: 560px;
	}

	label {
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 13px;
	}

	label > span {
		opacity: 0.7;
	}

	input,
	select {
		padding: 9px 12px;
		border-radius: 8px;
		border: 1px solid color-mix(in oklab, currentColor 16%, transparent);
		background: transparent;
		color: inherit;
		font: inherit;
	}

	button {
		align-self: flex-start;
		padding: 10px 18px;
		border-radius: 9px;
		border: none;
		background: var(--accent, #8b5cf6);
		color: white;
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}

	button:disabled {
		opacity: 0.45;
		cursor: default;
	}

	.notice {
		margin-top: 20px;
		border-radius: 12px;
		padding: 14px 16px;
		max-width: 560px;
	}

	.notice.bad {
		border: 1px solid color-mix(in oklab, #ef4444 45%, transparent);
		background: color-mix(in oklab, #ef4444 10%, transparent);
	}

	.notice.good {
		border: 1px solid color-mix(in oklab, #22c55e 45%, transparent);
		background: color-mix(in oklab, #22c55e 8%, transparent);
	}

	dl {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 4px 16px;
		margin: 10px 0 0;
		font-size: 14px;
	}

	dt {
		opacity: 0.6;
	}

	dd {
		margin: 0;
	}
</style>
