/**
 * Run formatting override mark.
 *
 * OOXML can explicitly set inherited boolean/defaultable run properties. Plain
 * PM marks cannot distinguish inherited visuals from authored direct values. This
 * mark carries current structural override signals plus the last reconciled direct
 * baseline; the two may intentionally diverge between an edit and serialization.
 */
import type { Mark } from "prosemirror-model";
import type { TextFormatting } from "../../../types/document.js";
import { type DeepReadonly } from "../../../types/documentModel.js";
import type { RunFormattingOverrideAttrs } from "../../schema/marks.js";
import type { MarkExtension } from "../types.js";
type BuildRunFormattingOverrideAttrsOptions = {
    type: "authored-baseline";
    formatting: DeepReadonly<TextFormatting> | undefined;
} | {
    type: "structural-only";
};
export declare function buildRunFormattingOverrideAttrs(formatting: DeepReadonly<TextFormatting> | undefined, options?: BuildRunFormattingOverrideAttrsOptions): RunFormattingOverrideAttrs | undefined;
export declare function applyRunFormattingOverrideAttrs(formatting: TextFormatting, attrs: RunFormattingOverrideAttrs): void;
export declare function applyRunFormattingOverrideMark(formatting: TextFormatting, mark: Mark): void;
export declare const RunFormattingOverrideExtension: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
export {};
