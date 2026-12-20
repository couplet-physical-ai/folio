import type { Node as PMNode } from "prosemirror-model";
import type { ParagraphFormatting } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
import type { ParagraphAttrs } from "./schema/nodes.js";
/**
 * Paragraph shapes whose explicit page-break run the editor lays out
 * approximately.
 *
 * Layout splits a paragraph into fragments at its breaks, and a paragraph
 * property that describes the paragraph as a whole then applies to each
 * fragment. That is an approximation, not a loss: the run is projected, it is
 * saved, and the document opens. Folio used to refuse these instead, which
 * meant a file Word opens could not be opened, laid out or exported at all.
 */
declare const PAGE_BREAK_RUN_PARAGRAPH_PROJECTION_MESSAGES: {
    readonly borders: "A bordered paragraph is split at its explicit page-break run, so its border is drawn around each part";
    readonly frame: "A framed paragraph is split at its explicit page-break run, so its frame applies to each part";
    readonly outline: "An outline paragraph is split at its explicit page-break run, so each part carries the outline level";
    readonly textBoxAnchor: "A text-box anchor following an explicit page-break run is hosted by the paragraph's first part";
};
export type PageBreakRunParagraphProjectionReason = keyof typeof PAGE_BREAK_RUN_PARAGRAPH_PROJECTION_MESSAGES;
export type PageBreakRunParagraphProjectionDisposition = {
    status: "exact";
} | {
    status: "approximate";
    reason: PageBreakRunParagraphProjectionReason;
    message: (typeof PAGE_BREAK_RUN_PARAGRAPH_PROJECTION_MESSAGES)[keyof typeof PAGE_BREAK_RUN_PARAGRAPH_PROJECTION_MESSAGES];
};
type PageBreakRunParagraphFeatures = {
    attrs: ParagraphAttrs;
    effectiveFrame: DeepReadonly<ParagraphFormatting["frame"]>;
    /**
     * A text-box anchor that the paragraph's first page break precedes.
     *
     * Layout splits such a paragraph into fragments at its breaks, and only the
     * first fragment keeps the paragraph's block id, which is what an anchor
     * resolves its host through. An anchor before the first break is therefore
     * laid out exactly; one after it falls back to the first fragment.
     */
    textBoxAnchorAfterPageBreak: boolean;
};
/** Keep source-import and ProseMirror-layout ownership decisions on one predicate. */
export declare const pageBreakRunParagraphProjectionDispositionForFeatures: ({ attrs, effectiveFrame, textBoxAnchorAfterPageBreak, }: PageBreakRunParagraphFeatures) => PageBreakRunParagraphProjectionDisposition;
export declare const pageBreakRunParagraphProjectionDisposition: (paragraph: PMNode) => PageBreakRunParagraphProjectionDisposition;
export {};
