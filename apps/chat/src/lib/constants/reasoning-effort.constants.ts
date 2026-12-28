import { ReasoningEffort } from '#lib/enums/index.ts';
import type { ReasoningEffortLevel } from '#lib/types/index.ts';

/**
 * Reasoning effort UI labels.
 * Keys match the ReasoningEffort enum values for type-safe lookups.
 */
/** The reasoning effort row's label, in the desktop and phone model pickers. */
export const REASONING_EFFORT_ROW_LABEL = 'Reasoning';

export const REASONING_EFFORT_LABELS: Record<string, string> = {
	[ReasoningEffort.HIGH]: 'High',
	[ReasoningEffort.LOW]: 'Low',
	[ReasoningEffort.MAX]: 'Max',
	[ReasoningEffort.MEDIUM]: 'Medium',
	[ReasoningEffort.ULTRA]: 'Ultra',
	[ReasoningEffort.XHIGH]: 'Extra High'
};

/**
 * The effort ladder every menu lists, lowest first: Low, Medium, High,
 * Extra High, Max, Ultra. There is no Off and no Default level — modern models
 * arrive with thinking on, so the ladder starts at High's neighborhood and a
 * model the template does not describe rides at High. Ultra is the top: it
 * forwards max reasoning and turns on subagents at full effort (see
 * REASONING_EFFORT_SUBAGENTS).
 */
export const REASONING_EFFORT_LADDER: ReasoningEffortLevel[] = [
	{ label: 'Low', value: ReasoningEffort.LOW },
	{ label: 'Medium', value: ReasoningEffort.MEDIUM },
	{ label: 'High', value: ReasoningEffort.HIGH },
	{ hasInfo: true, label: 'Extra High', value: ReasoningEffort.XHIGH },
	{ hasInfo: true, label: 'Max', value: ReasoningEffort.MAX },
	{ hasInfo: true, label: 'Ultra', value: ReasoningEffort.ULTRA }
];

/**
 * Ultra runs on max thinking AND subagents: independent seats that read the
 * problem in parallel, each at max effort, and hand their findings back to the
 * lead answer. It is the one tier that fans out; every other tier is a single
 * chain of thought. The constant records the shape so the docs, the tool
 * catalog (spawn_subagent) and the request builder agree on it.
 */
export const REASONING_EFFORT_SUBAGENTS: Record<string, { enabled: boolean; effort: ReasoningEffort }> = {
	[ReasoningEffort.ULTRA]: { effort: ReasoningEffort.MAX, enabled: true }
};

/** Ultra fans out its subagents at max effort; every other tier runs alone. */
export function effortUsesSubagents(effort: ReasoningEffort): boolean {
	return REASONING_EFFORT_SUBAGENTS[effort]?.enabled ?? false;
}

/** The effort a subagent runs at: max for Ultra's fan-out, the caller's effort otherwise. */
export function subagentEffortFor(effort: ReasoningEffort): ReasoningEffort {
	return REASONING_EFFORT_SUBAGENTS[effort]?.effort ?? effort;
}

export const REASONING_EFFORT_BASE_LEVELS: ReasoningEffortLevel[] = REASONING_EFFORT_LADDER;
export const REASONING_EFFORT_BUDGET_LEVELS: ReasoningEffortLevel[] = REASONING_EFFORT_LADDER;

/** The effort a model starts on when none was picked yet: High. */
export const REASONING_EFFORT_START = ReasoningEffort.HIGH;

/**
 * Reasoning effort to token budget mapping.
 * Maps the ReasoningEffort enum values to concrete token counts for the server.
 * xhigh and ultra sit above max's unlimited budget by orchestration, so they
 * forward the unlimited budget too.
 */
export const REASONING_EFFORT_TOKENS: Record<string, number> = {
	[ReasoningEffort.HIGH]: 8192,
	[ReasoningEffort.LOW]: 512,
	[ReasoningEffort.MAX]: -1, // unlimited
	[ReasoningEffort.MEDIUM]: 2048,
	[ReasoningEffort.ULTRA]: -1, // unlimited: max thinking, plus subagents
	[ReasoningEffort.XHIGH]: 16384
};
