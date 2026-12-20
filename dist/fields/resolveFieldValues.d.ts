import type { BlockId, FieldTextValues, FlowBlock, Measure, MeasuredFieldText, Page } from "../layout-engine/types.js";
import type { NumberFormat } from "../types/document.js";
import type { NoteStoryKey } from "../types/editor-story.js";
import type { FieldClock } from "./fieldClock.js";
import { type RunningStyleReferences } from "./runningStyleReferences.js";
/** Layout-derived inputs shared by every field, regardless of its position. */
export type SharedFieldInputs = {
    totalPages: number;
    bookmarkPages: ReadonlyMap<string, number>;
    bookmarkText: ReadonlyMap<string, string>;
    seqValues: ReadonlyMap<number, number>;
    /** Section index -> page count, for SECTIONPAGES. */
    sectionPageCounts: ReadonlyMap<number, number>;
    clock: FieldClock;
};
export type StoryFieldInputs = Pick<SharedFieldInputs, "bookmarkPages" | "bookmarkText" | "seqValues" | "sectionPageCounts"> & {
    getRunningStyleReferences?: () => RunningStyleReferences;
};
/** The page a field is painted on, once: in the body or in a note. */
export type FieldPlace = {
    readonly page: number;
    readonly pageFormat?: NumberFormat;
    readonly sectionIndex: number;
};
/** A field placement could not find: its row's first page stands in. */
export type UnplacedField = {
    readonly pmStart: number;
    readonly detail: string;
};
export type ResolvedFieldValues = {
    /** Field run `pmStart` -> its text, evaluated for the page it lands on. */
    values: Map<number, MeasuredFieldText>;
    /**
     * True when at least one field resolved to text that differs from what it
     * was measured at without values (its cached result). The driver uses this
     * to skip re-layout when nothing moved.
     */
    changed: boolean;
    /** Fields in a split table row whose line no part of the row holds. */
    unplaced: readonly UnplacedField[];
};
export type ResolveFieldValuesOptions = {
    readonly blocks: readonly FlowBlock[];
    /** The measures `pages` were laid out from, one per block. */
    readonly measures: readonly Measure[];
    readonly pages: readonly Page[];
    readonly shared: SharedFieldInputs;
};
/**
 * Resolve every body field run to its text against a finished layout, keyed
 * by the run's `pmStart`. The body is painted once, so a field is `fixed`:
 * evaluated for the page the line holding it lands on (a field inside a table
 * the page showing its line of the row, one inside a text box the box's page) and
 * painted exactly as measured. A repeated table header row is painted on every
 * page it repeats on, so a page number or page formula in it is `perPage`,
 * measured at the widest value those pages give. Feed `values` back into
 * `measureBlocks({ fieldValues })` and lay out again until they settle.
 */
export declare function resolveFieldValues({ blocks, measures, pages, shared, }: ResolveFieldValuesOptions): ResolvedFieldValues;
/** What a note's fields read off a laid-out body. */
export type NoteFieldInputs = {
    /** Each note's page, from {@link buildNotePlaces}. */
    readonly places: ReadonlyMap<string, FieldPlace>;
    readonly shared: SharedFieldInputs;
};
/**
 * The text of each field in one note story, painted once like the body:
 * evaluated for the page the note lands on and painted exactly as measured. A
 * note not placed yet, or a separator story (`note` absent), reads page 1. A
 * `STYLEREF` keeps its cached result, as in the body.
 */
export declare function resolveNoteFieldValues(blocks: readonly FlowBlock[], note: NoteStoryKey | undefined, { places, shared }: NoteFieldInputs): Map<number, MeasuredFieldText>;
/** Note inputs before the body is laid out: no note is placed yet. */
export declare const unplacedNoteFieldInputs: (totalPages: number, clock: FieldClock) => NoteFieldInputs;
/** One note story's fields as they were measured. */
export type NoteStoryFields = {
    readonly blocks: readonly FlowBlock[];
    readonly note: NoteStoryKey | undefined;
    readonly values: FieldTextValues;
};
/** Whether every note story was measured at the text `inputs` gives it. */
export declare const noteFieldsSettled: (stories: readonly NoteStoryFields[], inputs: NoteFieldInputs) => boolean;
/** Where each note's fields are painted: the first page that shows it. */
export declare function buildNotePlaces(pages: readonly Page[], noteOfBlock: (blockId: BlockId) => NoteStoryKey | undefined): Map<string, FieldPlace>;
type StoryFieldValuesOptions = {
    readonly blocks: readonly FlowBlock[];
    /** Page-number fields reserve this page count's width. */
    readonly pageCount: number;
    readonly clock: FieldClock;
    readonly inputs?: Partial<StoryFieldInputs>;
};
/**
 * The text of each field in a header or footer, laid out once but painted on
 * every page that shows it, with that page's number. Page-number fields
 * (PAGE/NUMPAGES/SECTIONPAGES) and page formulas are reserved at the widest
 * value any page shows (`pageCount` pages) so a multi-digit number on a later
 * page can't wrap differently than the single layout; a STYLEREF reserves
 * space for the running heading. Every other field is evaluated once here,
 * and painted as measured.
 */
export declare function buildStoryFieldValues({ blocks, pageCount, clock, inputs, }: StoryFieldValuesOptions): Map<number, MeasuredFieldText>;
/** Whether two resolved-value maps are identical, for loop convergence. */
export declare function fieldValuesEqual(a: FieldTextValues, b: FieldTextValues): boolean;
export {};
