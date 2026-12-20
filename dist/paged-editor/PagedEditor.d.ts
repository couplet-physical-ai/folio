import React from "react";
import type { CSSProperties } from "react";
import type { EditorState, Plugin, Transaction } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import type { CanonicalHistoryDrop, CanonicalHistoryEffect } from "@stll/folio-core/canonical/canonicalSession";
import { type FolioAnonymizationMatch, type FolioAnonymizationTerm } from "@stll/folio-core/controller/anonymizationHighlights";
import { type FolioAutocompleteState } from "@stll/folio-core/controller/autocompleteSuggestion";
import type { CanonicalPasteWarning } from "@stll/folio-core/controller/canonicalClipboard";
import type { CanonicalRoomCollaboration } from "@stll/folio-core/controller/canonicalRoomEditor";
import type { FolioEditor, FolioEditorDocumentIO } from "@stll/folio-core/controller/folioEditor";
import type { NoteStoryKey } from "@stll/folio-core/controller/noteEditorManager";
import { type PageRendererName } from "@stll/folio-core/display-list/editor/pageRenderer";
import type { Layout } from "@stll/folio-core/layout-engine/types";
import type { DisplayMode } from "@stll/folio-core/managers/EditorModeManager";
import { type BlockRect } from "@stll/folio-core/paged-layout/blockGeometry";
import { type ScrollToParaIdOptions } from "@stll/folio-core/paged-layout/paragraphFlash";
import type { HistoryShortcutOwner } from "@stll/folio-core/prosemirror/extensions/core/historyCommands";
import type { ExtensionManager } from "@stll/folio-core/prosemirror/extensions/ExtensionManager";
import type { Document, HeaderFooter, Theme } from "@stll/folio-core/types/document";
import { type DeepReadonly, type ReadonlyDocument } from "@stll/folio-core/types/documentModel";
import type { FolioDerivedFields } from "@stll/folio-core/types/fields";
import type { HiddenHeaderFooterPMsRef } from "../components/HiddenHeaderFooterPMs.js";
import { type FontDefinition } from "./hostFonts.js";
/**
 * A change to the editor's document. `model` is the editor's document model:
 * in a canonical session the session's own document, otherwise the document
 * built from the editor state; read it, never write it. `forHost` is a copy
 * of the model the host owns, made once the change settles: a change still in
 * progress (typing in a note) moves the model alone, and the host hears of it
 * when it settles, with no model left to move.
 */
export type DocumentChange = SettledDocumentChange | {
    model: ReadonlyDocument;
    forHost: null;
} | {
    model: null;
    forHost: Document;
};
type SettledDocumentChange = {
    model: ReadonlyDocument;
    forHost: Document;
};
export type PagedEditorProps = {
    /** Accessible name announced for the editor or read-only document. */
    accessibleName: string;
    /** The document model to edit; the editor reads it and never writes it. */
    document: ReadonlyDocument | null;
    /** Who answers the undo and redo keys; the editor when unset. */
    historyShortcuts?: HistoryShortcutOwner;
    /** Adapter-owned document I/O exposed through the shared controller. */
    documentIO: FolioEditorDocumentIO;
    /**
     * Identity of the loaded document (same across internal edits, distinct per
     * load), used to distinguish a genuine external load from an edited document
     * passed back. `DocxEditor` supplies its loader's per-load identity so the
     * identity and the new document reach the hidden editor in the same render.
     */
    documentIdentity: string;
    /**
     * Host-provided custom font faces to register with the browser (the
     * DocxEditor `fonts` prop). Registered on the same best-effort FontFace path
     * as embedded document fonts, with the same font-ready re-layout so first
     * paint measures against the real metrics.
     */
    fonts?: ReadonlyArray<FontDefinition>;
    /** Theme for styling. */
    theme?: DeepReadonly<Theme> | null;
    /**
     * Whether the first page has its own header and footer, inferred from the
     * header and footer references: merged into the section properties (page
     * size, margins) the editor reads from its document.
     */
    hasTitlePg?: boolean;
    /** Header content for all pages (or pages 2+ when titlePg is set). */
    headerContent?: HeaderFooter | null;
    /** Footer content for all pages (or pages 2+ when titlePg is set). */
    footerContent?: HeaderFooter | null;
    /** Header content for first page only (when titlePg is set). */
    firstPageHeaderContent?: HeaderFooter | null;
    /** Footer content for first page only (when titlePg is set). */
    firstPageFooterContent?: HeaderFooter | null;
    /**
     * Relationship ids for the displayed HF slots — used by the painter to
     * emit `data-rid` on `.layout-page-header` / `.layout-page-footer` and
     * by the layout pipeline to look up persistent hidden HF EditorViews.
     */
    headerContentRId?: string | null;
    footerContentRId?: string | null;
    firstPageHeaderContentRId?: string | null;
    firstPageFooterContentRId?: string | null;
    /** Whether the editor is read-only. */
    readOnly?: boolean;
    /** Gap between pages in pixels. */
    pageGap?: number;
    /** Zoom level (1 = 100%). */
    zoom?: number;
    /** Show the effective body-content boundary for each page. */
    pageRenderer?: PageRendererName;
    /**
     * The review view the body is laid out for: All Markup lays out the authored
     * text, the other views the text they show (see `projectMarkupView`).
     */
    markupView: DisplayMode;
    showCommentHighlights?: boolean;
    /** Localised text for a `w:altChunk` that has no text of its own to show. */
    altChunkMarkerText?: string;
    showMarginGuides?: boolean;
    /** CSS color used for margin guides. */
    marginGuideColor?: string;
    /**
     * Callback when the document changes, once the edits settle: the editor's
     * document model, and the document the host owns.
     */
    onDocumentChange?: (change: DocumentChange) => void;
    /** Callback when a readonly user action would mutate the document. */
    onReadOnlyEditAttempt?: () => void;
    /** Fires when the editor receives a copy event. */
    onCopy?: () => void;
    /** Fires when an editable editor receives a cut event. */
    onCut?: () => void;
    /** Fires when an editable editor receives a paste event. */
    onPaste?: () => void;
    /** Callback when selection changes. */
    onSelectionChange?: (from: number, to: number) => void;
    /**
     * Callback when the active text selection changes. Fires
     * with the resolved PM positions and the selected plain
     * text (atom inline nodes — tab, hard_break — are
     * collapsed to a single space). Useful for consumers that
     * want the selected phrase without having to hold a
     * reference to the editor view themselves; fires on every
     * selection-bearing transaction (caret moves, drag,
     * word-select, programmatic `setSelection`).
     */
    onSelectionTextChange?: (selection: {
        from: number;
        to: number;
        text: string;
    }) => void;
    /** Callback when the hidden body EditorView is created or destroyed. */
    onEditorViewReady?: (view: EditorView | null) => void;
    /** A canonical commit was published, with what it did to the undo history. */
    onCanonicalHistory?: (effect: CanonicalHistoryEffect) => void;
    /** A peer's edit dropped local history steps. */
    onCanonicalHistoryDrop?: (drop: CanonicalHistoryDrop) => void;
    /** A paste put something else in place of content it could not keep. */
    onCanonicalPasteWarnings?: (warnings: readonly CanonicalPasteWarning[]) => void;
    /** External ProseMirror plugins. */
    externalPlugins?: Plugin[];
    /** Paint the template-directive overlay. Toggling this hides the chips even
     *  while the directive plugin stays installed — the hidden view isn't
     *  reconfigured on a same-document plugin change, so gate the overlay here. */
    showTemplateDirectives?: boolean;
    /** The canonical room the canonical session joins. */
    canonicalRoom?: CanonicalRoomCollaboration | undefined;
    /** Extension manager for plugins/schema/commands (optional — falls back to default) */
    extensionManager?: ExtensionManager;
    /** Current tracked-editing state for secondary note stories. */
    suggestionModeActive?: boolean;
    /** Author attached to tracked edits made inside note stories. */
    suggestionAuthor?: string;
    /** Reports the visible note story so outer chrome can target its commands. */
    onActiveNoteStoryChange?: ((story: NoteStoryKey | null) => void) | undefined;
    /** Callback when header or footer is double-clicked for editing. Pass
     * `undefined` to disable header/footer editing entirely. */
    onHeaderFooterDoubleClick?: ((position: "header" | "footer", pageNumber?: number) => void) | undefined;
    /** Active header/footer editing mode (dims body, intercepts body clicks). */
    hfEditMode?: "header" | "footer" | null;
    /** Relationship id of the active header/footer story. */
    activeHeaderFooterRId?: string | null;
    /** Called when user clicks the body area while in HF editing mode. */
    onBodyClick?: () => void;
    /** Custom class name. */
    className?: string;
    /** Custom styles. */
    style?: CSSProperties;
    /** Width reserved after the page for the comments column; the page centres in what is left. */
    pageEndGutter?: number;
    /** Sidebar overlay rendered inside the scroll container (scrolls with document). */
    sidebarOverlay?: React.ReactNode;
    /** Ref callback for the scroll container element. */
    scrollContainerRef?: React.Ref<HTMLDivElement>;
    /** Callback when a hyperlink is clicked (for showing popup). */
    onHyperlinkClick?: (data: {
        href: string;
        displayText: string;
        tooltip?: string;
        anchorEl: HTMLAnchorElement;
    }) => void;
    /** Callback when user right-clicks on the pages (for context menu). */
    onContextMenu?: (data: {
        x: number;
        y: number;
        hasSelection: boolean;
        /**
         * The position under the pointer in the story the menu acts on (a
         * header or footer in their edit mode, else the body), or null when the
         * pointer is on none.
         */
        position: number | null;
    }) => void;
    /** Callback with pre-computed Y positions for comment/tracked-change anchors (for sidebar positioning without DOM queries). */
    onAnchorPositionsChange?: (positions: Map<string, number>) => void;
    /** Reports each completed layout, including replacements with the same page count. */
    onPagesLayout?: (layout: Layout, documentIdentity: string) => void;
    /** Callback for failures the editor recovers from, such as a hyphenation dictionary that cannot load. */
    onError?: (error: Error) => void;
    /** Which mark anchors should be mapped for sidebars/margin markers. */
    anchorPositionMode?: "comments" | "comments-and-revisions";
    /**
     * Terms to highlight wherever they occur in the shown text. Highlights
     * are view state: they never change the document or its history.
     */
    anonymizationTerms?: readonly FolioAnonymizationTerm[] | undefined;
    /** Fields whose display text the host derives, kept current with each edit. */
    derivedFields?: FolioDerivedFields | undefined;
    /** Called with every occurrence each time the set of occurrences changes. */
    onAnonymizationMatchesChange?: ((matches: readonly FolioAnonymizationMatch[]) => void) | undefined;
    /** Called with the inline suggestion each time it changes. */
    onAutocompleteChange?: ((state: FolioAutocompleteState) => void) | undefined;
    /**
     * Called when the user clicks an anonymization highlight in
     * the rendered document. Receives the canonical surface form
     * and label slug; the host wires this to the sidebar bridge.
     */
    onAnonymizationTermClick?: ((canonical: string, label: string) => void) | undefined;
    /**
     * Canonical to highlight as "selected" in the overlay. The
     * first matching rect scrolls into view whenever
     * `anonymizationSelectionSeq` changes (so repeated sidebar
     * clicks of the same term re-trigger the scroll).
     */
    selectedAnonymizationCanonical?: string | null | undefined;
    /** Monotonic counter from the bridge store; drives the re-scroll. */
    anonymizationSelectionSeq?: number | undefined;
};
export type PagedEditorRef = {
    /** The headless editor controller (imperative API + events; Seam 6). */
    getEditor: () => FolioEditor;
    /**
     * The current document, built over the editor's model and sharing its
     * parts: read it, never write it (`DocxEditorRef.getDocument` hands a copy).
     */
    getDocument: () => ReadonlyDocument | null;
    /**
     * The editor's document model, without a copy: in a canonical session the
     * session's own document (read it, never write it); otherwise null.
     */
    readDocumentModel: () => ReadonlyDocument | null;
    /** Get the ProseMirror EditorState. */
    getState: () => EditorState | null;
    /** Get the ProseMirror EditorView. */
    getView: () => EditorView | null;
    /** Get the active body, header/footer, or note-story view. */
    getActiveView: () => EditorView | null;
    /** Close the visible note story, if one is active. */
    closeNoteStory: () => void;
    /**
     * Look up the persistent hidden HF EditorView by `rId`. Returns null when
     * the slot isn't mounted (e.g. document has no HF for that rId, or the
     * hidden host hasn't mounted yet).
     */
    getHfView: (rId: string) => EditorView | null;
    insertHeaderFooterPageField: HiddenHeaderFooterPMsRef["insertPageField"];
    /**
     * Force-create the hidden editor view if it has been deferred.
     * Use from surfaces that need a live view before any user
     * interaction (e.g. AI chat reading a snapshot of the doc).
     */
    ensureView: (options?: {
        focus?: boolean;
    }) => void;
    /** Focus the editor. */
    focus: () => void;
    /** Blur the editor. */
    blur: () => void;
    /** Check if focused. */
    isFocused: () => boolean;
    /** Dispatch a transaction. */
    dispatch: (tr: Transaction) => void;
    /** Undo. */
    undo: () => boolean;
    /** Redo. */
    redo: () => boolean;
    /** Check whether undo is available. */
    canUndo: () => boolean;
    /** Check whether redo is available. */
    canRedo: () => boolean;
    /** Set selection by PM position. */
    setSelection: (anchor: number, head?: number) => void;
    /** Get current layout. */
    getLayout: () => Layout | null;
    /** Force re-layout. */
    relayout: () => void;
    /** Scroll the visible pages to bring a PM position into view. */
    scrollToPosition: (pmPos: number) => void;
    /** Scroll the visible pages to bring a page into view. */
    scrollToPage: (pageNumber: number) => void;
    /**
     * Scroll the paginated view to the paragraph with the given Word `w14:paraId`.
     * Returns whether a matching paragraph exists in the ProseMirror document.
     */
    scrollToParaId: (paraId: string, options?: ScrollToParaIdOptions) => boolean;
    /**
     * Set (or clear, with `null`) the persistent passage highlight overlay. The
     * range is projected onto the painted pages and painted with a translucent
     * wash; it does not move the PM selection. Replaces any previous highlight.
     * The overlay is cleared automatically on the next doc-changing transaction.
     */
    setPassageHighlight: (range: {
        from: number;
        to: number;
    } | null) => void;
    /** Painted geometry for one AI-snapshot block. */
    getBlockRect: (blockId: string) => BlockRect | null;
    /** Painted geometry for many AI-snapshot blocks in one layout read. */
    getBlockRects: (blockIds: readonly string[]) => ReadonlyMap<string, BlockRect>;
    /** The scroll root that owns the painted pages. */
    getScrollRoot: () => HTMLElement | null;
    /** Subscribe to changes in the set or contents of painted pages. */
    onLayoutChange: (listener: () => void) => () => void;
};
export declare const DEFAULT_PAGE_GAP = 24;
type DeferredEditorKeyDownEvent = {
    altKey: boolean;
    ctrlKey: boolean;
    key: string;
    metaKey: boolean;
    nativeEvent: {
        isComposing: boolean;
    };
};
export declare const isDeferredEditorKeyDown: (event: DeferredEditorKeyDownEvent) => boolean;
/** Padding above page content in the viewport div. */
export declare const VIEWPORT_PADDING_TOP = 24;
/**
 * PagedEditor - Main paginated editing component.
 */
export declare const PagedEditor: React.ForwardRefExoticComponent<PagedEditorProps & React.RefAttributes<PagedEditorRef>>;
export {};
