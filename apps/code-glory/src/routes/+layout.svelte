<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';

	let { children } = $props();

	const links = [
		{ href: '/', label: 'Overview' },
		{ href: '/formats', label: 'Formats' },
		{ href: '/quantize', label: 'Quantize' }
	];
</script>

<div class="shell">
	<aside class="side">
		<div class="brand">
			<span class="mark">◆</span>
			<span class="name">Code Glory</span>
		</div>

		<nav>
			{#each links as link (link.href)}
				<a href={link.href} class:active={page.url.pathname === link.href}>{link.label}</a>
			{/each}
		</nav>

		<footer>Transformers-Fusion engine</footer>
	</aside>

	<main>
		{@render children()}
	</main>
</div>

<style>
	.shell {
		display: grid;
		grid-template-columns: 216px 1fr;
		min-height: 100vh;
	}

	.side {
		display: flex;
		flex-direction: column;
		gap: 24px;
		padding: 24px 16px;
		border-right: 1px solid color-mix(in oklab, currentColor 12%, transparent);
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 8px;
		font-weight: 600;
		letter-spacing: -0.01em;
	}

	.mark {
		color: var(--accent, #8b5cf6);
	}

	nav {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	nav a {
		padding: 8px 10px;
		border-radius: 8px;
		text-decoration: none;
		color: inherit;
		opacity: 0.72;
	}

	nav a:hover {
		opacity: 1;
		background: color-mix(in oklab, currentColor 8%, transparent);
	}

	nav a.active {
		opacity: 1;
		background: color-mix(in oklab, currentColor 12%, transparent);
	}

	footer {
		margin-top: auto;
		font-size: 12px;
		opacity: 0.5;
	}

	main {
		padding: 32px clamp(20px, 4vw, 48px);
		max-width: 1080px;
	}
</style>
