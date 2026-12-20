/**
 * Template Fill Preview — flow-block substitution stage.
 *
 * Rewrites the FlowBlock stream the layout engine consumes so each matched
 * `{{marker}}` range lays out as if its text were the typed preview value:
 * line wrap, pagination, and following text reflow naturally instead of the
 * marker's original width persisting as dead space (the previous overlay
 * approach painted covers over the marker rects, which could not reflow).
 *
 * The substitution is strictly view-side: the ProseMirror document is never
 * touched, so the save path (which converts from the PM doc) is unaffected.
 * The value run keeps the marker's PM range ([from, to)) while carrying the
 * value text, so click-to-position and selection mapping still resolve into
 * the marker range; the host run's formatting is carried onto the value so
 * it renders like the surrounding text. `templatePreview` on the run tells
 * the painter to add the preview classes (`highlighted` paints the accent
 * chip as a layout-aware inline highlight).
 *
 * A conditional block the host reported as not applying is hidden the only way
 * a flow stage can hide one: every top-level block the span swallows whole
 * leaves the stream, so the pages paginate as if it were not in the document
 * and the following paragraph moves up. The dropped block's PM positions then
 * address no block at all, which every consumer already handles — the
 * incremental measure path bails to a full remeasure on the block-count change,
 * the page index and the rect projection find no fragment and report none.
 *
 * A value carrying newlines breaks its lines inside the marker's paragraph: a
 * `{{ path }}` placeholder is an inline directive (the `{{p … }}` form is the
 * one that owns a paragraph), so its value cannot introduce paragraphs, and the
 * paragraph-internal line break is what `w:br` means and what a `lineBreak` run
 * makes the measurer do. Without it the newline stayed inside one text run,
 * which measures as a single line and paints as several — overlapping whatever
 * the layout placed below.
 *
 * Untouched blocks/runs are returned by reference so the painter's
 * fingerprinting and the incremental measure path see them unchanged.
 */
import type { FlowBlock } from "../../layout-engine/types.js";
import type { TemplatePreviewHiddenRange, TemplatePreviewValue } from "../../prosemirror/plugins/templatePreviewValues.js";
/** One marker→value substitution, in PM doc positions. */
export type TemplatePreviewFlowEntry = {
    /** Inclusive PM doc position of the marker start. */
    from: number;
    /** Exclusive PM doc position of the marker end. */
    to: number;
    /** The typed value displayed in place of the marker. */
    value: TemplatePreviewValue;
};
/** What the preview substitutes and what it hides, as the flow stage sees it. */
export type TemplatePreviewFlowState = {
    entries: readonly TemplatePreviewFlowEntry[];
    /** Conditional spans a `false` condition hides, in PM doc positions. */
    hidden: readonly TemplatePreviewHiddenRange[];
};
export type TemplatePreviewFlowOptions = TemplatePreviewFlowState & {
    /** `highlighted` marks substituted runs for the accent-chip CSS. */
    mode: "highlighted" | "plain";
};
/**
 * Replace each entry's marker range with its preview value across the given
 * flow blocks (recursing into table cells and text boxes), and drop the blocks
 * a hidden conditional span swallows whole. Returns the input array unchanged
 * when there is nothing to substitute and nothing to hide.
 */
export declare function applyTemplatePreviewToBlocks(blocks: FlowBlock[], { entries, hidden, mode }: TemplatePreviewFlowOptions): FlowBlock[];
/**
 * PM range covering every substitution and every hidden span that differs
 * between two preview states (changed, added, or removed), or `null` when the
 * flow content both produce is identical. Feeds the layout pipeline's
 * dirty-range invalidation so typing a value re-measures only the blocks
 * hosting the affected markers. A hidden span that appears or disappears also
 * changes the block count, which sends the measure path down its full-remeasure
 * branch regardless of how wide this range is.
 */
export declare function templatePreviewDirtyRange(previous: TemplatePreviewFlowState, next: TemplatePreviewFlowState): {
    from: number;
    to: number;
} | null;
