import { Result, type TaggedErrorClass } from "better-result";
import type { Node as PMNode } from "prosemirror-model";
import type { NoteReferenceContent, Paragraph, ParagraphContent, RunContent } from "../types/document.js";
import { CanonicalInlineGaps } from "./canonicalInlineGaps.js";
export declare const CANONICAL_SOURCE_INLINE_POLICIES: {
    readonly run: "container";
    readonly hyperlink: "container";
    readonly insertion: "container";
    readonly deletion: "container";
    readonly moveFrom: "container";
    readonly moveTo: "container";
    readonly inlineWrapper: "container";
    readonly inlineSdt: "container";
    readonly simpleField: "leaf";
    readonly complexField: "leaf";
    readonly mathEquation: "leaf";
    readonly preservedInline: "leaf";
    readonly bookmarkStart: "leaf";
    readonly bookmarkEnd: "leaf";
    readonly commentRangeStart: "leaf";
    readonly commentRangeEnd: "leaf";
    readonly commentReference: "leaf";
    readonly moveFromRangeStart: "leaf";
    readonly moveFromRangeEnd: "leaf";
    readonly moveToRangeStart: "leaf";
    readonly moveToRangeEnd: "leaf";
    readonly text: "text";
    readonly tab: "leaf";
    readonly break: "leaf";
    readonly symbol: "leaf";
    readonly footnoteRef: "leaf";
    readonly endnoteRef: "leaf";
    readonly noteMarker: "leaf";
    readonly fieldChar: "rawField";
    readonly instrText: "rawField";
    readonly softHyphen: "leaf";
    readonly noBreakHyphen: "leaf";
    readonly renderedPageBreak: "leaf";
    readonly preservedXml: "leaf";
    readonly drawing: "leaf";
    readonly shape: "leaf";
};
export declare const CANONICAL_NATIVE_INLINE_POLICIES: {
    readonly text: "text";
    readonly bookmarkBoundary: "markers";
    readonly commentRangeBoundary: "markers";
    readonly moveRangeBoundary: "markers";
    readonly rangeAnchor: "markers";
    readonly noteMarker: "noteMarker";
    readonly preservedXml: "capture";
    readonly field: "unit";
    readonly structuredField: "unit";
    readonly hardBreak: "unit";
    readonly image: "unit";
    readonly math: "unit";
    readonly pageBreakRun: "unit";
    readonly shape: "unit";
    readonly symbol: "unit";
    readonly tab: "unit";
    readonly textBoxAnchor: "unit";
    readonly commentReference: "unit";
    readonly renderedPageBreak: "markers";
    readonly sdt: "control";
};
declare const InlineProjectionErrorBase: TaggedErrorClass<"InlineProjectionError">;
export declare class InlineProjectionError extends InlineProjectionErrorBase<{
    message: string;
}> {
}
/** Every source variant makes a decision before conversion can discard its positions. */
export declare const canonicalInlineSourceIssue: (items: readonly (ParagraphContent | RunContent)[], context?: "paragraph" | "fieldPayload") => string | null;
type NativeCell = {
    type: "text";
    text: string;
    from: number;
    to: number;
    node: PMNode;
} | {
    type: "unit";
    from: number;
    to: number;
    node: PMNode;
} | {
    type: "markedUnit";
    sourceType: NoteReferenceContent["type"];
    label: string;
    from: number;
    to: number;
    node: PMNode;
} | {
    type: "zeroWidth";
    sources: readonly (ParagraphContent | RunContent)[];
    from: number;
    to: number;
    node: PMNode;
};
/** Native positions and deletion geometry read the same inline-cell classification. */
export declare const canonicalNativeCells: (paragraph: PMNode) => Result<NativeCell[], InlineProjectionError>;
export type { CanonicalGapEntry, CanonicalInlineGap, CanonicalSeamExtent, } from "./canonicalInlineGaps.js";
type InlineProjection = {
    text: string;
    /** Each offset's editor positions and the seams they stand for. */
    gaps: CanonicalInlineGaps;
};
/** Whether a story holds an id: all a paragraph's projection asks of a story id set. */
export type StoryIdMembership = Pick<ReadonlySet<number>, "has">;
/** The story's comments as one paragraph's projection reads them. */
export type CanonicalInlineCommentContext = {
    rangedIds: StoryIdMembership;
    pointIds: StoryIdMembership;
    /** The comment ranges open where the paragraph starts. */
    openIds: ReadonlySet<number>;
};
export type CanonicalInlineProjectionArgs = {
    source: Paragraph;
    paragraph: PMNode;
    pairedBookmarkIds: StoryIdMembership;
    commentContext?: CanonicalInlineCommentContext;
};
/** Bind rendered gaps to the operation owner's source leaf ordinals, including collapsed pairs. */
export declare const projectCanonicalInline: ({ source, paragraph, pairedBookmarkIds, commentContext, }: CanonicalInlineProjectionArgs) => Result<InlineProjection, InlineProjectionError>;
/**
 * Paragraph projections kept across projections of a story.
 *
 * A paragraph an edit left keeps its source records, and the block cache
 * keeps its editor node, so its gaps can be reused where the story facts its
 * projection read are the same: the comments open at its start and the
 * comment and bookmark ids it asked about. Gap positions are relative to the
 * paragraph, so a reused projection holds wherever the paragraph now starts.
 */
export declare class InlineProjectionCache {
    private paragraphs;
    project(args: CanonicalInlineProjectionArgs): Result<InlineProjection, InlineProjectionError>;
}
