import type { UnplacedField } from "../fields/resolveFieldValues.js";
import type { SelectiveSaveDecline } from "../types/selectiveSaveDecline.js";
import type { FlowBlock } from "./types.js";
export type LayoutRunReason = "font-ready" | "hyphenation-ready" | "initial" | "layout-input" | "manual" | "transaction";
export type LayoutPhase = "flow-blocks" | "header-footer" | "initial-fonts" | "layout-document" | "measure-blocks" | "render-pages";
export type HiddenEditorStateReason = "external-document" | "mount";
export type HiddenEditorPhase = "editor-state" | "editor-view" | "to-prose-doc" | "update-state";
export type DocumentLoadPhase = "docx-parse";
export type LayoutInstrumentation = {
    onDocumentLoadPhase?: (event: {
        durationMs: number;
        phase: DocumentLoadPhase;
    }) => void;
    onHiddenEditorPhase?: (event: {
        durationMs: number;
        phase: HiddenEditorPhase;
        reason: HiddenEditorStateReason;
    }) => void;
    onHiddenEditorStateCreate?: (event: {
        reason: HiddenEditorStateReason;
    }) => void;
    onHyphenationDictionaryError?: (event: {
        dictionary: string;
        message: string;
    }) => void;
    /**
     * A whole document was built: a deep copy of one, or one converted from an
     * editor state. Either costs time in proportion to the document.
     */
    onDocumentBuilt?: (event: {
        kind: DocumentBuildKind;
    }) => void;
    onLayoutComplete?: (event: {
        reason: LayoutRunReason;
    }) => void;
    /**
     * A save tried to write only the changed parts into the source package:
     * `written` says whether it did, or handed the save to the full repack, and
     * `structural` whether paragraphs were added, removed or reordered, which
     * the selective path writes as a structural splice. `decline` names why a
     * structural splice declined, when it did.
     */
    onSelectiveSaveAttempt?: (event: SelectiveSaveAttempt) => void;
    onLayoutError?: (event: {
        message: string;
        reason: LayoutRunReason;
    }) => void;
    onLayoutStart?: (event: {
        reason: LayoutRunReason;
    }) => void;
    /**
     * A review view (the editor's `DisplayMode`) laid out part of the story as
     * authored: a revision there has no resolution.
     */
    onMarkupViewIncomplete?: (event: {
        view: string;
    }) => void;
    /**
     * No part of a split table row paints the line holding a field, so the
     * field was evaluated for the row's first page.
     */
    onUnplacedField?: (event: UnplacedField) => void;
    onLayoutPhase?: (event: {
        durationMs: number;
        phase: LayoutPhase;
        reason: LayoutRunReason;
    }) => void;
    /** A block was measured: its lines were broken and its size computed. */
    onMeasureBlock?: (event: {
        blockIndex: number;
        blockKind: FlowBlock["kind"];
    }) => void;
    /** A block took a measure taken before, without measuring it again. */
    onReuseMeasure?: (event: {
        blockIndex: number;
        blockKind: FlowBlock["kind"];
    }) => void;
    onMeasureBlockError?: (event: {
        blockIndex: number;
        blockKind: FlowBlock["kind"];
        message: string;
    }) => void;
};
declare global {
    var __folioLayoutInstrumentation: LayoutInstrumentation | undefined;
}
/**
 * What giving a block its measure took: measuring it, reusing a measure taken
 * before, or nothing (a break or an image measures as a constant).
 */
export type MeasureOutcome = "measured" | "reused" | "constant";
/**
 * Report what giving a block its measure took. A block whose measure is a
 * constant (a break, an image) reports nothing.
 */
export declare function recordMeasureOutcome(blockIndex: number, block: FlowBlock, outcome: MeasureOutcome): void;
export declare function recordMeasureBlockError(blockIndex: number, block: FlowBlock, error: unknown): void;
export type DocumentBuildKind = "copy" | "conversion";
export declare function recordDocumentBuilt(kind: DocumentBuildKind): void;
export declare function recordLayoutComplete(reason?: LayoutRunReason): void;
export type SelectiveSaveAttempt = {
    written: boolean;
    structural: boolean;
    decline?: SelectiveSaveDecline;
};
export declare function recordSelectiveSaveAttempt(event: SelectiveSaveAttempt): void;
export declare function recordLayoutStart(reason: LayoutRunReason): void;
export declare function recordLayoutError(reason: LayoutRunReason, error: unknown): void;
export declare function recordMarkupViewIncomplete(view: string): void;
export declare function recordUnplacedField(field: UnplacedField): void;
/** A dictionary failed to load; layout continues without hyphenating that language. */
export declare function recordHyphenationDictionaryError(dictionary: string, error: Error): void;
export declare function recordLayoutPhase(reason: LayoutRunReason, phase: LayoutPhase, durationMs: number): void;
export declare function recordHiddenEditorStateCreate(reason: HiddenEditorStateReason): void;
export declare function recordHiddenEditorPhase(reason: HiddenEditorStateReason, phase: HiddenEditorPhase, durationMs: number): void;
export declare function recordDocumentLoadPhase(phase: DocumentLoadPhase, durationMs: number): void;
// Written by bun build for @stll/folio-core from ../../src/layout-engine/layoutInstrumentation.ts
