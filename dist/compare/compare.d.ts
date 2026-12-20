import { Result } from "better-result";
import { type FolioDocumentStoryHandle, type FolioDocxReviewer, type FolioRevisionStamp } from "../ai-edits/headless.js";
import type { FolioAIEditAppliedOperation, FolioAIEditSkippedOperation, FolioAIEditSkipReason, FolioAIEditSnapshot } from "../ai-edits/types.js";
import { type WordDiffGranularity } from "../ai-edits/word-diff.js";
import type { SectionProperties } from "../types/document.js";
import { type SectionReferences } from "./headerFooterPresence.js";
import { importStyleClosureWithNumbering } from "./import-style-closure.js";
import type { TargetStyleReferences } from "./inserted-paragraph-content.js";
import { type CompareStoryPlan } from "./plan.js";
import { type CompareChange, CompareDocxApplyError, type CompareDocxError, CompareDocxFinalParagraphMarkError, CompareDocxOperationLimitError, type CompareDocxOptions, type CompareDocxParseError, type CompareDocxSerializeError, type CompareResult, type CompareUnsupportedPart, InvalidCompareDocxOptionsError } from "./types.js";
import { type CompareVerification } from "./verification.js";
/**
 * Cap on operations one comparison generates. Both inputs are untrusted
 * documents, and each operation costs a document walk plus revision ids.
 */
export declare const MAX_COMPARE_OPERATIONS = 10000;
/** Two stories the comparison will align against one another. */
export type ComparedStoryPair = {
    baseStory: FolioDocumentStoryHandle;
    targetStory: FolioDocumentStoryHandle;
    baseSnapshot: FolioAIEditSnapshot;
    /** Raw base expectation when Folio-exact staging added an untracked carrier. */
    rawBaseSnapshot?: FolioAIEditSnapshot;
    targetSnapshot: FolioAIEditSnapshot;
};
type FinalSectionComparison = {
    status: "same";
    references?: SectionReferences;
} | {
    status: "stage";
    previous: SectionProperties;
    target: SectionProperties;
    references?: SectionReferences;
} | {
    status: "unsupported";
    detail: string;
};
/** Everything the later stages need, and nothing they have to re-derive. */
export type ParsedComparison = {
    /** Token size a changed paragraph's redline is cut at. */
    granularity: WordDiffGranularity;
    revisionFormat: "word" | "folio-exact";
    terminalTableCarrierStaged: boolean;
    /**
     * The base package as it arrived. It is the result when nothing changed, but
     * only when it carried no revisions of its own: otherwise the compared base
     * is its accepted view and these bytes are a different document.
     */
    baseBuffer: ArrayBuffer;
    baseCarriedRevisions: boolean;
    reviewer: FolioDocxReviewer;
    /** The target side, which the inline matchers read the target story from. */
    targetReviewer: FolioDocxReviewer;
    revisionStamp: FolioRevisionStamp;
    packageDate: Date;
    pairs: readonly ComparedStoryPair[];
    /** Package-level numbering differences, which belong to no story. */
    numberingChanges: readonly CompareChange[];
    numberingStage: ReturnType<typeof importStyleClosureWithNumbering>["numberingStage"];
    finalSectionComparison: FinalSectionComparison;
    styleImportFailure: string | undefined;
    /** How the imported revision styles are named in the base package. */
    targetStyleReferences: TargetStyleReferences | undefined;
    unsupported: readonly CompareUnsupportedPart[];
};
/** Stage 1: both packages to editor models, paired story by story. */
export declare const parseComparison: (base: ArrayBuffer, target: ArrayBuffer, options: CompareDocxOptions) => Promise<Result<ParsedComparison, CompareDocxParseError | InvalidCompareDocxOptionsError>>;
/** One story's plan, kept with the pair it belongs to. */
export type PlannedStoryComparison = {
    pair: ComparedStoryPair;
    plan: CompareStoryPlan;
};
/**
 * Stage 2: align every paired story and derive its operations. Pure — no
 * parsing, no serialization, no clock.
 */
export declare const planComparison: ({ pairs, }: ParsedComparison) => Result<readonly PlannedStoryComparison[], CompareDocxOperationLimitError>;
export declare const getCompareSkipDisposition: (reason: FolioAIEditSkipReason) => "fatal" | "unwritable";
/** What stage 3 produced: the change list, whether it was proven, and whether it wrote anything. */
export type AppliedComparison = {
    compatibility: import("./types.js").CompareCompatibility;
    changes: readonly CompareChange[];
    verification: CompareVerification;
    /** Every derived operation the applier wrote, story by story. */
    applied: readonly FolioAIEditAppliedOperation[];
    /** Derived operations the applier passed over without refusing the result. */
    skipped: readonly FolioAIEditSkippedOperation[];
    /**
     * Whether the stage wrote into the base document at all. A comparison that
     * found nothing writes nothing, and the serialize stage then hands the
     * arriving bytes back rather than reproducing them.
     */
    documentChanged: boolean;
};
/**
 * Stage 3: write the planned operations into the base document as tracked
 * changes, then check the work rather than trust it. Both directions of the
 * round trip are checked, structure and table geometry included: accepting the
 * story's generated revisions must reproduce the target, and rejecting them
 * must reproduce the base it was compared from. A difference the operation
 * vocabulary cannot express would otherwise leave a redline that reads
 * plausibly and is wrong.
 *
 * The check reports rather than throws. {@link compareDocx} decides what to do
 * with an unverified result, because "give me your best attempt and tell me
 * what you could not represent" and "give me nothing unless you can prove it"
 * are both legitimate asks and only the caller knows which one it is making.
 */
export declare const applyComparison: ({ reviewer, targetReviewer, revisionStamp, granularity, revisionFormat, terminalTableCarrierStaged, numberingChanges, numberingStage, finalSectionComparison, styleImportFailure, targetStyleReferences, pairs, unsupported, }: ParsedComparison, planned: readonly PlannedStoryComparison[]) => Result<AppliedComparison, CompareDocxApplyError | CompareDocxOperationLimitError>;
/**
 * Stage 4: the result package, with every ZIP entry date pinned.
 *
 * A comparison that found nothing returns the base bytes as they arrived. A
 * change is only ever reported alongside the operations that realize it, so no
 * operations means no changes, and re-serializing then rewrites a document
 * nobody edited: on a 2,200-block pair that was a second of work to reproduce
 * the input.
 *
 * Unless the base carried revisions of its own. Then the compared base was its
 * accepted view, the arriving bytes are a different document, and handing them
 * back would make rejecting the result land before the previous reviewer's
 * edits rather than after them.
 *
 * The short-circuit lives here rather than in {@link compareDocx} so that
 * every caller of the stages sees the same decision. Putting it in the
 * composition let the benchmark's own composition disagree with the shipped
 * one within a single run.
 */
export declare const serializeComparison: ({ baseBuffer, baseCarriedRevisions, reviewer, packageDate, revisionStamp, }: ParsedComparison, { documentChanged }: AppliedComparison) => Promise<Result<ArrayBuffer, CompareDocxSerializeError | CompareDocxFinalParagraphMarkError>>;
/**
 * Compare `base` against `target` and return `base` carrying the tracked
 * changes that turn it into `target`, alongside the change list describing
 * them.
 *
 * The result is verified by default: a redline whose round trip cannot be
 * proven is refused rather than returned, because one that reads plausibly and
 * is wrong is worse than none. `onUnverified: "emit"` asks for the opposite
 * trade — the best redline available, plus the typed list of what could not be
 * represented — for a caller that would rather show something and say what is
 * missing.
 */
export declare const compareDocx: (base: ArrayBuffer, target: ArrayBuffer, options: CompareDocxOptions) => Promise<Result<CompareResult, CompareDocxError>>;
export {};
