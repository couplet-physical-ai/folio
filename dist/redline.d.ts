declare const GenerateRedlineDocxResourceImportErrorBase: TaggedErrorClass<"GenerateRedlineDocxResourceImportError">;
declare const InvalidGenerateRedlineDocxOptionsErrorBase: TaggedErrorClass<"InvalidGenerateRedlineDocxOptionsError">;
/**
 * Compare two `.docx` buffers and produce a third buffer whose differences
 * are represented as tracked changes.
 *
 * The comparison is the structural one {@link compareDocx} runs: a story is
 * aligned as runs of body text and whole tables, a table's rows by similarity
 * and a row's cells by position, so an added or removed row is a tracked row
 * insertion or deletion and a new table arrives as a table. Aligning every
 * paragraph in one flat pass instead put a new row's cell text into whichever
 * paragraph followed it, inside another cell or out in the body, and the
 * redline accepted to a document whose tables had lost their structure.
 *
 * Unlike {@link compareDocx}, the redline is returned even when its round trip
 * could not be proven; `verification` says which invariants did not hold.
 * Package parts that exist on only one side are reported because creating or
 * removing those parts is a distinct package-level operation.
 *
 * @packageDocumentation
 */
import { type TaggedErrorClass } from "better-result";
import { type FolioDocumentStoryHandle, type FolioResolvedReviewedView } from "./ai-edits/headless.js";
import type { FolioAIEditAppliedOperation, FolioAIEditSkippedOperation } from "./ai-edits/types.js";
import { type CompareChange } from "./compare/types.js";
import type { CompareVerification } from "./compare/verification.js";
import { type FolioDocumentPrivacyOptions, type FolioDocumentPrivacyReport } from "./docx/metadataPrivacy.js";
import type { HeadlessReviewerSession } from "./types/canonicalCapabilities.js";
/** Options for {@link generateRedlineDocx}. */
export type GenerateRedlineDocxOptions = {
    /** Author recorded on the generated tracked changes. (default: `"folio compare"`) */
    author?: string;
    /** Resolved base input state. (default: `"final"`) */
    baseView?: FolioResolvedReviewedView;
    /** Resolved revised input state. (default: `"final"`) */
    revisedView?: FolioResolvedReviewedView;
    /** Optional output-only package-metadata privacy transforms. */
    privacy?: FolioDocumentPrivacyOptions;
    /** The engine both documents are read and compared on, as a reviewer's `session` names it. */
    session?: HeadlessReviewerSession;
    /** ISO-8601 date stamped on the generated changes. (default: the current time) */
    timestamp?: string;
};
/** Raised when a resolved input view is not `"original"` or `"final"`. */
export declare class InvalidGenerateRedlineDocxOptionsError extends InvalidGenerateRedlineDocxOptionsErrorBase<{
    message: string;
    option: "baseView" | "revisedView";
    receivedValue: unknown;
}> {
}
/** Raised before body operations when revised resources cannot be imported atomically. */
export declare class GenerateRedlineDocxResourceImportError extends GenerateRedlineDocxResourceImportErrorBase<{
    message: string;
    detail: string;
}> {
}
/** A document story that could not be represented in the generated redline. */
export type GenerateRedlineUnprocessedStory = {
    /** Story in the base package, or `null` when it exists only in the revision. */
    baseStory: FolioDocumentStoryHandle | null;
    /** Story in the revised package, or `null` when it exists only in the base. */
    revisedStory: FolioDocumentStoryHandle | null;
    /**
     * Why the story could not be represented in the generated redline: it
     * exists on one side only, it cannot be edited, or it holds content the
     * comparison does not model.
     */
    reason: "missing-base-story" | "missing-revised-story" | "story-not-editable" | "unsupported-content";
};
/** A source-undefined style cleared so it cannot acquire unrelated base meaning. */
export type GenerateRedlineReferenceWarning = {
    /** Position in the revised story's ProseMirror projection. */
    paragraphPosition: number;
    story: FolioDocumentStoryHandle;
    kind: "style";
    id: string;
};
/** Result of {@link generateRedlineDocx}. */
export type GenerateRedlineDocxResult = {
    /** The base package with generated tracked changes. */
    buffer: ArrayBuffer;
    /** Operations applied across every matched story. */
    applied: FolioAIEditAppliedOperation[];
    /** Block operations that could not be applied. */
    skipped: FolioAIEditSkippedOperation[];
    /** Undefined source references cleared to avoid binding to a base definition. */
    referenceWarnings: GenerateRedlineReferenceWarning[];
    /** Package parts that could not be represented as story-scoped edits. */
    unprocessedStories: GenerateRedlineUnprocessedStory[];
    /** Privacy transforms applied to the generated package. */
    privacyReport: FolioDocumentPrivacyReport;
    /** The differences the redline carries, as {@link compareDocx} lists them. */
    changes: readonly CompareChange[];
    /** Whether accepting the redline reproduces the revision and rejecting it the base. */
    verification: CompareVerification;
};
/** Compare two buffers and return tracked changes for every matched editable story. */
export declare const generateRedlineDocx: (base: ArrayBuffer, revised: ArrayBuffer, options?: GenerateRedlineDocxOptions) => Promise<GenerateRedlineDocxResult>;
export {};
