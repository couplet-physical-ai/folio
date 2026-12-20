import type { TextFormatting } from "../types/document.js";
import { type DeepReadonly } from "../types/documentModel.js";
import { type RunFormattingOverrideAttrs } from "./schema/marks.js";
export declare const hasAuthoredRunFormattingProvenance: ({ _authoredOff, _authoredOn, _authoredValues, }: RunFormattingOverrideAttrs) => boolean;
/** Whether an override mark still carries any rendering or authorship signal. */
export declare const hasRunFormattingOverrideAttrs: (attrs: RunFormattingOverrideAttrs) => boolean;
/** Reconstruct the last imported/reconciled direct baseline; inherited values never enter here. */
export declare const authoredRunFormattingFromAttrs: (attrs: RunFormattingOverrideAttrs) => TextFormatting | undefined;
/** Replace the direct baseline while preserving current rendering attributes. */
export declare const withAuthoredRunFormatting: (attrs: RunFormattingOverrideAttrs, formatting: DeepReadonly<TextFormatting> | undefined) => RunFormattingOverrideAttrs;
