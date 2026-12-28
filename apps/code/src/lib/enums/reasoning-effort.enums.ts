/**
 * Reasoning effort levels for thinking models.
 *
 * The ladder is the HydraFusion six: Low, Medium, High, Extra High, Max, Ultra.
 * A level the chat template honors is sent as reasoning_effort; the others map
 * to token budgets. Modern models come with thinking on by default, so there is
 * no Off and no Default level: a model the template does not describe starts at
 * High, and Ultra is the top of the ladder (max thinking plus the model's
 * subagent effort, see REASONING_EFFORT_SUBAGENTS in the constants).
 */
export enum ReasoningEffort {
	HIGH = 'high',
	LOW = 'low',
	MAX = 'max',
	MEDIUM = 'medium',
	ULTRA = 'ultra',
	XHIGH = 'xhigh'
}
