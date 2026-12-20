/**
 * Run-formatting merge rules: layering direct formatting over character
 * styles, character-style toggle properties, explicit run-formatting override
 * marks, and default-black text colour provenance.
 */
import type { Mark } from "prosemirror-model";
import type { RunFormatting } from "../../layout-engine/types.js";
import { type RunStyleResolver } from "../../prosemirror/runStyleFormatting.js";
import type { RunFormattingOverrideAttrs } from "../../prosemirror/schema/marks.js";
import type { TextFormatting } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
export declare function markDefaultBlackTextColorSource(formatting: RunFormatting, paraDefaults: RunFormatting): RunFormatting;
export declare function mergeRunFormatting(paraDefaults: RunFormatting, formatting: RunFormatting): RunFormatting;
type ApplyCharacterStyleToggleFormattingOptions = {
    formatting: RunFormatting;
    marks: readonly Mark[];
    paragraphFormatting: DeepReadonly<TextFormatting> | undefined;
    styleResolver: RunStyleResolver;
};
/** Restore character-style toggle values that plain visual marks cannot represent. */
export declare function applyCharacterStyleToggleFormatting({ formatting, marks, paragraphFormatting, styleResolver, }: ApplyCharacterStyleToggleFormattingOptions): void;
export declare function applyRunFormattingOverrides(formatting: RunFormatting, attrs: RunFormattingOverrideAttrs): void;
export {};
