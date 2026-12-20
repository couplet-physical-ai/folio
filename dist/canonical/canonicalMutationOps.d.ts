import * as docxOps from "@stll/docx-core/ops";
import { lockViolationBetween } from "./canonicalLockGuard.js";
import { rebaseHistorySteps, remoteSelection } from "./canonicalRemoteHistory.js";
import { canonicalRevisionLocks } from "./canonicalRevisionLocks.js";
export type CanonicalMutationOps = {
    readonly applyDocumentOp: typeof docxOps.applyDocumentOp;
    readonly applyDocumentOps: typeof docxOps.applyDocumentOps;
    readonly combineEdits: typeof docxOps.combineEdits;
    readonly compileEditorIntent: typeof docxOps.compileEditorIntent;
    readonly createEditorIntentIdAllocator: typeof docxOps.createEditorIntentIdAllocator;
    readonly inverseMeetingDocument: typeof docxOps.inverseMeetingDocument;
    readonly lockViolationBetween: typeof lockViolationBetween;
    readonly canonicalRevisionLocks: typeof canonicalRevisionLocks;
    readonly rebaseHistorySteps: typeof rebaseHistorySteps;
    readonly remoteSelection: typeof remoteSelection;
};
export declare const DEFAULT_CANONICAL_MUTATION_OPS: CanonicalMutationOps;
