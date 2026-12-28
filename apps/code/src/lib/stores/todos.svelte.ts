/**
 * todosStore - the conversation's todo ledger
 *
 * Owns the list the model writes through the todo_write tool and the chat
 * header renders. One list per conversation, persisted to localStorage so a
 * reload keeps the plan on screen; an empty write clears it.
 */

import type { TodoItem } from '#lib/services/browser-tools-extra.service.ts';
import { SvelteMap } from 'svelte/reactivity';

const TODOS_LOCALSTORAGE_KEY = 'glory-ui.todos.v1';

class TodosStore {
	/** conversationId -> the ordered todo list */
	private byConversation = $state(new SvelteMap<string, TodoItem[]>(
		typeof globalThis.localStorage === 'undefined'
			? []
			: (Object.entries(
					JSON.parse(globalThis.localStorage.getItem(TODOS_LOCALSTORAGE_KEY) ?? '{}') as Record<
						string,
						TodoItem[]
					>
				))
	));

	get(conversationId: string | undefined): TodoItem[] {
		if (!conversationId) return [];

		return this.byConversation.get(conversationId) ?? [];
	}

	/** Replace the list of one conversation; the tool calls this with the full new list. */
	set(conversationId: string | undefined, todos: TodoItem[]): void {
		if (!conversationId) return;

		if (todos.length === 0) {
			this.byConversation.delete(conversationId);
		} else {
			this.byConversation.set(conversationId, todos);
		}

		this.persist();
	}

	private persist(): void {
		if (typeof globalThis.localStorage === 'undefined') return;

		try {
			globalThis.localStorage.setItem(
				TODOS_LOCALSTORAGE_KEY,
				JSON.stringify(Object.fromEntries(this.byConversation))
			);
		} catch {
			// storage full or denied: the ledger stays in memory for this session
		}
	}
}

export const todosStore = new TodosStore();
