/**
 * Header / Footer Layout Utilities
 *
 * The header/footer rendering pipeline lives here so any rendering adapter
 * can share the conversion logic and just supply its platform-specific
 * `MeasureBlocksFn`. Mirrors the footnote pipeline in `footnoteLayout.ts`.
 *
 * Pipeline:
 *   HF.content -> headerFooterToProseDoc -> toFlowBlocks
 *     -> normalizeHeaderFooterMeasureBlocks (measure copy: drops floats and
 *        style-inherited spacing the renderer zeroes anyway, marks the
 *        canonical trailing-empty-paragraph-after-table as zero-height in
 *        headers)
 *     -> measureBlocks (caller-supplied)
 *     -> HeaderFooterContent (blocks, measures, height, visualTop/Bottom)
 *
 * The render side uses the ORIGINAL block list (full data: floating images,
 * inherited spacing). Measurement uses the normalized copy.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { FieldTextValues, FlowBlock, HeaderFooterContent, Measure, PageMargins } from "../../layout-engine/types.js";
import type { DisplayMode } from "../../managers/EditorModeManager.js";
import type { HeaderFooter, NumberingDefinitions, StyleDefinitions, Theme } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
import type { MeasureBlocksFn } from "./footnoteLayout.js";
import type { ToFlowBlocksOptions } from "./toFlowBlocks.js";
export type HeaderFooterMetrics = {
    section: "header" | "footer";
    pageSize: {
        w: number;
        h: number;
    };
    margins: PageMargins;
};
export declare function normalizeHeaderFooterMeasureBlocks(blocks: FlowBlock[], section?: HeaderFooterMetrics["section"]): FlowBlock[];
export declare function calculateHeaderFooterVisualBounds(blocks: FlowBlock[], measures: Measure[], flowHeight: number, metrics: HeaderFooterMetrics): {
    visualTop: number;
    visualBottom: number;
};
/**
 * Compute flow-only header/footer bounds, excluding anchored/floating objects
 * such as full-page letterheads and watermarks. Word positions those objects on
 * the page independently from header/footer flow. Keeping them in
 * `visualBottom` is still correct for rendering and page-hash invalidation;
 * these bounds separately describe the in-flow portion for API consumers.
 */
export declare function calculateHeaderFooterMarginPushBounds(blocks: FlowBlock[], measures: Measure[], flowHeight: number, metrics: HeaderFooterMetrics): {
    top: number;
    bottom: number;
};
/**
 * Find the lower page edge of header `wrapTopAndBottom` artwork that overlaps
 * the authored body start. Unlike ordinary anchored artwork, this wrap mode
 * reserves a full-width horizontal band even when the drawing paints behind
 * text. Bands wholly below the body start need page-local flow support and are
 * intentionally not flattened into a top margin here.
 */
export declare function calculateHeaderFooterBodyTopClearance(blocks: FlowBlock[], flowHeight: number, metrics: HeaderFooterMetrics): number | undefined;
export type ConvertHeaderFooterOptions = {
    /** Review projection applied before header/footer measurement. Defaults to All Markup. */
    markupView?: DisplayMode;
    /** Whether comment highlights are painted. Defaults to true. */
    showCommentHighlights?: boolean;
    altChunkMarkerText?: string;
    styles?: DeepReadonly<StyleDefinitions> | null;
    numbering?: NumberingDefinitions;
    theme?: DeepReadonly<Theme> | null;
    defaultSize?: number;
    fontAlternates?: ToFlowBlocksOptions["fontAlternates"];
    embeddedFontFamilyMap?: ReadonlyMap<string, string>;
    documentFontFacts?: ToFlowBlocksOptions["documentFontFacts"];
    mathPresentation?: ToFlowBlocksOptions["mathPresentation"];
    /** Measures the story's blocks, its fields at the text `resolveFields` gave. */
    measureBlocks: MeasureBlocksFn;
    /**
     * Evaluates the story's fields once. Their text is measured and carried on
     * each line for the painter; without it, every field keeps its cached
     * result.
     */
    resolveFields?: (blocks: readonly FlowBlock[]) => FieldTextValues;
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
     * Relationship id of the source HF part. Stamped onto the returned
     * `HeaderFooterContent.rId` so the painter can emit `data-rid` on the
     * `.layout-page-header` / `.layout-page-footer` DOM node for the pointer
     * pipeline (`HiddenHeaderFooterPMs` + `findHfPmSpans`).
     */
    rId?: string;
};
/**
 * Convert HeaderFooter (document type) to HeaderFooterContent (render type).
 *
 * Routes through the same pipeline as the body: HF.content ->
 * headerFooterToProseDoc -> toFlowBlocks -> measureBlocks. The inline editor
 * uses the same conversion chain, so block support (paragraph, table, image,
 * textBox, fields) and the inline editor's content stay in lockstep.
 *
 * No result cache — typing in the body shouldn't recompute HF, but the
 * upstream cache keyed on `HeaderFooter` identity went stale after inline
 * edits. The HF pipeline runs at most four times per layout pass and the
 * paragraph-level measurement cache one layer down covers most of the work.
 */
export declare function convertHeaderFooterToContent(headerFooter: HeaderFooter | null | undefined, contentWidth: number, metrics: HeaderFooterMetrics, options: ConvertHeaderFooterOptions): HeaderFooterContent | undefined;
/**
 * Same as {@link convertHeaderFooterToContent}, but sourced from a live
 * ProseMirror document instead of `HeaderFooter.content`. Used by the
 * persistent hidden HF EditorView pipeline so the painter renders the PM's
 * current state (Word-style WYSIWYG: every keystroke repaints).
 *
 * The pmDoc is expected to be a body-shaped PM doc (the result of
 * `headerFooterToProseDoc` at mount, plus any user edits applied since).
 * Theme and styles are threaded again because effective character-style
 * toggles cannot all be represented by the flattened ProseMirror marks.
 */
export declare function convertHeaderFooterPmDocToContent(pmDoc: PMNode | null | undefined, contentWidth: number, metrics: HeaderFooterMetrics, options: ConvertHeaderFooterOptions): HeaderFooterContent | undefined;
/**
 * A paragraph-relative wrapping image that spans the whole story width leaves
 * no side on which following content can flow. Retain the host paragraph's
 * line box and reserve the complete anchored extent after it.
 */
type ReserveHeaderFooterFullWidthWrapBandsOptions = {
    blocks: FlowBlock[];
    measures: Measure[];
    contentWidth: number;
    metrics: HeaderFooterMetrics;
};
export declare function reserveHeaderFooterFullWidthWrapBands({ blocks, measures, contentWidth, metrics, }: ReserveHeaderFooterFullWidthWrapBandsOptions): Measure[];
export {};
