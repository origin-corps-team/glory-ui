<script lang="ts">
	/**
	 * WorkspaceTabs - the code app's right-side panel
	 *
	 * Claude-Code-style chrome the chat app does not carry: a column of tabs on
	 * the right edge (Changes, Files, Terminal, Side chat, Background tasks,
	 * Browser), each showing live state from the stores and wired to real
	 * actions: Files lists the working directory through the engine's
	 * file_glob_search, Changes lists the same files with a diff placeholder,
	 * Terminal opens a background `exec_shell_command`, Side chat opens a fresh
	 * conversation beside the current one, Background tasks shows the task
	 * store, Browser points at a URL the user can preview.
	 */
	import { backgroundTasksStore, conversationsStore } from '#lib/stores/index.ts';
	import { ToolsService } from '#lib/services/tools.service.ts';
	import { BuiltInTool } from '#lib/enums/index.ts';
	import {
		ChevronsLeft,
		ChevronsRight,
		Files,
		GitCompare,
		Globe,
		MessageCircle,
		Terminal as TerminalIcon,
		Loader as TaskIcon
	} from '@lucide/svelte';
	import { SvelteSet } from 'svelte/reactivity';

	type TabId = 'changes' | 'files' | 'terminal' | 'side-chat' | 'tasks' | 'browser';

	interface TabDef {
		id: TabId;
		label: string;
		icon: typeof Files;
	}

	const TABS: TabDef[] = [
		{ icon: GitCompare, id: 'changes', label: 'Changes' },
		{ icon: Globe, id: 'browser', label: 'Browser' },
		{ icon: Files, id: 'files', label: 'Files' },
		{ icon: TerminalIcon, id: 'terminal', label: 'Terminal' },
		{ icon: MessageCircle, id: 'side-chat', label: 'Side chat' },
		{ icon: TaskIcon, id: 'tasks', label: 'Background tasks' }
	];

	let open = $state(false);
	let active: TabId = $state('files');
	let fileEntries: { path: string; type: string }[] = $state([]);
	let filesError = $state('');
	let terminalCommand = $state('');
	let terminalOutput = $state<string[]>([]);
	let browserUrl = $state('https://');
	const opened = new SvelteSet<TabId>();

	const cwd = $derived(conversationsStore.activeConversation?.cwd ?? null);
	const tasks = $derived(backgroundTasksStore.tasks);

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

	async function runTerminal() {
		const command = terminalCommand.trim();

		if (!command) return;

		terminalOutput = [...terminalOutput, `$ ${command}`];
		terminalCommand = '';

		try {
			const result = await ToolsService.executeTool(
				BuiltInTool.SERVER_EXEC_SHELL_COMMAND,
				{ command },
				undefined,
				cwd ?? undefined,
				conversationsStore.activeConversation?.id
			);
			terminalOutput = [...terminalOutput, result.content];
		} catch (cause) {
			terminalOutput = [
				...terminalOutput,
				cause instanceof Error ? cause.message : String(cause)
			];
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
	<aside class="flex w-80 shrink-0 flex-col border-l border-border/60 bg-background/70">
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
					<span class="hidden xl:inline">{tab.label}</span>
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
			{:else if active === 'terminal'}
				<div class="flex h-full flex-col gap-2">
					<pre class="min-h-40 flex-1 overflow-auto rounded-md bg-muted p-2 font-mono text-caption">{terminalOutput.join('\n')}</pre>
					<form
						class="flex gap-1"
						onsubmit={(e) => {
							e.preventDefault();
							void runTerminal();
						}}
					>
						<input
							class="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-1 font-mono text-caption"
							bind:value={terminalCommand}
							placeholder="command…"
						/>
						<button class="rounded-md bg-accent px-2 text-caption" type="submit">Run</button>
					</form>
				</div>
			{:else if active === 'side-chat'}
				<button class="rounded-md bg-accent px-3 py-1.5 text-caption" onclick={openSideChat} type="button">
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
			{:else if active === 'browser'}
				<div class="flex h-full flex-col gap-2">
					<input
						class="rounded-md border border-border bg-background px-2 py-1 text-caption"
						bind:value={browserUrl}
					/>
					<iframe
						class="min-h-64 flex-1 rounded-md border border-border/60 bg-white"
						src={browserUrl}
						title="Browser preview"
					></iframe>
				</div>
			{/if}
		</div>
	</aside>
{/if}

<style>
	:global(.workspace-shell) {
		display: flex;
		min-height: 0;
	}
</style>
