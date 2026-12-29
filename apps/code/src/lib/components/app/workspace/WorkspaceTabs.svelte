<script lang="ts">
	/**
	 * WorkspaceTabs - the code app's right-side panel
	 *
	 * Claude-Code-style chrome the chat app does not carry: a column of tabs on
	 * the right edge (Changes, Files, Background tasks), each showing live state
	 * from the stores and wired to real actions: Files lists the working
	 * directory through the engine's file_glob_search, Changes lists the same
	 * files for review, Background tasks shows the task store.
	 *
	 * Clicking a file opens it in a viewer: the content comes from the engine's
	 * read_file tool and is drawn with the same syntax highlighting the chat
	 * uses, with byte size and line count in the header.
	 *
	 * The panel opens at half the screen and can be dragged narrower or wider
	 * from its left edge (clamped to 25%..75% and remembered across reloads).
	 */
	import { backgroundTasksStore, conversationsStore } from '#lib/stores/index.ts';
	import { ToolsService } from '#lib/services/tools.service.ts';
	import { BuiltInTool } from '#lib/enums/index.ts';
	import { SyntaxHighlightedCode } from '#lib/components/app/index.ts';
	import { CODE_BLOCK, MAX_HEIGHT_CODE_BLOCK } from '#lib/constants/index.ts';
	import { getFileTypeByExtension } from '#lib/utils/index.ts';
	import { ArrowLeft, ChevronsLeft, ChevronsRight, Files, GitCompare, Loader as TaskIcon } from '@lucide/svelte';
	import { SvelteSet } from 'svelte/reactivity';

	type TabId = 'changes' | 'files' | 'tasks';

	interface TabDef {
		id: TabId;
		label: string;
		icon: typeof Files;
	}

	interface OpenFile {
		path: string;
		lines: number;
		bytes: number;
		content: string;
		/** For a diff view: the two-letter porcelain status that was clicked. */
		status?: string;
		/** Whether the shown content is a unified diff rather than the file. */
		diff?: boolean;
	}

	const TABS: TabDef[] = [
		{ icon: GitCompare, id: 'changes', label: 'Changes' },
		{ icon: Files, id: 'files', label: 'Files' },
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

	// Plain text when the path has no known extension.
	function languageForPath(path: string): string {
		return (
			getFileTypeByExtension(path)?.replace(CODE_BLOCK.TEXT_LANGUAGE_PREFIX_REGEX, '') ??
			CODE_BLOCK.DEFAULT_LANGUAGE
		);
	}

	let open = $state(false);
	let active: TabId = $state('files');
	let fileEntries: { path: string; type: string }[] = $state([]);
	let changedEntries: { path: string; status: string }[] = $state([]);
	let filesError = $state('');
	let changesError = $state('');
	let ratio = $state(storedRatio());
	let resizing = $state(false);
	let openFile = $state<OpenFile | null>(null);
	let fileLoading = $state(false);
	let fileError = $state('');
	const opened = new SvelteSet<TabId>();

	const cwd = $derived(conversationsStore.activeConversation?.cwd ?? null);
	const tasks = $derived(backgroundTasksStore.tasks);
	const panelWidth = $derived(ratio * 100);

	async function show(id: TabId) {
		active = id;
		open = true;
		openFile = null;
		fileError = '';

		if (opened.has(id)) return;

		opened.add(id);

		if (id === 'files') {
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
		} else if (id === 'changes') {
			changesError = '';

			try {
				const result = await ToolsService.executeToolRaw(
					BuiltInTool.SERVER_EXEC_SHELL_COMMAND,
					{
						command: 'git status --porcelain --untracked-files=normal',
						description: 'List changed files'
					},
					undefined,
					cwd ?? undefined
				);
				const output =
					typeof result.plain_text_response === 'string' ? result.plain_text_response : '';
				// porcelain v1: XY<space>path, with a ` -> ` rename arrow on renames
				changedEntries = output
					.split('\n')
					.map((line) => line.trimEnd())
					.filter((line) => line.length > 3)
					.map((line) => {
						const status = line.slice(0, 2).trim();
						const rest = line.slice(3);
						const path = rest.includes(' -> ') ? rest.split(' -> ').pop()! : rest;

						return { path, status };
					})
					.slice(0, 200);
			} catch (cause) {
				changesError = cause instanceof Error ? cause.message : String(cause);
			}
		}
	}

	async function viewFile(path: string) {
		fileLoading = true;
		fileError = '';

		try {
			const result = await ToolsService.executeToolRaw(
				BuiltInTool.SERVER_READ_FILE,
				{ path },
				undefined,
				cwd ?? undefined
			);

			if (typeof result.error === 'string') {
				fileError = result.error;
				openFile = null;
			} else {
				const content =
					typeof result.plain_text_response === 'string' ? result.plain_text_response : '';

				openFile = {
					bytes: typeof result.size_bytes === 'number' ? result.size_bytes : content.length,
					content,
					lines: content === '' ? 0 : content.split('\n').length,
					path
				};
			}
		} catch (cause) {
			fileError = cause instanceof Error ? cause.message : String(cause);
		} finally {
			fileLoading = false;
		}
	}

	async function viewDiff(path: string, status: string) {
		fileLoading = true;
		fileError = '';

		try {
			// an untracked file has no diff; show its content instead
			const command =
				status === '??'
					? `git diff --no-index -- /dev/null "${path}"`
					: `git diff HEAD -- "${path}"`;

			const result = await ToolsService.executeToolRaw(
				BuiltInTool.SERVER_EXEC_SHELL_COMMAND,
				{ command, description: `Show the diff of ${path}` },
				undefined,
				cwd ?? undefined
			);
			const content =
				typeof result.plain_text_response === 'string' ? result.plain_text_response : '';
			const lines = content === '' ? 0 : content.split('\n').length;

			openFile = { bytes: content.length, content, diff: true, lines, path, status };
		} catch (cause) {
			fileError = cause instanceof Error ? cause.message : String(cause);
		} finally {
			fileLoading = false;
		}
	}

	function backToFiles() {
		openFile = null;
		fileError = '';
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
			{#if openFile}
				<!-- the file viewer: engine-read content, highlighted like the chat -->
				<div class="mb-2 flex items-center gap-1.5">
					<button
						class="rounded-md p-1 text-muted-foreground hover:text-foreground"
						onclick={backToFiles}
						title="Back to the file list"
						type="button"
					>
						<ArrowLeft class="size-3.5" />
					</button>
					<span class="truncate font-mono text-caption" title={openFile.path}>{openFile.path}</span>
				</div>
				<p class="mb-2 text-caption text-muted-foreground">
					{openFile.diff ? 'Unified diff' : 'File'} · {openFile.lines} lines · {openFile.bytes} bytes
				</p>
				<SyntaxHighlightedCode
					code={openFile.content}
					language={openFile.diff ? 'diff' : languageForPath(openFile.path)}
					maxHeight={MAX_HEIGHT_CODE_BLOCK}
				/>
			{:else if fileLoading}
				<p class="text-muted-foreground">Reading...</p>
			{:else if fileError}
				<p class="text-destructive">{fileError}</p>
			{:else if active === 'files'}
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
							<li>
								{#if entry.type === 'file'}
									<button
										class="w-full truncate rounded px-1 py-0.5 text-left font-mono text-caption hover:bg-accent/40"
										onclick={() => viewFile(entry.path)}
										title="Open {entry.path}"
										type="button"
									>
										{entry.path}
									</button>
								{:else}
									<span class="block truncate px-1 py-0.5 font-mono text-caption text-muted-foreground">
										{entry.path}
									</span>
								{/if}
							</li>
						{/each}
					</ul>
				{/if}
			{:else if active === 'changes'}
				<p class="mb-2 text-caption text-muted-foreground">
					{cwd ?? 'No working directory set for this conversation'}
				</p>
				{#if changesError}
					<p class="text-destructive">{changesError}</p>
				{:else if changedEntries.length === 0}
					<p class="text-muted-foreground">No changed files in this working directory.</p>
				{:else}
					<ul class="flex flex-col gap-0.5">
						{#each changedEntries as entry (entry.path)}
							<li>
								<button
									class="flex w-full items-center gap-2 rounded px-1 py-0.5 text-left hover:bg-accent/40"
									onclick={() => viewDiff(entry.path, entry.status)}
									title="Show the diff of {entry.path}"
									type="button"
								>
									<span
										class={[
											'w-6 shrink-0 rounded text-center font-mono text-[10px] uppercase',
											entry.status === 'M'
												? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
												: entry.status === 'A' || entry.status === '??'
													? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
													: entry.status === 'D'
														? 'bg-destructive/15 text-destructive'
														: 'bg-muted text-muted-foreground'
										]}
										>{entry.status}</span
									>
									<span class="truncate font-mono text-caption">{entry.path}</span>
								</button>
							</li>
						{/each}
					</ul>
				{/if}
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
