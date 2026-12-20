/**
 * What a markup view reads: the document with every tracked change resolved
 * the way the view shows it, without changing the document.
 *
 * Word lays each review view out from the text that view shows. Original is
 * the document with every revision rejected, No Markup and Simple Markup the
 * document with every revision accepted, and All Markup the authored document
 * with its revisions inline. Laying a view out as All Markup and hiding runs
 * afterwards keeps All Markup's line breaks, justification and paragraph
 * heights, so the view is resolved here, before layout, by the same resolver
 * the Accept All and Reject All commands dispatch.
 *
 * The resolved document is a projection: the editor state keeps the authored
 * document, and `positionMap` maps its positions to the projection's so the
 * layout can address every painted character by the editor position it shows.
 */
import type { Node as PMNode } from "prosemirror-model";
import { EditorState } from "prosemirror-state";
import type { StepMap } from "prosemirror-transform";
import type { RevisionDecision } from "@stll/docx-core/ops";
import { indexedPositionMap } from "../internal/indexedPositionMap.js";
import type { DisplayMode } from "../managers/EditorModeManager.js";
import type { NumberingDefinitions, StyleDefinitions } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
type PositionRange = {
    from: number;
    to: number;
};
export type MarkupViewProjection = 
/** The view lays the authored document out as it stands. */
{
    type: "authored";
} | {
    type: "resolved";
    /** The document as the view reads it. */
    doc: PMNode;
    /** Authored (editor) positions to `doc` positions. */
    positionMap: StepMap;
    /** `positionMap`, indexed for lookups. */
    toView: ReturnType<typeof indexedPositionMap>;
    /** `positionMap` inverted and indexed: `doc` positions to editor positions. */
    toEditor: ReturnType<typeof indexedPositionMap>;
    /**
     * Ranges of `doc` whose paragraphs carry a change indicator (Simple
     * Markup's change bar); empty for a view without indicators.
     */
    changeBarRanges: readonly PositionRange[];
    /**
     * Whether the resolver left part of the story as authored (a table
     * revision it cannot resolve). The projection still shows every revision
     * it could resolve; the caller reports the rest.
     */
    completeness: "complete" | "partial";
};
/**
 * The document a markup view lays out, for the state's current document.
 * Cached per editor state: the resolver also reads its styles and numbering
 * plugins, which may change while the document node stays the same.
 */
/** How a view resolves the revisions it reads, or null when it shows them inline. */
export declare const markupViewResolutionMode: (view: DisplayMode) => RevisionDecision | null;
export declare const projectMarkupView: (state: EditorState, view: DisplayMode) => MarkupViewProjection;
/**
 * Where a caret at editor `position` is painted in a view. A position the view
 * shows is its own; one inside text the view does not show (a deletion in No
 * Markup, an insertion in Original, typed there with tracking on) moves to the
 * nearest place the view shows before it, the way the caret sits at the edge
 * of text it cannot enter.
 */
export declare const visibleCaretPosition: (projection: MarkupViewProjection, position: number) => number;
type ProjectStoryMarkupViewOptions = {
    doc: PMNode;
    markupView: DisplayMode;
    styles?: DeepReadonly<StyleDefinitions> | null | undefined;
    numbering?: NumberingDefinitions | undefined;
};
/** Detached stories use the same state-aware projection owner as the body. */
export declare const projectStoryMarkupView: ({ doc, markupView, styles, numbering, }: ProjectStoryMarkupViewOptions) => MarkupViewProjection;
export {};
