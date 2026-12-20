import type { Mark } from "prosemirror-model";
import type { RunPropsPatch } from "@stll/docx-core/ops";
import type { TextFormatting } from "../types/document.js";
import { type DeepReadonly } from "../types/documentModel.js";
import { type RunStyleResolver } from "./runStyleFormatting.js";
/**
 * Convert ProseMirror marks to TextFormatting
 */
export type MarksToTextFormattingOptions = {
    baseParagraphFormatting?: DeepReadonly<TextFormatting> | undefined;
    inheritedFormatting?: DeepReadonly<TextFormatting> | undefined;
    styleResolver?: RunStyleResolver | null | undefined;
};
/** Overlay only changed visual marks; private authored properties stay with the run. */
export declare const runFormattingPatchFromMarks: (beforeMarks: readonly Mark[], afterMarks: readonly Mark[]) => RunPropsPatch;
export declare const sameFormattingValue: (left: unknown, right: unknown) => boolean;
export declare function marksToTextFormatting(marks: readonly Mark[], options?: MarksToTextFormattingOptions): TextFormatting;
