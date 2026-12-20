import { type IdLease, type ReplaceInlineOp } from "@stll/docx-core/ops";
import { type FieldClock } from "../fields/fieldClock.js";
import type { Layout } from "../layout-engine/types.js";
import type { Document } from "../types/document.js";
/**
 * Whether `w:documentProtection` blocks updating fields in the document body.
 * Enforced `readOnly`, `comments`, and `forms` modes forbid body edits;
 * `trackedChanges` allows updates recorded as tracked revisions.
 */
export declare function isFieldUpdateBlocked(document: Document): boolean;
/**
 * Whether field updates must be recorded as tracked revisions (suggesting mode
 * or enforced `trackedChanges` document protection).
 */
export declare function isFieldUpdateTracked(document: Document, editingMode: "editing" | "suggesting"): boolean;
export type UpdateFieldOpsOptions = {
    document: Document;
    lease: IdLease | undefined;
    layout?: Layout | null;
    getParagraphPmStart?: (paraId: string) => number | undefined;
    clock: FieldClock;
    editingMode?: "editing" | "suggesting";
    author?: string;
};
/**
 * Compute the canonical `ReplaceInlineOp[]` that bring every unlocked,
 * supported field in the main story up to date.
 *
 * Returns an empty array when document protection blocks updates or when every
 * field already shows its recomputed result. An exhausted lease returns undefined.
 */
export declare function updateFieldOps({ document, lease, layout, getParagraphPmStart, clock, editingMode, author, }: UpdateFieldOpsOptions): ReplaceInlineOp[] | undefined;
