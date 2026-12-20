/**
 * The number or bullet a paragraph shows beside its text, as a reader reports
 * it: counted in document order by the counter the page paints its markers
 * with (`advanceVisibleListMarker`), so a reader's labels follow every edit.
 * The `listMarker` attr is the marker the parser resolved when the document
 * was opened; an item inserted, deleted, moved or restarted since leaves it
 * stale for that item and every item after it.
 *
 * A reader counts inside the walk it already makes over the document (the AI
 * snapshot's, Markdown's), one step per paragraph, so an edit costs nothing
 * until something reads the document.
 */
import type { ResolvedParagraphNumbering } from "@stll/docx-core/model";
import type { NumberingMap } from "../docx/numberingParser.js";
import type { ListRendering } from "../types/document.js";
import { type ListCounterStreams } from "./listMarker.js";
import { type ParagraphNumberingSources } from "./numberingAttr.js";
import type { ParagraphAttrs } from "./schema/nodes.js";
/**
 * The attrs the counter reads for a paragraph of the document model, as
 * `toProseDoc` projects them (`listRenderingAttrPatch`), without the layout
 * attrs no label depends on: a reader that walks the model (Markdown) counts
 * every list paragraph through here.
 */
type ListLabelAttrs = Pick<ParagraphAttrs, "numPr" | "numPrFromStyle" | "listMarker" | "listMarkerTemplate" | "listIsBullet" | "listIsLegal" | "listNumFmt" | "listMarkerHidden" | "listMarkerFormatting" | "listLevelNumFmts" | "listLevelStarts" | "listAbstractNumId" | "listStartOverride" | "listImplicitChildLevelAdvances">;
export declare const listLabelAttrsFromRendering: (rendering: ListRendering | undefined, { numPr, numPrFromStyle }: ParagraphNumberingSources) => ListLabelAttrs;
type VisibleListLabel = {
    kind: "none" | "markerless" | "marker";
    label: string | undefined;
    /** The revision-selected reference whose marker was counted for display. */
    numbering: Extract<ResolvedParagraphNumbering, {
        kind: "reference";
    }> | undefined;
};
/**
 * Advances past one paragraph and answers the label it shows, or `undefined`
 * when it shows none, with the numbering that label is counted in.
 */
export type ListLabelCounter = (attrs: Readonly<ParagraphAttrs>, standaloneRendering?: ListRendering) => VisibleListLabel;
/**
 * A counter over paragraph attrs in document order. Call it for every
 * paragraph, numbered or not: whether a list continues depends on what stands
 * between its items.
 */
export declare const createListLabelCounter: (numberingOrStreams?: NumberingMap | ListCounterStreams | null, suppliedStreams?: ListCounterStreams) => ListLabelCounter;
export {};
