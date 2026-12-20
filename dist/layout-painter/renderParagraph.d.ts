/**
 * Paragraph Fragment Renderer
 *
 * Renders paragraph fragments with lines and text runs to DOM.
 * Handles text formatting, alignment, and positioning.
 */
import type { TabWidthResult } from "../layout-engine/measure/tabCalculator.js";
import type { HyperlinkInfo, MeasuredLine, ParagraphBlock, ParagraphBorders, ParagraphFragment, ParagraphMeasure, Run, TabRun, TabStop, TextRun } from "../layout-engine/types.js";
import { type ParagraphGroupNeighbor } from "../utils/paragraphGrouping.js";
import { type PhysicalParagraphInlineLayout } from "../utils/paragraphInlineLayout.js";
import type { RenderContext } from "./renderUtils.js";
/**
 * CSS class names for paragraph rendering
 */
export declare const PARAGRAPH_CLASS_NAMES: {
    fragment: string;
    line: string;
    run: string;
    text: string;
    tab: string;
    image: "layout-run-image";
    lineBreak: string;
};
/**
 * Options for rendering a paragraph
 */
export type RenderParagraphOptions = {
    /** Document to create elements in */
    document?: Document;
    /** Fragment's Y position relative to content area (for per-line margin calculation) */
    fragmentContentY?: number;
    /** Borders from the previous adjacent paragraph (for border grouping) */
    prevBorders?: ParagraphBorders;
    /** Borders from the next adjacent paragraph (for border grouping) */
    nextBorders?: ParagraphBorders;
    /** Previous adjacent paragraph and inter-paragraph gap (for grouping, shading, and between placement) */
    prevParagraph?: ParagraphGroupNeighbor;
    /** Next adjacent paragraph and inter-paragraph gap (for grouping and side-border continuity) */
    nextParagraph?: ParagraphGroupNeighbor;
    /** True when the container already includes leading spacing inside the fragment box via paddingTop */
    leadingSpacingIncludedInFragment?: boolean;
    /** Inline image runs already rendered for this paragraph block */
    renderedInlineImageKeys?: Set<string>;
};
export declare function getRenderableTextColor(run: TextRun | TabRun): string | undefined;
/**
 * The colour a list marker paints in, or undefined for the canvas text colour.
 * Black and `auto` fall back to the canvas colour, as they do for runs.
 */
export declare function getRenderableListMarkerColor(color: string | undefined): string | undefined;
/**
 * How CSS spells each bidirectional wrapper: an override switches the
 * bidirectional algorithm off for its content, an embedding opens a level and
 * leaves it on.
 *
 * Both painters write the keyword from here, so the DOM painter and the
 * display list cannot spell the pair differently.
 */
export declare const UNICODE_BIDI_BY_WRAPPER_CONTROL: {
    readonly override: "bidi-override";
    readonly embedding: "embed";
};
/**
 * Get leader character for tab
 */
export declare function getLeaderChar(leader: string): string | null;
/**
 * Slice runs for a specific line
 *
 * @param block - The paragraph block
 * @param line - The line measurement
 * @returns Array of runs for this line
 */
export declare function sliceRunsForLine(block: ParagraphBlock, line: MeasuredLine): Run[];
/**
 * Split each text run carrying an East-Asian font into per-script sub-runs, so
 * CJK code points render with `eastAsiaFontFamily` and the rest with
 * `fontFamily`. Each sub-run gets a contiguous, exact `pmStart`/`pmEnd` (the
 * same offset math as `sliceRunsForLine`), keeping PM position mapping,
 * selection rects, and click-to-caret correct. The measurer segments the same
 * way, so the per-run advances sum to the measured run width. Non-text runs and
 * runs without CJK pass through unchanged (the common path).
 */
export declare function splitTextRunsByEastAsia(runs: Run[]): Run[];
type CollapsibleLineEdgeSpacesResult = {
    runs: Run[];
    collapsedLeadingRuns: Set<TextRun>;
    collapsedTrailingRuns: Set<TextRun>;
};
/**
 * Word keeps ordinary line-edge spaces addressable in the document model but
 * gives them no painted advance. Collapsible trailing spaces always collapse;
 * leading spaces collapse only after a soft wrap, not at the authored
 * paragraph start or after a manual line break. Split paint runs to preserve
 * exact PM ranges.
 */
export declare const splitCollapsibleLineEdgeSpaces: (sourceRuns: Run[], collapseLeading: boolean) => CollapsibleLineEdgeSpacesResult;
/**
 * Which spaces of a justified line take its slack.
 *
 * A tab (`w:tab`, ECMA-376 17.3.3.32) holds its stop, so on a line with one
 * the text before the last tab keeps its natural spacing and only the spaces
 * after it stretch or shrink. The spaces between that tab and the first
 * character after it keep their natural advance too: they sit at the stop, not
 * between words. Both page painters read the line through this plan, so they
 * cannot come to justify a tab line differently.
 */
export type JustifiedLineSpaces = {
    /**
     * The line's runs. On a justified line, a text run after the last tab that
     * starts with spaces is split where its text starts.
     */
    readonly runs: Run[];
    /** The line's last tab, or -1. */
    readonly lastTabIndex: number;
    /** The first run whose spaces take the slack: 0 on a line without a tab. */
    readonly stretchStartIndex: number;
    /** Whether a break (`w:br`) closes the line. */
    readonly closedByBreak: boolean;
};
export declare const planJustifiedLineSpaces: (sourceRuns: Run[], justified: boolean) => JustifiedLineSpaces;
/**
 * Whether the spaces of `plan.runs[index]` take the line's slack, given the
 * alignment of the stop the last tab reached once it is painted.
 *
 * A center, end or decimal stop (`ST_TabJc`, ECMA-376 17.18.84) positions the
 * text after it, so on a line a break closes that text keeps its natural
 * spacing. On a line that wraps, the text runs on past the stop and stretches
 * as plain text.
 */
export declare const takesJustifiedSlack: (plan: JustifiedLineSpaces, index: number, lastTabStop: TabWidthResult["alignment"] | undefined) => boolean;
export declare const startsAfterSoftWrap: (block: ParagraphBlock, line: MeasuredLine) => boolean;
/**
 * Options for rendering a line with justify support
 */
type RenderLineOptions = {
    /** Available width for the line (content area width minus indentation) */
    availableWidth: number;
    /** Whether this is the last line of the paragraph */
    isLastLine: boolean;
    /** Whether this is the first line of the paragraph */
    isFirstLine: boolean;
    /** Whether a justified final line stretches ({@link justifiedFinalLineStretches}). */
    finalLineStretches: boolean;
    /** Tab stops from paragraph attributes */
    tabStops?: TabStop[];
    /** Render context for field substitution */
    context?: RenderContext;
    /** Page-coordinate X origin for clipping the authored image extent. */
    imageOriginX?: number;
    /** Actual shared line origin used for inline image clipping. */
    inlineImageLineStartX?: number;
    /** Left indent in pixels */
    leftIndentPx?: number;
    /** Authored OOXML left indent used by logical tab-stop calculations. */
    tabLeftIndentPx?: number;
    /** First line indent in pixels (positive) or hanging indent (negative) */
    firstLineIndentPx?: number;
    /** Paragraph base direction for logical first-line indentation. */
    isRtl?: boolean;
    /** Explicit alignment after resolving authored bidi physical sides. */
    explicitAlignment?: PhysicalParagraphInlineLayout["explicitAlignment"];
    /** Full paragraph content-box width before physical indents. */
    contentWidthPx?: number;
    /** Line-specific floating image margins (calculated per-line based on Y overlap) */
    floatingMargins?: {
        leftMargin: number;
        rightMargin: number;
    };
    /** Track inline image runs already rendered in this paragraph fragment to prevent duplicates */
    renderedInlineImageKeys?: Set<string>;
    /** Hyperlink fragments whose complete displayed text is a URL. */
    leftToRightDisplayedUrlHyperlinks?: ReadonlySet<HyperlinkInfo>;
    /**
     * Rightmost x where inline content may render, in content-area coords. Used
     * by the right-tab anchor (TOC pattern); passed in directly rather than
     * recomposed from `leftIndentPx + availableWidth` because availableWidth
     * excludes the hung-out region for some inputs and would drift.
     */
    lineRightEdgePx?: number;
};
/**
 * Render a single line
 *
 * @param block - The paragraph block
 * @param line - The line measurement
 * @param alignment - Text alignment
 * @param doc - Document to create elements in
 * @param options - Additional options for justify calculation
 * @returns The line DOM element
 */
export declare function renderLine(block: ParagraphBlock, line: MeasuredLine, alignment: "left" | "center" | "right" | "justify" | undefined, doc: Document, lineOptions?: RenderLineOptions): HTMLElement;
export declare const paragraphHasTrackedChanges: (block: ParagraphBlock) => boolean;
/**
 * Render a paragraph fragment
 *
 * @param fragment - The fragment to render
 * @param block - The paragraph block
 * @param measure - The paragraph measurement
 * @param context - Rendering context
 * @param options - Rendering options
 * @returns The fragment DOM element
 */
export declare function renderParagraphFragment(fragment: ParagraphFragment, block: ParagraphBlock, measure: ParagraphMeasure, context: RenderContext, options?: RenderParagraphOptions): HTMLElement;
export {};
