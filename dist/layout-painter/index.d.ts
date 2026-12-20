/**
 * Layout Painter
 *
 * Main entry point for rendering Layout data to DOM.
 * Provides reconciliation for efficient incremental updates.
 */
import type { FlowBlock, Layout, Measure } from "../layout-engine/types.js";
import { IMAGE_CLASS_NAMES } from "../render-dom/imageClassNames.js";
import type { NoteStoryKey } from "../types/editor-story.js";
import type { FeatureRegistry } from "./registry/registry.js";
import { FRAGMENT_CLASS_NAMES, renderFragment } from "./renderFragment.js";
import { renderImageFragment } from "./renderImage.js";
import { renderPage, renderPages } from "./renderPage.js";
import { renderLine, renderParagraphFragment, sliceRunsForLine } from "./renderParagraph.js";
import { renderTableFragment, TABLE_CLASS_NAMES, tableDevicePixelStyle } from "./renderTable.js";
import { renderTextBoxFragment, TEXTBOX_CLASS_NAMES } from "./renderTextBox.js";
import type { RenderContext } from "./renderUtils.js";
export { renderPage, renderPages, renderParagraphFragment, renderTableFragment, renderImageFragment, renderFragment, sliceRunsForLine, renderLine, FRAGMENT_CLASS_NAMES, TABLE_CLASS_NAMES, tableDevicePixelStyle, IMAGE_CLASS_NAMES, renderTextBoxFragment, TEXTBOX_CLASS_NAMES, type RenderContext, };
export { releaseDisplayPageResources } from "../display-list/pageResourceOwnership.js";
export { layoutPageFieldContext, type PageFieldContext, } from "../fields/paintedFieldText.js";
export type { RunningStyleReferences } from "../fields/runningStyleReferences.js";
export { createFeatureRegistry } from "./registry/registry.js";
export type { FeatureRegistry } from "./registry/registry.js";
export { createDefaultRegistry } from "./registry/modules.js";
export type { FeatureModule, FeatureRenderInput, FeatureDispatchInput, FeatureFallback, BlockFor, MeasureFor, FragmentFor, } from "./registry/types.js";
/**
 * Block lookup entry for painter
 */
export type BlockLookupEntry = {
    block: FlowBlock;
    measure: Measure;
    version?: string;
    /** The note story a block flowed with the body belongs to (endnote content). */
    noteStory?: NoteStoryKey;
};
/**
 * Block lookup map type
 */
export type BlockLookup = Map<string, BlockLookupEntry>;
/**
 * Painter options
 */
export type PainterOptions = {
    /** Document to create elements in */
    document?: Document;
    /** Gap between pages in pixels */
    pageGap?: number;
    /** Show page shadows */
    showShadow?: boolean;
    /** Background color for pages */
    pageBackground?: string;
    /** Container background color */
    containerBackground?: string;
    /**
     * Optional custom feature registry. Defaults to `createDefaultRegistry()`.
     * Pass a custom registry to swap or extend renderers without subclassing
     * `LayoutPainter`.
     */
    registry?: FeatureRegistry;
};
/**
 * Layout Painter class
 *
 * Renders Layout data to DOM with efficient reconciliation.
 * Only updates changed pages and fragments for better performance.
 */
export declare class LayoutPainter {
    private container;
    private blockLookup;
    private pageStates;
    private totalPages;
    private readonly options;
    private readonly doc;
    private readonly registry;
    constructor(options?: PainterOptions);
    /**
     * Set the block lookup map for rendering fragments
     */
    setBlockLookup(lookup: BlockLookup): void;
    /**
     * Mount the painter to a container element
     */
    mount(container: HTMLElement): void;
    /**
     * Unmount the painter
     */
    unmount(): void;
    /**
     * Apply styles to the container
     */
    private applyContainerStyles;
    /**
     * Paint a layout to the container
     */
    paint(layout: Layout): void;
    /**
     * Render a page using block lookup for full fragment rendering
     */
    private renderPageWithLookup;
    /**
     * Render a fragment via the feature-module registry. Dispatch is O(1)
     * keyed on `fragment.kind`; modules supply the actual render. Fragments
     * without a resolved block/measure or with an unregistered kind fall
     * back to the placeholder renderer (`renderFragment`).
     */
    private renderFragmentWithLookup;
    /**
     * Apply positioning styles to a fragment element
     */
    private applyFragmentPosition;
    /**
     * Get the current page count
     */
    getPageCount(): number;
    /**
     * Get a page element by index
     */
    getPageElement(index: number): HTMLElement | null;
    /**
     * Scroll to a specific page
     */
    scrollToPage(pageNumber: number): void;
}
/**
 * Create a new LayoutPainter instance
 */
export declare function createPainter(options?: PainterOptions): LayoutPainter;
