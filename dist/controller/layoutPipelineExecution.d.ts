import type { EditorState } from "prosemirror-state";
import type { createDisplayListPagePainter } from "../display-list/editor/displayListPagePainter.js";
import { type PageRendererName } from "../display-list/editor/pageRenderer.js";
import type { ConvertHeaderFooterOptions, HeaderFooterMetrics } from "../layout-bridge/convert/headerFooterLayout.js";
import type { ColumnLayout } from "../layout-engine/index.js";
import type { FlowBlock, FootnoteContent, Layout, Measure, PageHeaderFooterRefs, PageMargins } from "../layout-engine/types.js";
import type { BlockLookup, LayoutPainter } from "../layout-painter/index.js";
import type { FootnoteRenderItem, HeaderFooterContent } from "../layout-painter/renderPage.js";
import type { DisplayMode } from "../managers/EditorModeManager.js";
import type { LayoutSelectionGate } from "../paged-layout/LayoutSelectionGate.js";
import type { TemplatePreviewEntry, TemplatePreviewHiddenRange } from "../prosemirror/plugins/templatePreviewValues.js";
import type { Document, HeaderFooter, SectionProperties, StyleDefinitions, Theme } from "../types/document.js";
import { type DeepReadonly, type ReadonlyDocument } from "../types/documentModel.js";
import type { HyphenationReadiness } from "./hyphenationReadiness.js";
import { type LayoutRunOptions } from "./layoutRunOptions.js";
import type { LayoutSession } from "./layoutSession.js";
export type LayoutOutcome = {
    blocks?: FlowBlock[];
    measures?: Measure[];
    layout?: Layout;
    blockLookup?: BlockLookup;
};
export type LayoutPipelineDeps<THfPMs> = {
    contentWidth: number;
    columns: ColumnLayout | undefined;
    pageSize: {
        w: number;
        h: number;
    };
    margins: PageMargins;
    pageGap: number;
    showMarginGuides: boolean;
    marginGuideColor: string | undefined;
    syncCoordinator: LayoutSelectionGate;
    headerContent: HeaderFooter | null | undefined;
    footerContent: HeaderFooter | null | undefined;
    firstPageHeaderContent: HeaderFooter | null | undefined;
    firstPageFooterContent: HeaderFooter | null | undefined;
    headerContentRId: string | null | undefined;
    footerContentRId: string | null | undefined;
    firstPageHeaderContentRId: string | null | undefined;
    firstPageFooterContentRId: string | null | undefined;
    sectionHeaderFooterRefs: PageHeaderFooterRefs[] | undefined;
    theme: DeepReadonly<Theme> | null | undefined;
    sectionProperties: SectionProperties | null | undefined;
    /** The model; the pipeline reads it through `readModel`. */
    document: ReadonlyDocument | null;
    defaultTabStop: number | undefined;
    mirrorMargins: boolean;
    styles: DeepReadonly<StyleDefinitions> | null | undefined;
    layout: Layout | null;
    hfPMs: THfPMs;
    painter: LayoutPainter | null;
    pagesContainer: HTMLDivElement | null;
    session: LayoutSession;
    renderHfFromContentOrPm: (hf: HeaderFooter | null | undefined, rId: string | null | undefined, hfPMs: THfPMs, contentWidth: number, metrics: HeaderFooterMetrics, options: ConvertHeaderFooterOptions) => HeaderFooterContent | undefined;
    renderHeaderFooterContentByRId: (source: Map<string, HeaderFooter> | undefined, hfPMs: THfPMs, contentWidth: number, metrics: HeaderFooterMetrics, options: ConvertHeaderFooterOptions) => Map<string, HeaderFooterContent> | undefined;
    /** Names the faces measurement can use now (`fontReadiness.readFontSetSignature`). */
    readFontSetSignature: () => string;
    buildFootnoteRenderItems: (pageFootnoteMap: Map<number, number[]>, footnoteContentMap: Map<number, FootnoteContent>, doc: Document | null) => Map<number, FootnoteRenderItem[]>;
    describeInvalidHighlightMarks: (doc: EditorState["doc"]) => string;
    /**
     * Which renderer paints the pages. `"legacy"` is the painter that has always
     * painted them; `"display-list"` builds the painter-neutral paint IR from
     * this layout and paints the pages from it, so the editor and an export draw
     * from one structure.
     *
     * Only the *painting* is swapped. Page shells, virtualization, the
     * fingerprint comparison that skips an unchanged page and the painted event
     * are page-container concerns and stay shared, because a second copy of them
     * is how incremental repaint would quietly stop working on long documents.
     */
    pageRenderer?: PageRendererName;
    emptyTemplatePreviewEntries: readonly TemplatePreviewEntry[];
    emptyTemplatePreviewHidden: readonly TemplatePreviewHiddenRange[];
    /** Follows up on the hyphenation dictionaries a run lacked (relayout or error). */
    hyphenationReadiness: HyphenationReadiness;
    /**
     * The review view the body is laid out for. A view other than All Markup
     * lays out the text it shows (every revision accepted or rejected), not the
     * authored text with runs hidden afterwards.
     */
    markupView: DisplayMode;
    /** Independent highlight visibility in All Markup; resolved views always hide comments. */
    showCommentHighlights?: boolean;
    /** Localised text for a `w:altChunk` that has no text of its own to show. */
    altChunkMarkerText?: string;
};
export type DisplayListPagePainterFactory = typeof createDisplayListPagePainter;
type LayoutPipelineExecutionDeps<THfPMs> = Omit<LayoutPipelineDeps<THfPMs>, "pageRenderer"> & {
    displayListPagePainter?: DisplayListPagePainterFactory;
};
export declare function runLayoutPipelineWithPainter<THfPMs>(deps: LayoutPipelineExecutionDeps<THfPMs>, state: EditorState, options?: LayoutRunOptions): LayoutOutcome;
export {};
