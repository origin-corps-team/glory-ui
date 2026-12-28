<script lang="ts">
	/**
	 * ChatFormActionEffortSlider - the six-stop reasoning effort slider
	 *
	 * Ported from fusion/code/slider/effort (dsh-claude-effort-slider, MIT):
	 * the 28px track, the 26x32 white knob, the right-to-left dissolve into a
	 * pixel band at the top stop, per-row leftward pulses, and the same six
	 * stops. Where the original wrote DSH's four-level ladder, this writes the
	 * app's ReasoningEffort: Low, Medium, High, Extra High, Max and Ultra
	 * (Ultra forwards max and lights the band). The chip opens a popover;
	 * dragging previews, releasing commits; arrows/Home/End move it.
	 */
	import { REASONING_EFFORT_LABELS } from '#lib/constants/index.ts';
	import { ReasoningEffort } from '#lib/enums/index.ts';
	import { useReasoningMenu } from '#lib/hooks/use-reasoning-menu.svelte.ts';
	import { onMount } from 'svelte';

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
	const POPOVER_W = 308;
	const POPOVER_PAD = 16;
	const TRACK_W = POPOVER_W - POPOVER_PAD * 2;
	const CELL = TRACK_H / 6;
	const SWEEP_MS = 1600;

	const reasoning = useReasoningMenu();

	let open = $state(false);
	let anchor: HTMLButtonElement | null = $state(null);
	let popover: HTMLDivElement | null = $state(null);
	let canvas: HTMLCanvasElement | null = $state(null);
	let popLeft = $state(8);
	let popBottom = $state(0);
	let draft: number | null = $state(null);
	let dragging = $state(false);
	let dark = $state(true);
	let tip = $state(false);

	const activeIndex = $derived(
		Math.max(
			0,
			STOPS.findIndex((s) => s.effort === reasoning.currentEffort)
		)
	);
	const shownIndex = $derived(draft ?? activeIndex);
	const stop = $derived(STOPS[shownIndex]);

	// ── geometry helpers, straight from the original ──
	const clamp01 = (v: number) => (!(v > 0) ? 0 : v > 1 ? 1 : v);
	const pctFromIndex = (i: number) =>
		STOPS.length <= 1 ? 0 : Math.min(STOPS.length - 1, Math.max(0, i)) / (STOPS.length - 1);
	const indexFromPct = (p: number) =>
		STOPS.length <= 1 ? 0 : Math.round(clamp01(p) * (STOPS.length - 1));
	const xForPct = (p: number) => KNOB_W / 2 + clamp01(p) * (TRACK_W - KNOB_W);
	const pctFromX = (x: number) => clamp01((x - KNOB_W / 2) / (TRACK_W - KNOB_W));
	const percent = $derived(pctFromIndex(shownIndex));
	const knobX = $derived(xForPct(percent));

	function hash01(a: number, b: number, c: number) {
		let h = (a | 0) * 374761393 + (b | 0) * 668265263 + (c | 0) * 1274126177;

		h = (h ^ (h >>> 13)) * 1274126177;
		h ^= h >>> 16;

		return ((h >>> 0) % 100000) / 100000;
	}

	const mergeCache = new Map<string, Uint8Array>();

	function getMergeMap(cols: number, rows: number): Uint8Array {
		const key = `${cols}x${rows}`;
		const cached = mergeCache.get(key);

		if (cached) return cached;

		const map = new Uint8Array(cols * rows);

		for (let r = 0; r < rows; r += 1) {
			for (let c = 0; c < cols; c += 1) {
				const i = r * cols + c;

				if (map[i]) continue;

				const h = hash01(c, r, 91);

				if (h < 0.02 && c + 1 < cols && r + 1 < rows && !map[i + 1] && !map[i + cols] && !map[i + cols + 1]) {
					map[i] = 1;
					map[i + 1] = 2;
					map[i + cols] = 2;
					map[i + cols + 1] = 2;
				} else if (h < 0.06 && c + 1 < cols && !map[i + 1]) {
					map[i] = 3;
					map[i + 1] = 2;
				} else if (h < 0.08 && r + 1 < rows && !map[i + cols]) {
					map[i] = 4;
					map[i + cols] = 2;
				}
			}
		}

		mergeCache.set(key, map);

		return map;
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

	/** One frame of the pixel band: right-to-left dissolve in, then per-row pulses. */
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
			wash.addColorStop(0, 'rgba(112,78,162,0)');
			wash.addColorStop(s1, 'rgba(112,78,162,0)');
			wash.addColorStop(s2, 'rgba(118,84,169,0.3)');
			wash.addColorStop(1, 'rgba(116,84,170,0.75)');
		} else {
			wash.addColorStop(0, 'rgba(142,118,192,0)');
			wash.addColorStop(s1, 'rgba(142,118,192,0)');
			wash.addColorStop(s2, 'rgba(142,118,192,0.45)');
			wash.addColorStop(1, 'rgba(142,118,192,1)');
		}

		ctx.globalAlpha = 1;
		ctx.fillStyle = wash;
		ctx.fillRect(0, 0, w, h);

		const cols = Math.ceil(w / CELL);
		const rows = Math.ceil(h / CELL);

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
				const baseAlpha = 0.04 + 0.96 * vis;
				const gridAlpha = clamp01(baseAlpha * appear * (0.9 + 0.1 * hash01(col, row, 29)));

				if (gridAlpha < 0.008) continue;

				const y = row * CELL;
				const size = CELL * 0.72;
				const purple = isDark ? [208, 192, 246] : [150, 130, 205];

				ctx.globalAlpha = Math.min(1, gridAlpha * 0.55);
				ctx.fillStyle = `rgb(${purple[0]},${purple[1]},${purple[2]})`;
				fillRoundRect(ctx, x + 0.5, y + 0.5, size, size, 1.1);

				let whiteAmt = clamp01(pulse * (0.35 + 0.65 * t)) * (0.55 + 0.45 * hash01(col, row, 71));

				if (progress < 0.999) {
					const flash = clamp01(1 - (t - front) / 0.16) * (0.55 + 0.45 * hash01(col, row, 73));

					whiteAmt = Math.max(whiteAmt, flash);
				}

				if (whiteAmt > 0.03 && flick > 0.2) {
					ctx.globalAlpha = Math.min(1, gridAlpha * (0.1 + 0.72 * whiteAmt));
					ctx.fillStyle = isDark ? 'rgb(220,204,255)' : 'rgb(214,202,242)';
					fillRoundRect(ctx, x + 0.5, y + 0.5, size, size, 0.7);
				}
			}
		}

		ctx.globalAlpha = 1;
	}

	// Start the sweep when the popover first shows the ultra stop.
	let sweepStart = 0;

	onMount(() => {
		dark = !document.documentElement.classList.contains('light');
	});

	$effect(() => {
		if (!open || !canvas || !stop.ultra) return;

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

			const progress = Math.min(1, (now - sweepStart) / SWEEP_MS);

			paintDither(ctx, TRACK_W, TRACK_H, dark, progress, (now - sweepStart) / 1000);
			raf = requestAnimationFrame(frame);
		};

		raf = requestAnimationFrame(frame);

		return () => cancelAnimationFrame(raf);
	});

	function openAt() {
		if (!anchor) return;

		const rect = anchor.getBoundingClientRect();

		popLeft = Math.max(8, Math.min(rect.right - POPOVER_W, window.innerWidth - POPOVER_W - 8));
		popBottom = window.innerHeight - rect.top + 10;
		open = true;
	}

	$effect(() => {
		if (!open) return;

		const onDown = (e: MouseEvent) => {
			if (popover?.contains(e.target as Node) || anchor?.contains(e.target as Node)) return;

			open = false;
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') open = false;
		};

		document.addEventListener('mousedown', onDown, true);
		document.addEventListener('keydown', onKey, true);

		return () => {
			document.removeEventListener('mousedown', onDown, true);
			document.removeEventListener('keydown', onKey, true);
		};
	});

	function indexAt(clientX: number): number {
		if (!anchor) return 0;

		const track = popover?.querySelector<HTMLElement>('.es-track');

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

<button
	bind:this={anchor}
	class={[
		'inline-flex h-6 items-center rounded-md px-1.5 text-caption font-medium transition-colors',
		stop.ultra || reasoning.currentEffort === ReasoningEffort.ULTRA
			? 'bg-violet-500/20 text-violet-300 hover:bg-violet-500/30'
			: 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground'
	]}
	onclick={() => (open ? (open = false) : openAt())}
	title="Reasoning effort: {chipLabel}"
	type="button"
>
	{chipLabel}
</button>

{#if open}
	<div
		bind:this={popover}
		class="fixed z-50 w-[308px] rounded-2xl border border-border bg-popover/98 px-4 pt-3.5 pb-4 text-popover-foreground shadow-xl backdrop-blur-md"
		style:left="{popLeft}px"
		style:bottom="{popBottom}px"
		role="group"
		aria-label="Reasoning effort"
	>
		<div class="flex items-center justify-between gap-2.5">
			<div class="text-[17px] font-medium leading-6 tracking-wide text-muted-foreground">
				Effort
				<span class="ml-1.5 inline-block font-semibold transition-colors {stop.ultra
					? 'text-violet-300'
					: 'text-foreground'}">{stop.label}</span
				>
			</div>

			<button
				class="grid size-5 place-items-center rounded-full border border-border text-caption text-muted-foreground hover:text-foreground"
				onclick={() => (tip = !tip)}
				title="About effort"
				type="button">?</button
			>
		</div>

		{#if tip}
			<p class="mt-2.5 text-[11.5px] leading-4 text-muted-foreground">
				Higher tiers think longer. Ultra runs at max thinking and fans out subagents.
			</p>
		{/if}

		<div class="mt-4 flex justify-between text-caption text-muted-foreground">
			<span>Faster</span><span>Smarter</span>
		</div>

		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<div
			aria-valuemax={STOPS.length - 1}
			aria-valuemin={0}
			aria-valuenow={shownIndex}
			aria-valuetext={stop.label}
			class="es-track relative mt-2 h-7 touch-none select-none rounded-full bg-muted outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
			onkeydown={keyDown}
			onpointercancel={pointerUp}
			onpointerdown={pointerDown}
			onpointermove={pointerMove}
			onpointerup={pointerUp}
			role="slider"
			tabindex="0"
		>
			<span
				class="pointer-events-none absolute inset-y-0 left-0 overflow-hidden rounded-full bg-border"
				style:width={stop.ultra ? '100%' : `${knobX}px`}
			>
				{#if stop.ultra && canvas === null && dragging === false}
					<!-- canvas mounts below once bound -->
				{/if}
			</span>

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
				class="pointer-events-none absolute top-1/2 rounded-lg bg-white shadow-md ring-1 ring-black/10"
				style:left="{knobX}px"
				style:width="{KNOB_W}px"
				style:height="{KNOB_H}px"
				style:margin-top="{-KNOB_H / 2}px"
				style:margin-left="{-KNOB_W / 2}px"
			></span>
		</div>
	</div>
{/if}
