export { resolveListTemplate, resolveListTemplateWithComponents, } from "../docx/listTemplate.js";
export type { ResolvedListComponent, ResolvedListTemplate, } from "../docx/listTemplate.js";
import type { CounterFormat } from "../types/document.js";
import type { ParagraphAttrs } from "./schema/nodes.js";
export type ListCounterState = {
    counters: Map<number, number[]>;
    abstractCounters: Map<number, number[]>;
    /** The levels of list instances a paragraph has used, as `numId:level`. */
    seenLevels: Set<string>;
    lastAdvancedNumId?: number;
};
export type ListCounterStreams = {
    final: ListCounterState;
    original: ListCounterState;
};
export type ListCounterStream = keyof ListCounterStreams;
export type AdvancedListMarker = {
    marker: string | null;
    counterAttrs: ParagraphAttrs;
    counterState: ListCounterState;
    stream: ListCounterStream;
};
export type VisibleListMarker = {
    marker: string | null;
    counterAttrs: ParagraphAttrs;
    counterState: ListCounterState;
    stream: ListCounterStream;
    advances: readonly AdvancedListMarker[];
};
export declare const MAX_LIST_LEVEL = 8;
export { LIST_RENDERING_ATTR_KEYS } from "./listRenderingAttrs.js";
export declare const CLEARED_LIST_RENDERING_ATTRS: Readonly<{
    listIsBullet: null;
    listIsLegal: null;
    listNumFmt: null;
    listMarker: null;
    listMarkerTemplate: null;
    listMarkerHidden: null;
    listMarkerFormatting: null;
    listMarkerAlignment: null;
    listMarkerSuffix: null;
    listMarkerAllCaps: null;
    listImplicitChildLevelAdvances: null;
    listFoldedMarkerSuffix: null;
    listMarkerSecondSlotOffsetTwips: null;
    listLevelNumFmts: null;
    listLevelStarts: null;
    listLevelTabs: null;
    listAbstractNumId: null;
    listStartOverride: null;
}>;
export declare function createListCounterState(): ListCounterState;
export declare function cloneListCounterState(state: ListCounterState): ListCounterState;
/**
 * Advance the counter stream that paints this paragraph's marker. Normal
 * paragraphs advance both final and original streams; inserted/deleted list
 * paragraphs advance only the document view in which they exist.
 */
export declare function advanceVisibleListMarker(attrs: ParagraphAttrs, streams: ListCounterStreams): VisibleListMarker;
export declare function formatCounter(value: number, format: CounterFormat | undefined): string;
export declare function advanceListMarker(attrs: ParagraphAttrs, state: ListCounterState): string | null;
