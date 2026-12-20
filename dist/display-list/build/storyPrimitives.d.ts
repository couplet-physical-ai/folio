/**
 * Stacked story blocks: the header, the footer and a footnote body.
 *
 * These three are not fragments. The layout engine paginates the body only, so
 * a story arrives as a `(blocks, measures)` pair already measured against its
 * own width, and whoever paints it stacks the blocks itself. Every block is
 * then handed to the *same* paragraph, table, image and text-box builders the
 * body uses: a second text painter for headers is exactly how a header comes to
 * disagree with the body about a tab stop or a justified space.
 *
 * The stacking rules differ between the two callers and both are the painter's:
 * `renderFootnoteContent` advances by the measured height of every block, while
 * `renderHeaderFooterContent` honours explicit `w:spacing w:before`, offsets an
 * inline table by `w:jc`/`w:tblInd`, and lets a floating or page-anchored
 * object out of the flow entirely.
 */
import type { FlowBlock, Measure, Page } from "../../layout-engine/types.js";
import type { BuildContext } from "./buildContext.js";
import { type PageComposer } from "./regions.js";
export type PaintStoryOptions = {
    readonly composer: PageComposer;
    readonly blocks: readonly FlowBlock[];
    readonly measures: readonly Measure[];
    /** Page-absolute origin of the story's own content box. */
    readonly xPx: number;
    readonly yPx: number;
    readonly widthPx: number;
    readonly context: BuildContext;
    readonly label: string;
};
type PaintHeaderFooterStoryOptions = PaintStoryOptions & {
    readonly page: Page;
};
/**
 * A footnote body: every block stacks by its measured height, which is the
 * height the paginator reserved the band from.
 */
export declare const paintFootnoteBlocks: ({ composer, blocks, measures, xPx, yPx, widthPx, context, label, }: PaintStoryOptions) => void;
/**
 * The behind-text pictures and text boxes (`wp:anchor` with `behindDoc="1"`) a
 * header or footer story anchors. They are the bottom of the story's layer: the
 * caller paints them before the text of either story.
 */
export declare const paintHeaderFooterBehindContent: (story: PaintHeaderFooterStoryOptions) => void;
/**
 * A header or footer story: its text and its in-front pictures, while
 * {@link paintHeaderFooterBehindContent} paints what is behind the text. Blocks
 * out of the flow (a floating table, a positioned text box) contribute no
 * height and paint where their anchor puts them. An anchored image block is
 * reported: a story holds its anchored pictures as runs.
 */
export declare const paintHeaderFooterBlocks: (story: PaintHeaderFooterStoryOptions) => void;
export {};
