/**
 * Footnote Layout Utilities
 *
 * Handles scanning for footnote references, mapping them to pages,
 * converting footnote content to measurable FlowBlocks, and measuring the
 * separator stories a footnote area opens with.
 */
import type { FieldTextValues, FlowBlock, FootnoteContent, FootnoteSeparatorBand, Measure, Page } from "../../layout-engine/types.js";
import { FOOTNOTE_ENTRY_MARGIN_BOTTOM, FOOTNOTE_FALLBACK_LINE_HEIGHT } from "../../layout-engine/types.js";
import type { DisplayMode } from "../../managers/EditorModeManager.js";
import type { Endnote, Footnote, NumberingDefinitions, StyleDefinitions, Theme } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
import type { NoteStoryKey } from "../../types/editor-story.js";
import type { ToFlowBlocksOptions } from "./toFlowBlocks.js";
export { FOOTNOTE_ENTRY_MARGIN_BOTTOM, FOOTNOTE_FALLBACK_LINE_HEIGHT };
/**
 * Measures a header, footer or note story. `fieldValues` maps a field run's
 * `pmStart` to the text it is measured at; a field it does not name is
 * measured at its cached result.
 */
export type MeasureBlocksFn = (blocks: FlowBlock[], contentWidth: number, fieldValues: FieldTextValues) => Measure[];
type MeasureNoteStoryOptions = ConvertFootnoteOptions & {
    measureBlocks: MeasureBlocksFn;
};
/**
 * Measures a note story, its fields at the text `resolveFields` gives them.
 * `note` is the note the story is, and absent for a separator story.
 */
export declare const measureNoteStory: (blocks: FlowBlock[], contentWidth: number, options: MeasureNoteStoryOptions, note: NoteStoryKey | undefined) => Measure[];
export type ConvertFootnoteOptions = Pick<ToFlowBlocksOptions, "embeddedFontFamilyMap" | "documentFontFacts" | "mathPresentation"> & {
    /** Whether comment highlights are painted. Defaults to true. */
    showCommentHighlights?: boolean;
    altChunkMarkerText?: string;
    markupView?: DisplayMode;
    styles?: DeepReadonly<StyleDefinitions> | null;
    numbering?: NumberingDefinitions;
    theme?: DeepReadonly<Theme> | null;
    defaultSize?: number;
    fontAlternates?: ToFlowBlocksOptions["fontAlternates"];
    measureBlocks?: MeasureBlocksFn;
    /**
     * Evaluates a note story's fields once, for the note it is (absent for a
     * separator story); each measured line carries their text for the painter.
     * Without it, every field keeps its cached result.
     */
    resolveFields?: (blocks: readonly FlowBlock[], note: NoteStoryKey | undefined) => FieldTextValues;
    /** Document-wide `w:defaultTabStop` in twips — forwarded to toFlowBlocks. */
    defaultTabStopTwips?: number;
    lineBreakRules?: ToFlowBlocksOptions["lineBreakRules"];
    doNotUseHTMLParagraphAutoSpacing?: ToFlowBlocksOptions["doNotUseHTMLParagraphAutoSpacing"];
    justificationCompatibility?: ToFlowBlocksOptions["justificationCompatibility"];
    tableIndentCompatibility?: ToFlowBlocksOptions["tableIndentCompatibility"];
    tableSideBorderAlignment?: ToFlowBlocksOptions["tableSideBorderAlignment"];
    forceAnchorLayoutInCell?: ToFlowBlocksOptions["forceAnchorLayoutInCell"];
    automaticHyphenation?: ToFlowBlocksOptions["automaticHyphenation"];
    /**
     * The note's reference text, when it is not the plain display number: an
     * endnote's number in its `w:numFmt` (`i`, `ii`, …). The note shows the same
     * text as its reference mark in the body.
     */
    displayText?: string;
};
/**
 * Scan FlowBlocks for runs with footnoteRefId set.
 * Returns a list of { footnoteId, pmPos } in document order.
 *
 * Recurses into table cells and text-box content so footnote references
 * nested in tables (incl. tables-within-cells) and text boxes still reach
 * the page-assignment step. Without this walk, inline footnote markers
 * render inside the body but never get an entry in the per-page footnote
 * area.
 */
export declare function collectFootnoteRefs(blocks: FlowBlock[]): {
    footnoteId: number;
    pmPos: number;
}[];
/**
 * Scan FlowBlocks for runs with endnoteRefId set, in document order.
 * Same recursive walk as `collectFootnoteRefs`.
 */
export declare function collectEndnoteRefs(blocks: FlowBlock[]): {
    endnoteId: number;
    pmPos: number;
}[];
type NumberableNote = {
    id: number;
    noteType?: Footnote["noteType"];
};
/**
 * Assign sequential display numbers (1, 2, 3, …) to notes in order of first
 * reference. Word numbers footnotes/endnotes by reference order, not by their
 * `w:id` values, which may be non-contiguous or out of document order. Only
 * `normal` notes are numbered; separator/continuation notes and refs to
 * missing notes consume no number.
 */
export declare function computeNoteDisplayNumbers(notes: readonly NumberableNote[], refNoteIds: readonly number[]): Map<number, number>;
export type NoteDisplayNumberMaps = {
    /** footnote `w:id` → sequential display number */
    footnoteNumbers?: ReadonlyMap<number, number>;
    /** endnote `w:id` → formatted display text */
    endnoteTexts?: ReadonlyMap<number, string>;
};
/**
 * Rewrite body reference-marker run text from the raw `w:id` (which the PM
 * doc stores as the marker text; the save path serializes from the mark
 * attrs, never from this text) to the sequential display number, so the
 * inline marker matches the number rendered in the note area. Must run
 * before measurement so marker widths match the painted digits. Untouched
 * blocks/runs are returned by reference so the painter's fingerprinting and
 * the incremental measure path see them unchanged. Runs keep their PM range,
 * so click-to-position still resolves into the marker (same contract as the
 * template preview substitution).
 */
export declare function remapNoteMarkerText(blocks: FlowBlock[], maps: NoteDisplayNumberMaps): FlowBlock[];
/**
 * After layout, determine which footnotes appear on which pages.
 * Checks each page's fragments to see if any footnoteRef PM positions fall within.
 *
 * Returns Map<pageNumber, footnoteId[]> in document order.
 */
export declare function mapFootnotesToPages(pages: Page[], footnoteRefs: {
    footnoteId: number;
    pmPos: number;
}[]): Map<number, number[]>;
/**
 * Convert a Footnote's content paragraphs to FlowBlocks suitable for rendering.
 * Prepends the display number to the first run of the first paragraph.
 */
export declare function convertFootnoteToContent(footnote: Footnote | Endnote, displayNumber: number, contentWidth: number, options?: ConvertFootnoteOptions): FootnoteContent;
/**
 * A note story's content as flow blocks, through the same projection and
 * conversion a note's text takes. `referenceMarkText` is what the story's own
 * `w:footnoteRef`/`w:endnoteRef` mark shows; a story without one (a separator
 * story) is converted as authored.
 */
export declare function convertNoteStoryToFlowBlocks(content: Footnote["content"], options: ConvertFootnoteOptions, referenceMarkText?: string): {
    flowBlocks: FlowBlock[];
    hasReferenceMark: boolean;
};
export declare function applyFootnotePresentation(blocks: FlowBlock[], displayNumber: number | string): FlowBlock[];
/**
 * The `w:separator` footnote story (§17.11.23) as a page's footnote area opens
 * with it. The separator mark sits in an ordinary paragraph, so the story's
 * lines and the spacing its paragraphs take from the cascade (§17.3.1.33,
 * §17.7.2) all lie above the first note. The rule is drawn across the middle
 * of the story's first line.
 *
 * `undefined` for a document without a separator story: the area then opens
 * with the default band.
 */
export declare function measureFootnoteSeparatorBand(separator: Footnote | undefined, contentWidth: number, options: ConvertFootnoteOptions & {
    measureBlocks: MeasureBlocksFn;
}): FootnoteSeparatorBand | undefined;
/**
 * Build footnote content for all footnotes referenced in the document.
 * Returns a Map<footnoteId, FootnoteContent>.
 */
export declare function buildFootnoteContentMap(footnotes: Footnote[], footnoteRefs: {
    footnoteId: number;
}[], contentWidth: number, options?: ConvertFootnoteOptions): Map<number, FootnoteContent>;
