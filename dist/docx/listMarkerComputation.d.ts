import type { Paragraph } from "../types/document.js";
import type { NumberingMap } from "./numberingParser.js";
export type ComputeListMarkerOptions = {
    numbering: NumberingMap | null;
    /** The counters each list instance counts on. */
    listCounters: Map<number, number[]>;
    /**
     * The counters of each list definition. Every instance of a definition
     * counts on these: a list goes on where the last paragraph of its
     * definition stands, whichever instance that paragraph named.
     */
    abstractCounters: Map<number, number[]>;
    /**
     * The levels of list instances a paragraph has used, as
     * {@link startedLevelKey}. An instance's start override sets a level's
     * number the first time the instance is used on that level, and never
     * again.
     */
    startedLevels: Set<number>;
};
/** One level of one list instance, as a member of `startedLevels`. */
export declare const startedLevelKey: (numId: number, level: number) => number;
/**
 * What each field of the marker counters depends on: the package alone, or
 * the paragraphs of the story before the current one. Total over the fields:
 * one added does not compile until it is placed, and the story half is what
 * a snapshot copies.
 */
declare const LIST_COUNTER_DEPENDENCY: {
    readonly numbering: "package";
    readonly listCounters: "story";
    readonly abstractCounters: "story";
    readonly startedLevels: "story";
};
type CounterDependency = typeof LIST_COUNTER_DEPENDENCY;
type StoryCounterField = {
    [K in keyof CounterDependency]: CounterDependency[K] extends "story" ? K : never;
}[keyof CounterDependency];
/** The list instance whose first paragraph made `values`. */
export declare const counterCellOf: (values: readonly number[]) => number;
/**
 * The story half of the marker counters at one paragraph, copied. Counter
 * arrays are shared between list instances and their abstract list, and a
 * later paragraph advances the shared array, so the copy names each array by
 * its cell and keeps which entries share one.
 */
export type ListCounterSnapshot = {
    readonly cells: ReadonlyMap<number, readonly number[]>;
    readonly listCounters: readonly (readonly [number, number])[];
    readonly abstractCounters: readonly (readonly [number, number])[];
    readonly startedLevels: readonly number[];
} & Record<StoryCounterField, unknown>;
export declare const snapshotListCounters: (counters: ComputeListMarkerOptions) => ListCounterSnapshot;
/** Put the story half of `counters` back as the snapshot copied it. */
export declare const restoreListCounters: (counters: ComputeListMarkerOptions, snapshot: ListCounterSnapshot) => void;
/**
 * The counter arrays one paragraph advanced: the array bound to its list
 * instance and abstract list after it, and those bound to them before it.
 * Besides these the paragraph changes only which level of its instance has
 * been used.
 */
export type ListCounterAdvance = {
    readonly numId: number;
    readonly abstractNumId: number | null;
    /** The level the paragraph counted on. */
    readonly level: number;
    readonly counters: number[];
    readonly listBefore: number[] | undefined;
    readonly abstractBefore: number[] | undefined;
};
/** What one paragraph's marker computation left in the story half of the counters. */
export type ListCounterStep = {
    readonly advanced: {
        readonly numId: number;
        readonly abstractNumId: number | null;
        readonly level: number;
        readonly cell: number;
        readonly values: readonly number[];
    } | undefined;
};
/** The step a paragraph just took, `advance` being what its computation returned. */
export declare const listCounterStep: (advance: ListCounterAdvance | null) => ListCounterStep;
/**
 * Take `step` again from the counters it was first taken from: the counters
 * end as the paragraph's computation left them, without the paragraph.
 */
export declare const replayListCounterStep: (counters: ComputeListMarkerOptions, step: ListCounterStep) => ListCounterAdvance | null;
export declare const computeListMarker: (paragraph: Paragraph, { numbering, listCounters, abstractCounters, startedLevels, }: ComputeListMarkerOptions) => ListCounterAdvance | null;
export {};
