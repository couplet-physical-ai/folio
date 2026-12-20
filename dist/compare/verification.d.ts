/**
 * What the round-trip self-check found, and how to say it safely.
 *
 * The check compares two block projections: what accepting the generated
 * revisions leaves against the target, and what rejecting them leaves against
 * the base. A projection carries each block's container, style, list level,
 * direct outline level, alignment, spacing, indentation and text, so WHICH field diverged names
 * which part of the pipeline lost the difference — and that is worth reporting
 * as a typed cause rather than as one opaque "did not reproduce".
 *
 * It also carries what a reader sees those properties add up to: the block's
 * kind and heading level. The stated properties are what an operation writes,
 * so a projection of them alone checks the applier against its own vocabulary;
 * the resolved classification is checked independently of how it was reached.
 *
 * Every `detail` string here is structural: counts, offsets, container kinds.
 * Never a phrase of either document, because a caller may log it, put it in a
 * report, or quote it in a review.
 */
import { type ParagraphMarkChangeKind } from "@stll/docx-core/model";
import type { FolioDocumentStoryHandle } from "../ai-edits/headless.js";
import type { FolioAIDiagnosticBlock, FolioAIParagraphBlock } from "../ai-edits/types.js";
/** The two directions of the round trip, each an invariant of its own. */
export declare const COMPARE_VERIFICATION_INVARIANTS: readonly [
    "accept-reproduces-target",
    "reject-reproduces-base"
];
export type CompareVerificationInvariant = (typeof COMPARE_VERIFICATION_INVARIANTS)[number];
/**
 * What diverged. Ordered from the structural to the textual: the first cause
 * that fits is the one reported, because a block in the wrong container is a
 * different finding from a block whose words are wrong even when both are true.
 */
export declare const COMPARE_VERIFICATION_CAUSES: readonly [
    "invisible-structure",
    "block-count",
    "container",
    "inline-structure",
    "table-geometry",
    "section-properties",
    "style",
    "list-level",
    "numbering-source",
    "alignment",
    "spacing",
    "indentation",
    "inline-formatting",
    "whitespace",
    "text"
];
export type CompareVerificationCause = (typeof COMPARE_VERIFICATION_CAUSES)[number];
/** One invariant that did not hold, in one story. */
export type CompareVerificationFailure = {
    invariant: CompareVerificationInvariant;
    cause: CompareVerificationCause;
    story: FolioDocumentStoryHandle;
    /** Structural facts only: counts, offsets, container kinds. Safe to quote. */
    detail: string;
};
/**
 * Whether the redline was proven to round-trip.
 *
 * `unverified` is only ever returned when the caller asked for it with
 * `onUnverified: "emit"`; the default refuses instead, because a redline that
 * reads plausibly and is wrong is worse than no redline.
 */
export type CompareVerification = {
    status: "verified";
} | {
    status: "unverified";
    failures: readonly CompareVerificationFailure[];
};
type ProjectedBlockFields = Omit<Pick<FolioAIParagraphBlock, "kind" | "headingLevel" | "text" | "table" | "styleId">, "kind">;
type ProjectedBlock = ProjectedBlockFields & ({
    kind: FolioAIDiagnosticBlock["kind"];
} | {
    kind: FolioAIParagraphBlock["kind"];
    statedNumbering: FolioAIParagraphBlock["statedNumbering"];
    listReference?: FolioAIParagraphBlock["listReference"];
    structuralBoundaries?: FolioAIParagraphBlock["structuralBoundaries"];
    directOutlineLevel?: FolioAIParagraphBlock["directOutlineLevel"];
    directAlignment?: FolioAIParagraphBlock["directAlignment"];
    directSpacing?: FolioAIParagraphBlock["directSpacing"];
    directIndentation?: FolioAIParagraphBlock["directIndentation"];
});
type ClassifyOptions<T> = {
    invariant: CompareVerificationInvariant;
    story: FolioDocumentStoryHandle;
    /** What the redline actually leaves. */
    actual: readonly T[];
    /** What the invariant says it should leave. */
    expected: readonly T[];
};
/**
 * The failure two table-geometry projections describe, or `null` when they
 * agree. One line per table, so the detail names which table diverged and
 * whether the count itself did — never a property value, which could carry a
 * style name either document chose.
 */
export declare const classifyGeometryMismatch: ({ invariant, story, actual, expected, }: ClassifyOptions<string>) => CompareVerificationFailure | null;
/**
 * The failure two projections describe, or `null` when they agree.
 *
 * Total over the causes by construction: the last branch is unconditional, so
 * a divergence always produces a failure rather than being dropped.
 */
export declare const classifyProjectionMismatch: ({ invariant, story, actual: actualBlocks, expected: expectedBlocks, }: ClassifyOptions<ProjectedBlock>) => CompareVerificationFailure | null;
/**
 * A container whose last paragraph carries a revision on its mark.
 *
 * Structural facts only — a path through the package model and an index — so
 * the finding is safe to log, report or quote.
 */
export type FinalParagraphMarkRevision = {
    /** Where the container sits in the package model, e.g. `package.document.content`. */
    container: string;
    /** The paragraph's index among its container's children. */
    paragraphIndex: number;
    /** The mark kind found there, `moveFrom` / `moveTo` for a relocation's ends. */
    kind: ParagraphMarkChangeKind;
};
/**
 * Every container in a package whose final paragraph mark carries a revision.
 *
 * A deleted paragraph mark says "join this paragraph with the one after it",
 * and an inserted one says that break was ADDED, so rejecting it closes the
 * paragraph back over the next one. The last paragraph of a body, a table
 * cell, a header or footer, a note or a text box has no paragraph after it, so
 * neither direction states an edit that can be carried out: a consumer refuses
 * the package, or opens it and leaves a revision standing that neither
 * accepting nor rejecting everything can clear. The exceptions are a cell of a
 * row the package is DELETING, where the mark leaves with its row, and an
 * insertion on the mark of a row or cell the package is INSERTING, which
 * comes and goes with it.
 *
 * The walk is over the package model rather than over a list of the containers
 * known today: a container is any sequence that ends in a paragraph, so a part
 * the model grows later is covered the day it arrives instead of the day
 * someone remembers this function.
 *
 * `since` scopes it to the revisions a comparison MINTED: a base may arrive
 * carrying one of these on a paragraph in a part no story mounts, which folio
 * preserves the way it preserves everything else it parses. What this proves
 * is that the comparison writes none of its own.
 */
export declare const revisedFinalParagraphMarks: (packageModel: unknown, { since }?: {
    since?: number;
}) => FinalParagraphMarkRevision[];
export {};
