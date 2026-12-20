import type { NumberingMap } from "../docx/numberingParser.js";
/**
 * The list rendering (marker, indentation bookkeeping) a paragraph's
 * numbering gives it, as a paragraph-property change records and restores it.
 */
import { type ParagraphNumberingOverride } from "../docx/numberingReference.js";
import type { ListRenderingAttrKey } from "./listRenderingAttrs.js";
import type { ParagraphAttrs, ParagraphPropertyChangeAttrs } from "./schema/nodes.js";
type PreviousFormatting = NonNullable<ParagraphPropertyChangeAttrs["previousFormatting"]>;
/** Whether a `w:pPrChange` record states the list rendering it had (a list command's does). */
export declare const recordsListRendering: (record: PreviousFormatting) => boolean;
/** Every list-rendering attr for `numPr`: its level's, or all cleared when it numbers nothing. */
export declare const listRenderingFor: (numPr: ParagraphNumberingOverride | null | undefined, numbering: NumberingMap | null) => Record<string, unknown>;
/**
 * The list rendering a paragraph takes when a `w:pPrChange` is rejected. A
 * reject restores the recorded numbering, but the rendering attrs sit outside
 * the scope it restores wholesale, so a record that does not state them (one
 * written by an operation, or read from a file) would leave the rendering of
 * the numbering it undoes: a paragraph restored to no numbering still showed
 * the marker it was given. Reconcile the rendering attrs with the restored
 * numbering even when the effective reference itself did not change.
 */
export type RejectedListRenderingOptions = {
    /** The paragraph's attrs before the reject. */
    current: Pick<ParagraphAttrs, "numPr" | "numPrFromStyle" | ListRenderingAttrKey>;
    /** The previous state the rejected record restores. */
    previousFormatting: PreviousFormatting | null | undefined;
    numbering: NumberingMap | null;
    restoredNumbering: ParagraphAttrs["numPr"] | null;
};
export declare const rejectedListRenderingPatch: ({ current, previousFormatting, numbering, restoredNumbering, }: RejectedListRenderingOptions) => Record<string, unknown>;
export {};
