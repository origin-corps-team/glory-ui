<script lang="ts">
	/**
	 * SidebarNavigationProjects - the code app's Projects section
	 *
	 * Where the chat app lists its recent conversations under one heading, the
	 * code app works in folders: a project is one local folder on the server's
	 * machine, and picking one opens a new chat whose working directory is that
	 * folder, so the model reads, edits and runs inside it.
	 *
	 * The folder-icon button asks the OS for a folder (File System Access API);
	 * the browser only hands back the leaf name, so it is resolved to a full
	 * server path through the engine's file_glob_search, the same way the
	 * composer's working-directory picker does it. Where the API is missing
	 * (Firefox, Safari), the button falls back to a typed path.
	 */
	import SidebarNavigationSectionHeading from './SidebarNavigationSectionHeading.svelte';
	import * as Collapsible from '@origin-corps/glory-ui/ui/collapsible';
	import { Folder, FolderPlus } from '@lucide/svelte';
	import { SEARCH, SIDEBAR_SECTION_IDS } from '#lib/constants/index.ts';
	import { ToolsService } from '#lib/services/tools.service.ts';
	import { BuiltInTool, GlobSearchType } from '#lib/enums/index.ts';
	import { conversationsStore, toolsStore, uiStore } from '#lib/stores/index.ts';
	import type { GlobEntry } from '#lib/types/index.ts';
	import { buildCaseInsensitiveGlob, joinPath, lastPathSegment } from '#lib/utils/index.ts';
	import { SvelteSet } from 'svelte/reactivity';

	const PROJECTS_STORAGE_KEY = 'glory-ui.code.projects';

	function storedProjects(): string[] {
		if (typeof globalThis.localStorage === 'undefined') return [];

		try {
			const raw = JSON.parse(localStorage.getItem(PROJECTS_STORAGE_KEY) ?? '[]') as unknown;

			return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : [];
		} catch {
			return [];
		}
	}

	const pickerSupported =
		typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';

	let manualProjects: string[] = $state(storedProjects());
	let typingPath = $state(false);
	let draftPath = $state('');
	let addError = $state('');
	const seen = $derived(
		new SvelteSet([
			...manualProjects,
			...conversationsStore.conversations.map((c) => c.cwd ?? '').filter((c) => c !== '')
		])
	);
	const projects = $derived([...seen].sort((a, b) => a.localeCompare(b)));

	function rememberProject(path: string) {
		if (manualProjects.includes(path)) return;

		manualProjects = [...manualProjects, path];

		try {
			localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(manualProjects));
		} catch {
			// storage denied: the project stays for this session only
		}
	}

	/** The folder-icon button: ask the OS for a folder, resolve it, keep it. */
	async function browseForProject() {
		addError = '';

		if (!pickerSupported) {
			typingPath = !typingPath;

			return;
		}

		try {
			const pick = window.showDirectoryPicker;

			if (!pick) return;

			const handle = await pick.call(window);
			// The browser only gives the leaf name; the server has to say where the
			// folder lives. Look for it at the shallowest depth first: one level below
			// each folder the app already knows (the conversation's cwd, every project
			// and its parent), then under home one level. A deep home scan is the last
			// resort and only matches the name, because a big walk of the home tree
			// trips over non-UTF-8 file names on Windows.
			const path = await findFolderOnServer(handle.name);

			if (path) {
				rememberProject(path);
				typingPath = false;
				addError = '';
			} else {
				addError = `Could not find "${handle.name}" on the server — type the full path above.`;
				typingPath = true;
			}
		} catch (cause) {
			// AbortError: the user dismissed the dialog, nothing to add. Anything else
			// (no server tools, a blocked API) explains itself.
			if (cause instanceof DOMException && cause.name === 'AbortError') return;

			addError = `The folder dialog failed (${cause instanceof Error ? cause.message : String(cause)}); type the path above.`;
			typingPath = true;
		}
	}

	/** Parents of a server path, deepest first: `a/b/c` -> `a/b`, `a`. */
	function parentsOf(path: string): string[] {
		const normalized = path.replace(/\\/g, '/').replace(/\/+$/, '');
		const out: string[] = [];
		let at = normalized.lastIndexOf('/');

		while (at > 0) {
			out.push(normalized.slice(0, at));
			at = normalized.lastIndexOf('/', at - 1);
		}

		return out;
	}

	/** Look for `name` at depth 1 below each known parent, then under home. The
	 *  first hit wins; null when every probe fails or finds nothing. */
	async function findFolderOnServer(name: string): Promise<string | null> {
		const home = (await toolsStore.resolveServerHome()) ?? null;
		const seeds = new SvelteSet<string>();

		if (conversationsStore.activeConversation?.cwd) seeds.add(conversationsStore.activeConversation.cwd);

		for (const project of projects) for (const parent of parentsOf(project)) seeds.add(parent);

		if (home) seeds.add(home);

		for (const base of seeds) {
			try {
				const res = await ToolsService.executeToolRaw(BuiltInTool.SERVER_FILE_GLOB_SEARCH, {
					include: buildCaseInsensitiveGlob(name),
					limit: SEARCH.NATIVE_LIMIT,
					max_depth: 1,
					path: base,
					type: GlobSearchType.DIR
				});
				const entries = Array.isArray(res.entries) ? (res.entries as GlobEntry[]) : [];
				const hit = entries.find(
					(entry) => lastPathSegment(entry.path).toLowerCase() === name.toLowerCase()
				);

				if (hit) return joinPath(typeof res.base === 'string' ? res.base : base, hit.path);
			} catch {
				// this seed failed (missing folder, a server without tools): try the next
			}
		}

		return null;
	}

	function addTypedProject() {
		const path = draftPath.trim();

		if (!path) return;

		rememberProject(path);
		draftPath = '';
		typingPath = false;
	}

	async function openProject(path: string) {
		await conversationsStore.preferences.setCwd(path);
		await conversationsStore.openNewChat();
	}
</script>

<div class="flex flex-col whitespace-nowrap">
	{#snippet heading()}
		<SidebarNavigationSectionHeading
			dragId={SIDEBAR_SECTION_IDS.RECENT}
			icon={Folder}
			label="Projects"
			onToggle={() => uiStore.toggleSidebarSection(SIDEBAR_SECTION_IDS.RECENT)}
			open={uiStore.isSidebarSectionOpen(SIDEBAR_SECTION_IDS.RECENT)}
		>
			{#snippet trailing()}
				<button
					class="rounded-md p-1 text-muted-foreground hover:text-foreground"
					onclick={browseForProject}
					title={pickerSupported ? 'Add a project folder' : 'Type a project folder path'}
					type="button"
				>
					<FolderPlus class="size-3.5" />
				</button>
			{/snippet}
		</SidebarNavigationSectionHeading>
	{/snippet}

	{@render heading()}

	<Collapsible.Root open={uiStore.isSidebarSectionOpen(SIDEBAR_SECTION_IDS.RECENT)}>
		<Collapsible.Content>
			<ul class="flex w-full min-w-0 flex-col gap-0.5">
				{#if typingPath}
					<li class="px-2 py-1">
						<form
							class="flex gap-1"
							onsubmit={(e) => {
								e.preventDefault();
								addTypedProject();
							}}
						>
							<input
								class="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-1 font-mono text-caption"
								bind:value={draftPath}
								placeholder="C:/path/to/folder"
							/>
							<button class="rounded-md bg-accent px-2 text-caption" type="submit">Add</button>
						</form>
					</li>
				{/if}

				{#if addError}
					<li class="px-2 py-1 text-caption text-destructive">{addError}</li>
				{/if}

				{#each projects as path (path)}
					<li>
						<button
							class="flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left text-body-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
							onclick={() => openProject(path)}
							title="Open a chat in {path}"
							type="button"
						>
							<Folder class="size-3.5 shrink-0" />
							<span class="truncate font-mono text-caption">{path}</span>
						</button>
					</li>
				{:else}
					<li class="px-2 py-3 text-center text-body-sm text-muted-foreground">
						No projects yet — add a folder to start.
					</li>
				{/each}
			</ul>
		</Collapsible.Content>
	</Collapsible.Root>
</div>
