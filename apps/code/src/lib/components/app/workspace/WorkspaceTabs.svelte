<script lang="ts">
	/**
	 * WorkspaceTabs - the code app's right-side panel
	 *
	 * Claude-Code-style chrome the chat app does not carry: a column of tabs on
	 * the right edge (Changes, Files, Side chat, Background tasks), each showing
	 * live state from the stores and wired to real actions: Files lists the
	 * working directory through the engine's file_glob_search, Changes lists
	 * the same files for review, Side chat opens a fresh conversation beside
	 * the current one, Background tasks shows the task store.
	 *
	 * The panel opens at half the screen and can be dragged narrower or wider
	 * from its left edge (clamped to 25%..75% and remembered across reloads).
	 */
	import { backgroundTasksStore, conversationsStore } from '#lib/stores/index.ts';
	import { ToolsService } from '#lib/services/tools.service.ts';
	import { BuiltInTool } from '#lib/enums/index.ts';
	import {
		ChevronsLeft,
		ChevronsRight,
		Files,
		GitCompare,
		Loader as TaskIcon,
		MessageCircle
	} from '@lucide/svelte';
	import { SvelteSet } from 'svelte/reactivity';

	type TabId = 'changes' | 'files' | 'side-chat' | 'tasks';

	interface TabDef {
		id: TabId;
		label: string;
		icon: typeof Files;
	}

	const TABS: TabDef[] = [
		{ icon: GitCompare, id: 'changes', label: 'Changes' },
		{ icon: Files, id: 'files', label: 'Files' },
		{ icon: MessageCircle, id: 'side-chat', label: 'Side chat' },
		{ icon: TaskIcon, id: 'tasks', label: 'Background tasks' }
	];

	/** The share of the row the panel takes when it opens: half the screen. */
	const DEFAULT_WIDTH_RATIO = 0.5;
	const MIN_WIDTH_RATIO = 0.25;
	const MAX_WIDTH_RATIO = 0.75;
	const WIDTH_STORAGE_KEY = 'glory-ui.code.workspaceWidth';

	function storedRatio(): number {
		if (typeof globalThis.localStorage === 'undefined') return DEFAULT_WIDTH_RATIO;

		try {
			const raw = Number(localStorage.getItem(WIDTH_STORAGE_KEY));

			return Number.isFinite(raw) && raw >= MIN_WIDTH_RATIO && raw <= MAX_WIDTH_RATIO
				? raw
				: DEFAULT_WIDTH_RATIO;
		} catch {
			return DEFAULT_WIDTH_RATIO;
		}
	}

	let open = $state(false);
	let active: TabId = $state('files');
	let fileEntries: { path: string; type: string }[] = $state([]);
	let filesError = $state('');
	let ratio = $state(storedRatio());
	let resizing = $state(false);
	const opened = new SvelteSet<TabId>();

	const cwd = $derived(conversationsStore.activeConversation?.cwd ?? null);
	const tasks = $derived(backgroundTasksStore.tasks);
	const panelWidth = $derived(ratio * 100);

	async function show(id: TabId) {
		active = id;
		open = true;

		if (opened.has(id)) return;

		opened.add(id);

		if (id === 'files' || id === 'changes') {
			filesError = '';

			try {
				const result = await ToolsService.executeToolRaw(
					BuiltInTool.SERVER_FILE_GLOB_SEARCH,
					{ path: cwd ?? '.' },
					undefined,
					cwd ?? undefined
				);
				const entries = (result.entries ?? []) as { path: string; type: string }[];
				fileEntries = entries.slice(0, 200);
			} catch (cause) {
				filesError = cause instanceof Error ? cause.message : String(cause);
			}
		}
	}

	// The drag handle sits on the panel's left edge; the ratio is measured from
	// the row's full width, which is the window's client width on desktop.
	function startResize(event: PointerEvent) {
		event.preventDefault();
		resizing = true;
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
	}

	function moveResize(event: PointerEvent) {
		if (!resizing) return;

		const rowWidth = window.innerWidth;

		if (rowWidth <= 0) return;

		const next = (rowWidth - event.clientX) / rowWidth;

		ratio = Math.min(MAX_WIDTH_RATIO, Math.max(MIN_WIDTH_RATIO, next));
	}

	function endResize(event: PointerEvent) {
		if (!resizing) return;

		resizing = false;

		try {
			(event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
		} catch {
			// the pointer was already released
		}

		try {
			localStorage.setItem(WIDTH_STORAGE_KEY, String(ratio));
		} catch {
			// storage denied: the width stays for this session only
		}
	}

	function openSideChat() {
		void conversationsStore.openNewChat({ inNewTab: true });
	}
</script>

<!-- the collapsed strip: an edge button like Claude Code's panel toggle -->
{#if !open}
	<button
		class="flex w-10 shrink-0 flex-col items-center gap-2 border-l border-border/60 bg-background/60 py-3 text-muted-foreground transition-colors hover:text-foreground"
		onclick={() => (open = true)}
		title="Open the workspace panel"
		type="button"
	>
		<ChevronsLeft class="size-4" />
		{#each TABS as tab (tab.id)}
			<tab.icon class="size-4" />
		{/each}
	</button>
{:else}
	<aside
		class="relative flex shrink-0 flex-col border-l border-border/60 bg-background/70"
		style:width="{panelWidth}%"
		style:min-width="14rem"
	>
		<!-- the resize handle on the panel's left edge, over the border -->
		<button
			aria-label="Resize the workspace panel"
			class="absolute inset-y-0 -left-1 z-10 w-2 cursor-col-resize touch-none select-none bg-transparent hover:bg-accent/40 {resizing
				? 'bg-accent/50'
				: ''}"
			onpointercancel={endResize}
			onpointerdown={startResize}
			onpointermove={moveResize}
			onpointerup={endResize}
			type="button"
		></button>

		<header class="flex items-center gap-1 border-b border-border/60 px-2 py-1.5">
			{#each TABS as tab (tab.id)}
				<button
					class={[
						'flex items-center gap-1.5 rounded-md px-2 py-1 text-caption transition-colors',
						active === tab.id
							? 'bg-accent text-foreground'
							: 'text-muted-foreground hover:text-foreground'
					]}
					onclick={() => show(tab.id)}
					title={tab.label}
					type="button"
				>
					<tab.icon class="size-3.5" />
					<span class="hidden lg:inline">{tab.label}</span>
				</button>
			{/each}
			<button
				class="ml-auto rounded-md p-1 text-muted-foreground hover:text-foreground"
				onclick={() => (open = false)}
				title="Close the workspace panel"
				type="button"
			>
				<ChevronsRight class="size-4" />
			</button>
		</header>

		<div class="min-h-0 flex-1 overflow-y-auto p-3 text-body-sm">
			{#if active === 'files' || active === 'changes'}
				<p class="mb-2 text-caption text-muted-foreground">
					{cwd ?? 'No working directory set for this conversation'}
				</p>
				{#if filesError}
					<p class="text-destructive">{filesError}</p>
				{:else if fileEntries.length === 0}
					<p class="text-muted-foreground">Nothing listed yet.</p>
				{:else}
					<ul class="flex flex-col gap-0.5">
						{#each fileEntries as entry (entry.path)}
							<li class="truncate font-mono text-caption">{entry.path}</li>
						{/each}
					</ul>
				{/if}
			{:else if active === 'side-chat'}
				<button
					class="rounded-md bg-accent px-3 py-1.5 text-caption"
					onclick={openSideChat}
					type="button"
				>
					Open a side chat in a new tab
				</button>
			{:else if active === 'tasks'}
				{#if tasks.length === 0}
					<p class="text-muted-foreground">No background tasks in this conversation.</p>
				{:else}
					<ul class="flex flex-col gap-1">
						{#each tasks as task (task.id)}
							<li class="rounded-md border border-border/60 p-2 font-mono text-caption">
								{task.command}
							</li>
						{/each}
					</ul>
				{/if}
			{/if}
		</div>
	</aside>
{/if}
