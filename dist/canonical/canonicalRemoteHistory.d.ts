import { type DocumentOp, type OpStory, type SequencedBatch } from "@stll/docx-core/ops";
import type { Document } from "../types/document.js";
import type { CanonicalSelection } from "./canonicalSession.js";
/**
 * A selection moved across `over` by paragraph id and offset. A cell or
 * inline-node selection becomes a text selection over the same ends, which
 * the remote edit may have reshaped. Undefined when an end cannot be mapped.
 * The session moves its own selection this way and a peer's presence moves
 * the same way, so both land where the other expects.
 */
export declare const remapSelection: (selection: CanonicalSelection, over: SequencedBatch) => CanonicalSelection | undefined;
/**
 * The local selection after a remote edit, moved by paragraph id and offset.
 * Each end moves on its own: an end the edit leaves no offset to follow goes
 * to the nearest position, and the other end still moves with its text.
 */
export declare const remoteSelection: ({ selection, over, previous, document, story, }: {
    selection: CanonicalSelection | null;
    over: SequencedBatch;
    previous: Document;
    document: Document;
    story: OpStory;
}) => CanonicalSelection;
/**
 * One step of local history: `ops` apply to the document the step above it
 * left (the top step: the current document), `before` is the selection in
 * that document and `after` the one the step leaves.
 */
export type HistoryStep = {
    ops: readonly DocumentOp[];
    before: CanonicalSelection;
    after: CanonicalSelection;
};
/**
 * Rebase a history stack, top step first, over a remote edit made to the
 * document the top step applies to. Each step's ops are transformed over the
 * remote edit, then the remote edit over the step, so the next step down sees
 * it in its own coordinates. The stack stops at the first step that does not
 * rebase: it and every step beneath it are left out of the result, since
 * they were recorded on top of what it restores.
 */
export declare const rebaseHistorySteps: ({ document, over, steps, fallback, }: {
    document: Document;
    over: SequencedBatch;
    steps: readonly HistoryStep[];
    /** The selection a step takes when the remote edit removed its own. */
    fallback: CanonicalSelection;
}) => HistoryStep[];
