import type { StructuralSpliceDeclineReason } from "../types/selectiveSaveDecline.js";
import { type ReplayFragmentValidation } from "./storyBlockReplay.js";
type StructuralPatchOptions = {
    originalXml: string;
    serializedXml: string;
    changedIds: ReadonlySet<string>;
    fragmentValidation?: ReplayFragmentValidation | undefined;
    /** Demand proof that the authored body can receive raw generated paragraphs. */
    emptySourceParagraphCount?: number;
};
/** The spliced part, or why the splice declined and the save repacks. */
export type StructuralPatchResult = {
    type: "patched";
    xml: string;
} | {
    type: "declined";
    reason: StructuralSpliceDeclineReason;
};
/**
 * Insert/delete direct body paragraphs between surviving paragraph/table anchors.
 * Tables and body-level range markers are opaque barriers: their modeled
 * content and order must stay identical. Ranges and fields may cross the
 * spliced paragraphs: the result must place their markers exactly where the
 * serialized body does. Id-less sources need an explicit ensureParaIds ingest
 * before structural editing.
 */
export declare const buildStructuralDocumentPatch: ({ originalXml, serializedXml, changedIds, fragmentValidation, emptySourceParagraphCount, }: StructuralPatchOptions) => StructuralPatchResult;
export {};
