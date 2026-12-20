/**
 * What converting each top-level node of a document gave, kept for the next
 * conversion of the same editor's document.
 *
 * Converting a top-level node reads the node, its position, the conversion
 * constants and the state the nodes before it left: the list counters, the
 * last section's margins, how far the current section has come, and how many
 * block and content control ids were handed out. ProseMirror shares every
 * node an edit does not touch, so the next document starts and ends with the
 * same nodes. Where a kept node stands at the same position, after the same
 * ids and in the same state, it converts to the same blocks, which are handed
 * out again as they are. After the edit, the nodes are converted until the
 * state the edit left equals the state the kept node was converted in.
 *
 * A node whose blocks read other nodes is converted every time: a field may
 * show another paragraph's number, a text box anchor records which block
 * holds it, and a section-ending paragraph or page break reads its
 * neighbours.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { FlowBlock } from "../../layout-engine/types.js";
import { type ListCounterState } from "../../prosemirror/listMarker.js";
import type { ParagraphListMarker } from "./paragraphAttrs.js";
/** Margins, in twips, of the last section that authored them. */
export type SectionMarginsTwips = {
    readonly top: number;
    readonly bottom: number;
    readonly left: number;
    readonly right: number;
};
/** The state converting a top-level node starts from, besides ids. */
export type ConversionCheckpoint = {
    readonly final: ListCounterState;
    readonly original: ListCounterState;
    readonly margins: SectionMarginsTwips;
    /** Blocks the current section has projected so far. */
    readonly sectionBlocks: number;
};
/** One top-level node's conversion. */
export type TopLevelConversion = {
    readonly node: PMNode;
    readonly pos: number;
    /** The block ids converting the node handed out, in order. */
    readonly ids: readonly string[];
    /** Content control ids handed out before the node was converted. */
    readonly firstSdt: number;
    readonly sdts: number;
    readonly before: ConversionCheckpoint;
    /** The blocks the node projected, before the passes over the whole list. */
    readonly blocks: readonly FlowBlock[];
    /** The first block of this node was a table and opened the story. */
    readonly openedStoryWithTable?: true;
    /** For a node that converted to one paragraph block: the marker it had. */
    readonly paragraphMarker?: {
        readonly marker: ParagraphListMarker;
    };
};
export type RecordedConversion = {
    readonly doc: PMNode;
    readonly nodes: readonly TopLevelConversion[];
    /** The state the last node left. */
    readonly end: ConversionCheckpoint;
    /** Above every block id the conversion handed out. */
    readonly freshFrom: number;
};
export type KeptBlockFlags = {
    /** Freeze every block a kept conversion keeps or hands out. */
    enabled?: boolean;
};
declare global {
    var __folioFreezeKeptBlocks: KeptBlockFlags | undefined;
}
/**
 * Whether kept conversions freeze their blocks. Tests set it, so code that
 * writes to a block handed out again fails where it writes instead of
 * changing what a later conversion hands out.
 */
export declare const freezesKeptBlocks: () => boolean;
/** Freeze every plain object and array `value` holds, and `value`. */
export declare const freezeKeptBlock: (value: unknown) => void;
/** Whether converting `node` reads anything besides itself and the state before it. */
export declare const convertsWithOtherNodes: (node: PMNode) => boolean;
/**
 * Two counter states that number every paragraph after them alike. Advancing
 * a list writes one array that a numbering instance and its abstract
 * definition may both hold, so which arrays are shared is compared too.
 */
export declare const sameListCounterState: (left: ListCounterState, right: ListCounterState) => boolean;
export declare const sameCheckpoint: (left: ConversionCheckpoint, right: ConversionCheckpoint) => boolean;
export declare const takeCheckpoint: (final: ListCounterState, original: ListCounterState, margins: SectionMarginsTwips, sectionBlocks: number) => ConversionCheckpoint;
/**
 * Make `target` the state `source` holds, in place: the conversion options
 * hold `target`'s maps and sets themselves. Arrays `source` shares stay
 * shared in `target`, and `source` is never written.
 */
export declare const restoreListCounterState: (target: ListCounterState, source: ListCounterState) => void;
// Written by bun build for @stll/folio-core from ../../../src/layout-bridge/convert/topLevelConversion.ts
