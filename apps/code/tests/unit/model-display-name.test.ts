import { describe, expect, it } from 'vitest';
import { modelsStore } from '#lib/stores/models/index.svelte.ts';

/**
 * The composer shows the display name, and the server names a model by its
 * path. These pin the shortening rules: a file's quantization, parameter
 * count, tags, sidecar token and Ternary-/Binary- weight flavor never reach
 * the name, and a name the server already sends is never touched.
 */
describe('modelsStore.toDisplayName', () => {
	it('shortens a 27B ternary release to its family and version', () => {
		expect(
			modelsStore.toDisplayName(
				'C:/Users/me/models/Ternary-Bonsai-2.5-27B-Q2_0-mtp.gguf'
			)
		).toBe('Bonsai-2.5');
	});

	it('shortens the folded .quant conversion the same way', () => {
		expect(modelsStore.toDisplayName('C:\\models\\Ternary-Bonsai-2.5-27B-Q2_0-mtp.quant')).toBe(
			'Bonsai-2.5'
		);
	});

	it('capitalises a bare stem: tiny.quant reads Tiny', () => {
		expect(modelsStore.toDisplayName('tiny.quant')).toBe('Tiny');
		expect(modelsStore.toDisplayName('C:/Users/me/AppData/Local/Temp/fusion_server_quant/tiny.quant')).toBe('Tiny');
	});

	it('strips the quant; the parameter count is parsed out for its own chip', () => {
		// ModelId.svelte draws parsed params beside the name, so the name is the family
		expect(modelsStore.toDisplayName('/models/Llama-3-8B-Q4_K_M.gguf')).toBe('Llama-3');
	});

	it('keeps a display name the server sent that is not a path', () => {
		expect(modelsStore.toDisplayName('Llama 3 8B Instruct')).toBe('Llama 3 8B Instruct');
	});

	it('keeps an org/repo id as its last segment when it has no weight extension', () => {
		expect(modelsStore.toDisplayName('origin-corps/Bonsai-2.5')).toBe('Bonsai-2.5');
	});

	it('falls back to the bare stem when nothing parses', () => {
		expect(modelsStore.toDisplayName('C:/models/----.gguf')).toBe('----');
	});
});
