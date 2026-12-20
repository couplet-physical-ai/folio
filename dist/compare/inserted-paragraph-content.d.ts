/**
 * Write each paragraph a comparison inserts whole as the revised document
 * holds it: its own runs, with their run properties, hyphen elements, hidden
 * text and the inline content the clean text a comparison operation carries
 * has no character for.
 *
 * A comparison operation inserts a paragraph as clean text, and later passes
 * restore what that text leaves out by aligning the story with the revised
 * one. A paragraph the comparison inserts whole needs no alignment: nothing of
 * the base document stands in it, so its content can be the revised
 * paragraph's own. Range boundaries are left out, as text insertion leaves
 * them out, and a paragraph holding what belongs to the package (note and
 * comment references, pictures, content controls, relationship-bound markup)
 * is left to the passes that bring those in.
 *
 * Nothing here edits a document: the batch applies as one commit, in order.
 */
import { type DocumentOp } from "@stll/docx-core/ops";
import type { FolioRevisionStamp } from "../ai-edits/applyTypes.js";
import type { FolioAIEditSnapshot } from "../ai-edits/types.js";
import { type InlineAtomStory } from "./inline-atoms-model.js";
/**
 * How the revision's styles are named once imported into the base package:
 * a revised style whose id the base uses for another style takes a new one,
 * and a cleared one is no longer referenced.
 */
export type TargetStyleReferences = {
    styleIdMap: ReadonlyMap<string, string>;
    clearedStyleIds?: ReadonlySet<string>;
};
type InsertedParagraphContentOptions = InlineAtomStory & {
    /** The revised story, accepted, and the snapshot the comparison planned against. */
    target: InlineAtomStory & {
        snapshot: FolioAIEditSnapshot;
    };
    revisionStamp: FolioRevisionStamp;
    /** First id reserved for this comparison, before planned operations allocated ids. */
    originalRevisionIdSeed: number;
    author: string;
    styleReferences?: TargetStyleReferences;
};
/**
 * The batch, in order, for `document`. It writes no range of its own: each
 * copy rewrites what one counted operation of the comparison inserted.
 */
export type InsertedParagraphContentResult = {
    operations: readonly DocumentOp[];
    nextRevisionId: number;
};
/**
 * The batch that writes each wholly inserted paragraph of the story as its
 * revised paragraph: the comparison's own text replaced outright by the
 * revised content, under one new revision, and the mark given the revised
 * mark's run properties.
 */
export declare const insertedParagraphContentOperations: ({ document, story, target, revisionStamp, originalRevisionIdSeed, author, styleReferences, }: InsertedParagraphContentOptions) => InsertedParagraphContentResult;
export {};
