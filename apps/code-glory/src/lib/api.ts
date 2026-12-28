/** The engine's live format ladder, as GET /quantize/formats returns it. */
export interface FormatEntry {
	/** Canonical format name, e.g. Q_1_K_H */
	name: string;
	/** Short alias accepted by POST /quantize, e.g. q1kh */
	alias?: string;
	/** Claimed bits per weight */
	bpw: number;
	/** Stable position in the ladder */
	id: number;
}

export interface FormatsResponse {
	formats: FormatEntry[];
}

export interface QuantizeResponse {
	model: string;
	format: string;
	output: string;
	bytes?: number;
	blocks?: number;
}

/** One entry from GET /v1/models (ROUTER mode) or the single entry of MODEL mode. */
export interface ModelEntry {
	id: string;
	object?: string;
	owned_by?: string;
}

export interface ModelsResponse {
	object: string;
	data: ModelEntry[];
}
