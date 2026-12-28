<script lang="ts">
	import { onMount } from 'svelte';
	import { fetchFormats, fetchModels } from '#lib/engine';
	import type { FormatEntry, ModelEntry } from '#lib/api';

	let formats: FormatEntry[] = $state([]);
	let models: ModelEntry[] = $state([]);
	let error = $state('');
	let loading = $state(true);

	onMount(async () => {
		try {
			const [ladder, listing] = await Promise.all([fetchFormats(), fetchModels()]);

			formats = ladder.formats ?? [];
			models = listing.data ?? [];
		} catch (cause) {
			error = cause instanceof Error ? cause.message : String(cause);
		} finally {
			loading = false;
		}
	});

	let bpwRange = $derived(
		formats.length
			? `${Math.min(...formats.map((f) => f.bpw)).toFixed(2)} – ${Math.max(...formats.map((f) => f.bpw)).toFixed(2)} BPW`
			: '—'
	);
</script>

<svelte:head><title>Code Glory — Overview</title></svelte:head>

<h1>Code Glory</h1>
<p class="lead">
	The code workspace for <strong>Transformers-Fusion</strong>. It talks to a glory-server over the
	engine's own HTTP routes: the live format ladder, the models the server carries, and re-quantizing
	a server-local <code>.quant</code> file.
</p>

{#if loading}
	<p class="muted">Talking to the engine…</p>
{:else if error}
	<div class="notice bad">
		<strong>The engine did not answer.</strong>
		<p>{error}</p>
		<p class="muted">
			Start <code>glory-server</code> (this app proxies <code>http://localhost:9931</code> in
			development) and reload.
		</p>
	</div>
{:else}
	<div class="cards">
		<section class="card">
			<h2>Formats</h2>
			<p class="big">{formats.length}</p>
			<p class="muted">live ladder, {bpwRange}</p>
			<a href="/formats">Open the ladder →</a>
		</section>

		<section class="card">
			<h2>Models</h2>
			<p class="big">{models.length}</p>
			<p class="muted">carried by this server</p>
			{#if models.length}
				<ul>
					{#each models.slice(0, 5) as model (model.id)}
						<li>{model.id}</li>
					{/each}
				</ul>
			{/if}
		</section>

		<section class="card">
			<h2>Quantize</h2>
			<p class="muted">Re-encode a server-local .quant file into any format on the ladder.</p>
			<a href="/quantize">Re-quantize →</a>
		</section>
	</div>
{/if}

<style>
	h1 {
		font-size: 28px;
		letter-spacing: -0.02em;
		margin: 0 0 8px;
	}

	.lead {
		max-width: 62ch;
		line-height: 1.6;
		opacity: 0.8;
		margin: 0 0 28px;
	}

	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
		gap: 16px;
	}

	.card {
		border: 1px solid color-mix(in oklab, currentColor 12%, transparent);
		border-radius: 12px;
		padding: 18px;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.card h2 {
		font-size: 13px;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		opacity: 0.6;
		margin: 0;
	}

	.big {
		font-size: 34px;
		font-weight: 600;
		letter-spacing: -0.03em;
		margin: 0;
	}

	.card ul {
		margin: 6px 0 0;
		padding-left: 18px;
		font-size: 13px;
		opacity: 0.8;
	}

	.card a {
		margin-top: auto;
		color: var(--accent, #8b5cf6);
		text-decoration: none;
		font-size: 14px;
	}

	.muted {
		opacity: 0.6;
		font-size: 13px;
		margin: 0;
	}

	.notice {
		border-radius: 12px;
		padding: 16px 18px;
		border: 1px solid color-mix(in oklab, #ef4444 45%, transparent);
		background: color-mix(in oklab, #ef4444 10%, transparent);
	}

	.notice p {
		margin: 6px 0 0;
	}
</style>
