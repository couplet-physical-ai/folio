/**
 * `LISTNUM` fields a numbered paragraph draws as part of its list marker.
 *
 * A field that opens a numbered paragraph is shown by the marker, which
 * carries its cached result, so the field and the tab after it must not show
 * on the line as well. They are not taken out of the paragraph: each stays in
 * the content, where it stood, as a capture of the markup it was read from.
 * A capture shows nothing and is written back as it stands.
 *
 * One rule decides which captures a paragraph may hold, and the reader, the
 * editor and the save all apply it ({@link planListNumberFold}): a capture is
 * hidden only while it stands at the start of a paragraph whose marker shows
 * it. A field anywhere else is on the line, as the field it is.
 */
import type { ComplexField, FoldedListNumber, Paragraph, ParagraphContent, Run } from "../types/document.js";
/** Whether `content` is markup that may stand between a field and the tab that follows it. */
export declare const isListNumberGapMarker: (content: ParagraphContent) => boolean;
/** Whether `content` is a `LISTNUM` field, by its parsed type or its instruction. */
export declare const isListNumberField: (content: ParagraphContent) => content is ComplexField;
/** A run that holds one tab and nothing else. */
export declare const isTabOnlyRun: (content: ParagraphContent) => content is Run;
/** Whether `value` is what a capture stands for: a complex field, or a run. */
export declare const isFoldedListNumber: (value: unknown) => value is FoldedListNumber;
/** What `content` stands for when it is a capture the fold left, else nothing. */
export declare const foldedListNumberOf: (content: ParagraphContent) => FoldedListNumber | undefined;
/** Whether `content` is a capture the fold left in place of a field or its tab. */
export declare const isFoldedListNumberCapture: (content: ParagraphContent) => boolean;
export type ListNumberFieldFold = {
    /** The content, each folded field and its tab replaced by a capture. */
    content: ParagraphContent[];
    /** The cached display of each folded field that has one, in source order. */
    cached: string[];
    /** Every `LISTNUM` field the content holds, folded or not. */
    fieldCount: number;
};
/**
 * Replace the `LISTNUM` fields that open a paragraph, and the tab after each,
 * by captures of the markup they were read from.
 *
 * Only what stands ahead of the first thing the line shows is folded: a field
 * after text is on the line where the text is. `sourceMarkupOf` answers the
 * markup; a field it has none for is left as the field it is, and ends the
 * fold. Bookmark and comment markers between a field and its tab stay where
 * they are, and the tab is still the field's when only they separate the two.
 */
export declare const foldListNumberFields: (content: readonly ParagraphContent[], sourceMarkupOf: (item: ComplexField | Run) => string | undefined) => ListNumberFieldFold;
/** One item of a paragraph, as far as the fold needs to know it. */
export type ListNumberFoldItem = 
/** A capture of a field, with the text its cached result shows. */
{
    kind: "field";
    cached: string;
}
/** A capture of the tab after a field. */
 | {
    kind: "tab";
}
/** Markup that shows nothing. */
 | {
    kind: "hidden";
}
/** Anything the line shows. */
 | {
    kind: "shown";
};
export type ListNumberFoldPlan = {
    /** The items' indices in the order they are to stand in. */
    order: number[];
    /** Indices of the captures that stay hidden; every other capture goes on the line. */
    hidden: ReadonlySet<number>;
    /** What the marker shows after its own text, or nothing. */
    suffix: string | undefined;
};
/**
 * Decide which captures of a paragraph stay hidden, and what its marker shows.
 *
 * `markerShowsFields` says whether the paragraph's marker shows folded fields
 * at all. When it does not, no capture is hidden.
 *
 * When it does, the captures it shows are the ones that open the paragraph:
 * those ahead of the first thing the line shows, each field followed at most
 * by its own tab. Text put in front of them was put in front of the body, not
 * of the marker, so if the first capture no longer opens the paragraph, it
 * and the captures that stand with it go back to the start. Every capture
 * further in is on the line.
 */
export declare const planListNumberFold: (items: readonly ListNumberFoldItem[], markerShowsFields: boolean) => ListNumberFoldPlan;
/** Derive the marker fold from current captures, never from cached rendering. */
export declare const planParagraphListNumberFold: (content: readonly ParagraphContent[], showsFields: boolean) => ListNumberFoldPlan;
/** The item a capture stands for, which shows on the line; any other item is itself. */
export declare const unfoldedListNumberContent: (content: ParagraphContent) => ParagraphContent;
/**
 * Bring `paragraph` to the one form the fold allows: the captures its marker
 * shows stand at its start, every other capture is the field or the tab it
 * stood for, and the marker shows exactly the fields still hidden behind it.
 * A capture under a tracked change is never hidden.
 */
export declare const normalizeFoldedListNumbers: (paragraph: Paragraph) => void;
