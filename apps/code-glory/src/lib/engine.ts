import { apiGet, apiPost } from './api-base';
import type { FormatsResponse, ModelsResponse, QuantizeResponse } from './api';

/** The engine's live format ladder, in id order. */
export function fetchFormats(): Promise<FormatsResponse> {
	return apiGet<FormatsResponse>('/quantize/formats');
}

/** Re-quantize a server-local `.quant` file into the target format. */
export function quantize(model: string, format: string, output?: string): Promise<QuantizeResponse> {
	const payload: { model: string; format: string; output?: string } = { model, format };

	if (output && output.trim() !== '') payload.output = output.trim();

	return apiPost<QuantizeResponse>('/quantize', payload);
}

/** Everything the server carries (ROUTER mode: all models; MODEL mode: the one). */
export function fetchModels(): Promise<ModelsResponse> {
	return apiGet<ModelsResponse>('/v1/models');
}
