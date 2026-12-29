<script lang="ts">
	/**
	 * ChatFormActionEffortSlider - the reasoning controller
	 *
	 * One chip carries the whole reasoning control: a lightbulb icon and the
	 * current stop's name. It opens a dropdown holding the effort explanation,
	 * the reasoning levels as rows, and the six-stop slider underneath them
	 * (Low, Medium, High, Extra High, Max, Ultra). The slider is ported from
	 * fusion/code/slider/effort (dsh-claude-effort-slider, MIT): 28px track,
	 * 26x32 knob, a right-to-left dissolve into a pixel band at Ultra with
	 * per-row pulses, dragging previews and releasing commits. Colours come
	 * from the app's own theme tokens, so it follows light and dark instead
	 * of carrying the original's purple.
	 */
	import * as DropdownMenu from '@origin-corps/glory-ui/ui/dropdown-menu';
	import { Lightbulb } from '@lucide/svelte';
	import { REASONING_EFFORT_LABELS } from '#lib/constants/index.ts';
	import { ReasoningEffort } from '#lib/enums/index.ts';
	import { useReasoningMenu } from '#lib/hooks/use-reasoning-menu.svelte.ts';

	interface Stop {
		key: string;
		label: string;
		effort: ReasoningEffort;
		ultra?: boolean;
	}

	const STOPS: Stop[] = [
		{ effort: ReasoningEffort.LOW, key: 'low', label: 'Low' },
		{ effort: ReasoningEffort.MEDIUM, key: 'medium', label: 'Medium' },
		{ effort: ReasoningEffort.HIGH, key: 'high', label: 'High' },
		{ effort: ReasoningEffort.XHIGH, key: 'extra', label: 'Extra High' },
		{ effort: ReasoningEffort.MAX, key: 'max', label: 'Max' },
		{ effort: ReasoningEffort.ULTRA, key: 'ultra', label: 'Ultra', ultra: true }
	];

	const TRACK_H = 28;
	const KNOB_W = 26;
	const KNOB_H = 32;
	const KNOB_R = 8;
	const TRACK_W = 276;
	const CELL = TRACK_H / 6;
	const SWEEP_MS = 1600;

	const reasoning = useReasoningMenu();

	let canvas: HTMLCanvasElement | null = $state(null);
	let track: HTMLDivElement | null = $state(null);
	let draft: number | null = $state(null);
	let dragging = $state(false);
	let dark = $state(true);

	const activeIndex = $derived(
		Math.max(
			0,
			STOPS.findIndex((s) => s.effort === reasoning.currentEffort)
		)
	);
	const shownIndex = $derived(draft ?? activeIndex);
	const stop = $derived(STOPS[shownIndex]);

	const clamp01 = (v: number) => (!(v > 0) ? 0 : v > 1 ? 1 : v);
	const pctFromIndex = (i: number) =>
		STOPS.length <= 1 ? 0 : Math.min(STOPS.length - 1, Math.max(0, i)) / (STOPS.length - 1);
	const indexFromPct = (p: number) =>
		STOPS.length <= 1 ? 0 : Math.round(clamp01(p) * (STOPS.length - 1));
	const xForPct = (p: number) => KNOB_W / 2 + clamp01(p) * (TRACK_W - KNOB_W);
	const pctFromX = (x: number) => clamp01((x - KNOB_W / 2) / (TRACK_W - KNOB_W));
	const percent = $derived(pctFromIndex(shownIndex));
	const knobX = $derived(xForPct(percent));

	function syncTheme() {
		if (typeof document === 'undefined') return;
		dark = !document.documentElement.classList.contains('light');
	}

	function hash01(a: number, b: number, c: number) {
		let h = (a | 0) * 374761393 + (b | 0) * 668265263 + (c | 0) * 1274126177;

		h = (h ^ (h >>> 13)) * 1274126177;
		h ^= h >>> 16;

		return ((h >>> 0) % 100000) / 100000;
	}

	function valueNoise(col: number, row: number, timeSec: number, speed: number, seed: number) {
		const tt = timeSec * speed + hash01(col, row, seed) * 17;
		const step = Math.floor(tt);
		const f = tt - step;
		const e = f * f * (3 - 2 * f);
		const a = hash01(col, row, (step % 997) + seed * 11);
		const b = hash01(col, row, ((step + 1) % 997) + seed * 11);

		return a + (b - a) * e;
	}

	function fillRoundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
		ctx.beginPath();
		ctx.moveTo(x + r, y);
		ctx.lineTo(x + w - r, y);
		ctx.quadraticCurveTo(x + w, y, x + w, y + r);
		ctx.lineTo(x + w, y + h - r);
		ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
		ctx.lineTo(x + r, y + h);
		ctx.quadraticCurveTo(x, y + h, x, y + h - r);
		ctx.lineTo(x, y + r);
		ctx.quadraticCurveTo(x, y, x + r, y);
		ctx.closePath();
		ctx.fill();
	}

	// theme-tinted pixel band: the current foreground colour, brighter toward the right
	function paintDither(
		ctx: CanvasRenderingContext2D,
		w: number,
		h: number,
		isDark: boolean,
		progress: number,
		timeSec: number
	) {
		ctx.clearRect(0, 0, w, h);

		const k = 1 - progress;
		const s1 = Math.max(0, Math.min(1, k - 0.08));
		const s2 = Math.max(s1, Math.min(1, k + 0.18));
		const wash = ctx.createLinearGradient(0, 0, w, 0);

		if (isDark) {
			wash.addColorStop(0, 'rgba(255,255,255,0)');
			wash.addColorStop(s1, 'rgba(255,255,255,0)');
			wash.addColorStop(s2, 'rgba(255,255,255,0.10)');
			wash.addColorStop(1, 'rgba(255,255,255,0.30)');
		} else {
			wash.addColorStop(0, 'rgba(15,23,42,0)');
			wash.addColorStop(s1, 'rgba(15,23,42,0)');
			wash.addColorStop(s2, 'rgba(15,23,42,0.06)');
			wash.addColorStop(1, 'rgba(15,23,42,0.18)');
		}

		ctx.globalAlpha = 1;
		ctx.fillStyle = wash;
		ctx.fillRect(0, 0, w, h);

		const cols = Math.ceil(w / CELL);
		const rows = Math.ceil(h / CELL);
		const pixel = isDark ? [236, 236, 241] : [60, 64, 74];

		for (let col = 0; col < cols; col += 1) {
			const x = col * CELL;
			const t = clamp01(x / Math.max(1, w));
			const base = clamp01((0.92 + 0.08 * t) * (0.25 + 0.75 * hash01(col, 0, 7)));

			if (base < 0.05) continue;

			for (let row = 0; row < rows; row += 1) {
				const front = 1 - progress;
				const edgeJit = (hash01(col, row, 31) - 0.5) * 0.05;

				if (t < front + edgeJit) continue;

				const appear = 0.35 + 0.65 * clamp01((t - front - edgeJit) / 0.04);
				const rowWaves = 3 + Math.floor(hash01(0, row, 47) * 5);
				const rowSpeed = 5 + 10 * hash01(0, row, 43);
				const rowPhase = hash01(0, row, 53) * Math.PI * 2;
				let u1 = ((t * rowWaves * Math.PI * 2 + timeSec * rowSpeed + rowPhase) / (Math.PI * 2)) % 1;

				if (u1 < 0) u1 += 1;

				const pulse = Math.pow(1 - u1, 2.6 + 3.4 * hash01(col, row, 17)) * 0.85;
				const flick = valueNoise(col, row, timeSec, 1.5, 5);
				const vis = clamp01((t - 0.2) / 0.18);
				const gridAlpha = clamp01((0.04 + 0.96 * vis) * appear * (0.9 + 0.1 * hash01(col, row, 29)));

				if (gridAlpha < 0.008) continue;

				const y = row * CELL;
				const size = CELL * 0.72;

				ctx.globalAlpha = Math.min(1, gridAlpha * 0.55);
				ctx.fillStyle = `rgb(${pixel[0]},${pixel[1]},${pixel[2]})`;
				fillRoundRect(ctx, x + 0.5, y + 0.5, size, size, 1.1);

				let whiteAmt = clamp01(pulse * (0.35 + 0.65 * t)) * (0.55 + 0.45 * hash01(col, row, 71));

				if (progress < 0.999) {
					const flash = clamp01(1 - (t - front) / 0.16) * (0.55 + 0.45 * hash01(col, row, 73));

					whiteAmt = Math.max(whiteAmt, flash);
				}

				if (whiteAmt > 0.03 && flick > 0.2) {
					ctx.globalAlpha = Math.min(1, gridAlpha * (0.1 + 0.72 * whiteAmt));
					ctx.fillStyle = isDark ? 'rgb(255,255,255)' : 'rgb(255,255,255)';
					fillRoundRect(ctx, x + 0.5, y + 0.5, size, size, 0.7);
				}
			}
		}

		ctx.globalAlpha = 1;
	}

	let sweepStart = 0;

	// the band runs only while the menu is open on the Ultra stop; the canvas
	// unmounts with the menu and the effect stops with it
	$effect(() => {
		syncTheme();

		if (!canvas || !stop.ultra) return;

		const ctx = canvas.getContext('2d');

		if (!ctx) return;

		const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));

		canvas.width = Math.round(TRACK_W * dpr);
		canvas.height = Math.round(TRACK_H * dpr);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

		sweepStart = 0;

		let raf = 0;
		const frame = (now: number) => {
			if (sweepStart === 0) sweepStart = now;

			paintDither(ctx, TRACK_W, TRACK_H, dark, Math.min(1, (now - sweepStart) / SWEEP_MS), (now - sweepStart) / 1000);
			raf = requestAnimationFrame(frame);
		};

		raf = requestAnimationFrame(frame);

		return () => cancelAnimationFrame(raf);
	});

	function indexAt(clientX: number): number {
		if (!track) return 0;

		const rect = track.getBoundingClientRect();

		if (rect.width <= 0) return 0;

		return indexFromPct(pctFromX(clientX - rect.left));
	}

	function commit(index: number) {
		draft = null;
		reasoning.select({ label: STOPS[index].label, value: STOPS[index].effort });
	}

	function pointerDown(e: PointerEvent) {
		e.preventDefault();
		dragging = true;

		try {
			(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		} catch {
			// capture is best-effort
		}

		draft = indexAt(e.clientX);
	}

	function pointerMove(e: PointerEvent) {
		if (!dragging) return;

		const next = indexAt(e.clientX);

		if (next !== draft) draft = next;
	}

	function pointerUp(e: PointerEvent) {
		if (!dragging) return;

		dragging = false;

		try {
			(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
		} catch {
			// already released
		}

		commit(indexAt(e.clientX));
	}

	function keyDown(e: KeyboardEvent) {
		let next = shownIndex;

		if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = Math.max(0, shownIndex - 1);
		else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = Math.min(STOPS.length - 1, shownIndex + 1);
		else if (e.key === 'Home') next = 0;
		else if (e.key === 'End') next = STOPS.length - 1;
		else return;

		e.preventDefault();
		commit(next);
	}

	const chipLabel = $derived(REASONING_EFFORT_LABELS[reasoning.currentEffort] ?? stop.label);
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<button
				{...props}
				aria-label="Reasoning effort: {chipLabel}"
				class="inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-caption font-medium text-muted-foreground transition-colors hover:bg-muted-foreground/15 hover:text-foreground data-[state=open]:bg-muted-foreground/15 data-[state=open]:text-foreground"
				title="Reasoning effort: {chipLabel}"
				type="button"
			>
				<Lightbulb class="size-3.5 shrink-0" />
				<span>{chipLabel}</span>
			</button>
		{/snippet}
	</DropdownMenu.Trigger>

	<DropdownMenu.Content align="end" class="w-[300px] p-3">
		<!-- effort explanation, the levels as rows, then the slider below them -->
		<p class="mb-2 text-caption leading-4 text-muted-foreground">
			Higher tiers think longer. Ultra runs at max thinking and fans out subagents.
		</p>

		{#each reasoning.levels as level (level.value)}
			{@const tokenLabel = reasoning.tokenLabel(level)}

			<DropdownMenu.Item
				class="h-7 gap-2 px-1.5 text-caption"
				onSelect={(e) => {
					e.preventDefault();
					reasoning.select(level);
				}}
			>
				{#if reasoning.isSelected(level)}
					<span class="size-1.5 shrink-0 rounded-full bg-foreground"></span>
				{:else}
					<span class="size-1.5 shrink-0 rounded-full border border-muted-foreground/50"></span>
				{/if}

				<span class="min-w-0 flex-1 truncate">{level.label}</span>

				{#if tokenLabel}
					<span class="shrink-0 text-caption text-muted-foreground opacity-60">{tokenLabel}</span>
				{/if}
			</DropdownMenu.Item>
		{/each}

		<div class="my-2 border-t border-border/60"></div>

		<div class="flex justify-between px-0.5 text-caption text-muted-foreground">
			<span>Faster</span><span>Smarter</span>
		</div>

		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<div
			aria-valuemax={STOPS.length - 1}
			aria-valuemin={0}
			aria-valuenow={shownIndex}
			aria-valuetext={stop.label}
			bind:this={track}
			class="relative mt-2 h-7 touch-none select-none rounded-full bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring"
			onkeydown={keyDown}
			onpointercancel={pointerUp}
			onpointerdown={pointerDown}
			onpointermove={pointerMove}
			onpointerup={pointerUp}
			role="slider"
			style:width="{TRACK_W}px"
			tabindex="0"
		>
			<span
				class="pointer-events-none absolute inset-y-0 left-0 overflow-hidden rounded-full bg-border"
				style:width={stop.ultra ? '100%' : `${knobX}px`}
			></span>

			{#if stop.ultra}
				<canvas bind:this={canvas} aria-hidden="true" class="pointer-events-none absolute inset-0 h-full w-full"></canvas>
			{/if}

			{#each STOPS as s, i (s.key)}
				<span
					class="pointer-events-none absolute top-1/2 size-[2.5px] -translate-x-1/2 -translate-y-1/2 rounded-full {i <=
					shownIndex
						? 'bg-foreground/95'
						: 'bg-foreground/30'} {stop.ultra ? 'opacity-0' : ''}"
					style:left="{xForPct(pctFromIndex(i))}px"
				></span>
			{/each}

			<span
				class="pointer-events-none absolute top-1/2 rounded-lg bg-white shadow-(--elevation-surface) ring-1 ring-black/10"
				style:left="{knobX}px"
				style:width="{KNOB_W}px"
				style:height="{KNOB_H}px"
				style:margin-top="{-KNOB_H / 2}px"
				style:margin-left="{-KNOB_W / 2}px"
			></span>
		</div>

		<p class="mt-2 text-right text-caption text-muted-foreground">
			{stop.label}
		</p>
	</DropdownMenu.Content>
</DropdownMenu.Root>
