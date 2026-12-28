<script lang="ts">
	import { onMount } from 'svelte';
	import { fetchFormats } from '#lib/engine';
	import type { FormatEntry } from '#lib/api';

	let formats: FormatEntry[] = $state([]);
	let error = $state('');
	let query = $state('');

	onMount(async () => {
		try {
			formats = (await fetchFormats()).formats ?? [];
		} catch (cause) {
			error = cause instanceof Error ? cause.message : String(cause);
		}
	});

	let filtered = $derived(
		query.trim()
			? formats.filter((f) => `${f.name} ${f.alias ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()))
			: formats
	);
</script>

<svelte:head><title>Code Glory — Formats</title></svelte:head>

<h1>Format ladder</h1>
<p class="lead">Every format this server can encode, straight from <code>GET /quantize/formats</code>.</p>

{#if error}
	<div class="notice bad">{error}</div>
{:else}
	<input type="search" placeholder="Filter by name or alias…" bind:value={query} />

	<table>
		<thead>
			<tr>
				<th>ID</th>
				<th>Name</th>
				<th>Alias</th>
				<th class="num">BPW</th>
			</tr>
		</thead>
		<tbody>
			{#each filtered as format (format.id)}
				<tr>
					<td class="num muted">{format.id}</td>
					<td><code>{format.name}</code></td>
					<td><code class="muted">{format.alias ?? '—'}</code></td>
					<td class="num">{format.bpw.toFixed(2)}</td>
				</tr>
			{/each}
		</tbody>
	</table>

	{#if filtered.length === 0}
		<p class="muted">Nothing matches “{query}”.</p>
	{/if}
{/if}

<style>
	h1 {
		font-size: 26px;
		letter-spacing: -0.02em;
		margin: 0 0 6px;
	}

	.lead {
		opacity: 0.75;
		margin: 0 0 20px;
	}

	input {
		width: 100%;
		max-width: 360px;
		padding: 8px 12px;
		border-radius: 8px;
		border: 1px solid color-mix(in oklab, currentColor 16%, transparent);
		background: transparent;
		color: inherit;
		margin-bottom: 16px;
	}

	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 14px;
	}

	th {
		text-align: left;
		font-size: 12px;
		text-transform: uppercase;
		letter-spacing: 0.07em;
		opacity: 0.55;
		padding: 8px 10px;
		border-bottom: 1px solid color-mix(in oklab, currentColor 14%, transparent);
	}

	td {
		padding: 7px 10px;
		border-bottom: 1px solid color-mix(in oklab, currentColor 8%, transparent);
	}

	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}

	.muted {
		opacity: 0.55;
	}

	.notice.bad {
		border-radius: 10px;
		padding: 12px 14px;
		border: 1px solid color-mix(in oklab, #ef4444 45%, transparent);
		background: color-mix(in oklab, #ef4444 10%, transparent);
	}
</style>
