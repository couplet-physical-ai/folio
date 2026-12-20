import { Mark, type Node as PMNode } from "prosemirror-model";
import type { TextFormatting } from "../types/document.js";
import { type ParagraphRunStyleContext, type RunStyleResolver } from "./runStyleFormatting.js";
type ReadAuthoredRunFormattingOptions = {
    context: ParagraphRunStyleContext;
    marks: readonly Mark[];
    styleResolver?: RunStyleResolver | null;
};
/** Read authored run properties without confusing inherited visuals for direct formatting. */
export declare const readAuthoredRunFormatting: ({ context, marks, styleResolver, }: ReadAuthoredRunFormattingOptions) => TextFormatting;
/** Preserve the authored distinction between an absent and empty property set in revisions. */
export declare const readAuthoredRunPropertySnapshot: (options: ReadAuthoredRunFormattingOptions) => TextFormatting | undefined;
type ReconcileRunFormattingMarksOptions = {
    authoredFormatting: TextFormatting;
    context: ParagraphRunStyleContext;
    node: PMNode;
    styleResolver?: RunStyleResolver | null;
};
/**
 * Rebuild a run's physical formatting marks from its authored properties and
 * current style context. This is the inverse of {@link readAuthoredRunFormatting}:
 * direct provenance stays direct while inherited formatting remains visual only.
 */
export declare const reconcileRunFormattingMarks: ({ authoredFormatting, context, node, styleResolver, }: ReconcileRunFormattingMarksOptions) => readonly Mark[];
export {};
