import { BuiltInTool, JsonSchemaType, ToolCallType } from '#lib/enums/index.ts';
import type { OpenAIToolDefinition } from '#lib/types/index.ts';

/**
 * The rest of the Claude Code tool family, browser-executed: web reads and
 * search, fan-out subagents, a todo ledger and notebook edits. The server
 * family (read_file, write_file, edit_file, grep_search, file_glob_search,
 * exec_shell_command, background_task, get_info) already comes from
 * glory-server's /tools listing; these fill the gaps the engine does not
 * provide, and every one of them does real work (no stubbed replies).
 */

export const WEB_FETCH_TOOL_NAME = BuiltInTool.BROWSER_WEB_FETCH;
export const WEB_SEARCH_TOOL_NAME = BuiltInTool.BROWSER_WEB_SEARCH;
export const SPAWN_SUBAGENT_TOOL_NAME = BuiltInTool.BROWSER_SPAWN_SUBAGENT;
export const TODO_WRITE_TOOL_NAME = BuiltInTool.BROWSER_TODO_WRITE;
export const NOTEBOOK_EDIT_TOOL_NAME = BuiltInTool.BROWSER_NOTEBOOK_EDIT;

/** Max characters web_fetch hands the model, so one page cannot flood the context. */
export const WEB_FETCH_MAX_CHARS = 32_000;
/** Max results web_search returns. */
export const WEB_SEARCH_MAX_RESULTS = 8;

export function buildWebFetchToolDefinition(): OpenAIToolDefinition {
	return {
		function: {
			description:
				`Fetches a URL and returns its text: HTML is reduced to readable text (scripts, styles and tags dropped), JSON and plain text come back as-is. Capped at ${WEB_FETCH_MAX_CHARS} characters; sets a normal browser User-Agent and times out after 30 seconds. Use it to read documentation, a file served over HTTP, or a page a search result points at.`,
			name: WEB_FETCH_TOOL_NAME,
			parameters: {
				properties: {
					url: { description: 'The absolute http(s) URL to fetch', type: JsonSchemaType.STRING }
				},
				required: ['url'],
				type: JsonSchemaType.OBJECT
			}
		},
		type: ToolCallType.FUNCTION
	};
}

export function buildWebSearchToolDefinition(): OpenAIToolDefinition {
	return {
		function: {
			description:
				`Searches the web (DuckDuckGo HTML, no API key) and returns up to ${WEB_SEARCH_MAX_RESULTS} results with title, URL and snippet. Follow up with ${WEB_FETCH_TOOL_NAME} to read a result.`,
			name: WEB_SEARCH_TOOL_NAME,
			parameters: {
				properties: {
					query: { description: 'The search query', type: JsonSchemaType.STRING }
				},
				required: ['query'],
				type: JsonSchemaType.OBJECT
			}
		},
		type: ToolCallType.FUNCTION
	};
}

export function buildSpawnSubagentToolDefinition(subagentsAvailable: boolean): OpenAIToolDefinition {
	return {
		function: {
			description:
	`Spawns an independent subagent that works on one task with its own context window and returns its final report. Use it to fan out research or review in parallel: each call runs at the parent's reasoning effort, and at Ultra the model is expected to use it. ${subagentsAvailable ? '' : '(The current model does not advertise tools; the call will report that.)'}`.trim(),
			name: SPAWN_SUBAGENT_TOOL_NAME,
			parameters: {
				properties: {
					description: {
						description: 'A short (3-5 word) description of the subtask',
						type: JsonSchemaType.STRING
					},
					prompt: {
						description: 'The complete, self-contained task for the subagent',
						type: JsonSchemaType.STRING
					}
				},
				required: ['prompt'],
				type: JsonSchemaType.OBJECT
			}
		},
		type: ToolCallType.FUNCTION
	};
}

export function buildTodoWriteToolDefinition(): OpenAIToolDefinition {
	return {
		function: {
			description:
				'Replaces the conversation\'s task list with the one passed in, so progress is visible while a multi-step job runs. Send the whole list each time; an empty list clears it. Each todo has content (imperative, e.g. "Run the tests") and status (pending, in_progress or completed); at most one is in_progress.',
			name: TODO_WRITE_TOOL_NAME,
			parameters: {
				properties: {
					todos: {
						description: 'The complete todo list, in order',
						items: {
							properties: {
								content: { description: 'The task, imperative form', type: JsonSchemaType.STRING },
								status: {
									description: 'pending, in_progress or completed',
									enum: ['pending', 'in_progress', 'completed'],
									type: JsonSchemaType.STRING
								}
							},
							required: ['content', 'status'],
							type: JsonSchemaType.OBJECT
						},
						type: JsonSchemaType.ARRAY
					}
				},
				required: ['todos'],
				type: JsonSchemaType.OBJECT
			}
		},
		type: ToolCallType.FUNCTION
	};
}

export function buildNotebookEditToolDefinition(): OpenAIToolDefinition {
	return {
		function: {
			description:
				'Edits one cell of a Jupyter notebook (.ipynb) on the server: replace its source, insert a new cell after it, or delete it. Cell numbers are 0-based indices into the notebook\'s cells array in file order.',
			name: NOTEBOOK_EDIT_TOOL_NAME,
			parameters: {
				properties: {
					cell_index: {
						description: '0-based index of the target cell in the notebook',
						type: JsonSchemaType.NUMBER
					},
					cell_type: {
						description: 'Cell type for an inserted cell (code or markdown); ignored otherwise',
						enum: ['code', 'markdown'],
						type: JsonSchemaType.STRING
					},
					edit_mode: {
						description: 'replace (default), insert after the cell, or delete',
						enum: ['replace', 'insert', 'delete'],
						type: JsonSchemaType.STRING
					},
					new_source: {
						description: 'The new cell source; required for replace and insert',
						type: JsonSchemaType.STRING
					},
					notebook_path: {
						description: 'Path of the .ipynb file on the server',
						type: JsonSchemaType.STRING
					}
				},
				required: ['notebook_path'],
				type: JsonSchemaType.OBJECT
			}
		},
		type: ToolCallType.FUNCTION
	};
}
